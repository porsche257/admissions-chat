-- =====================================================
-- Admissions AI : Supabase setup
-- วางทั้งไฟล์ใน Supabase > SQL Editor > Run
-- =====================================================

create extension if not exists vector;

-- ---------- 1) โปรไฟล์ + บทบาท ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  role text not null default 'user' check (role in ('user','admin')),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

-- สร้างโปรไฟล์อัตโนมัติเมื่อมีคนสมัคร (role เริ่มต้น = user)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email);
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- เช็กว่าเป็นแอดมินหรือไม่
create or replace function public.is_admin()
returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- ใช้โดย n8n เพื่อตรวจ token ของผู้ใช้
create or replace function public.auth_info()
returns json language sql security definer stable set search_path = public as $$
  select json_build_object('uid', auth.uid(), 'is_admin', public.is_admin());
$$;

-- ผู้ใช้อ่านได้เฉพาะโปรไฟล์ตัวเอง, แอดมินอ่านได้ทั้งหมด
-- (ไม่มี policy update/insert -> ผู้ใช้เปลี่ยน role ตัวเองไม่ได้)
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles
  for select using (id = auth.uid() or public.is_admin());

-- ---------- 2) เอกสาร ----------
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  filename text not null,
  storage_path text,
  status text not null default 'processing' check (status in ('processing','ready','error')),
  chunk_count int not null default 0,
  uploaded_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.documents enable row level security;

drop policy if exists "documents_admin_all" on public.documents;
create policy "documents_admin_all" on public.documents
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------- 3) ชิ้นข้อมูล + เวกเตอร์ (ให้เฉพาะ n8n ผ่าน service_role) ----------
create table if not exists public.document_chunks (
  id bigserial primary key,
  document_id uuid not null references public.documents(id) on delete cascade,
  content text not null,
  embedding vector(1536) not null
);
alter table public.document_chunks enable row level security;   -- ไม่มี policy = เข้าถึงจากเบราว์เซอร์ไม่ได้

create index if not exists document_chunks_embedding_idx
  on public.document_chunks using hnsw (embedding vector_cosine_ops);

create or replace function public.match_chunks(query_embedding vector(1536), match_count int default 5)
returns table (id bigint, document_id uuid, content text, filename text, similarity float)
language sql stable as $$
  select c.id, c.document_id, c.content, d.filename,
         1 - (c.embedding <=> query_embedding) as similarity
  from public.document_chunks c
  join public.documents d on d.id = c.document_id
  where d.status = 'ready'
  order by c.embedding <=> query_embedding
  limit match_count;
$$;
revoke execute on function public.match_chunks(vector, int) from public, anon, authenticated;

-- ---------- 4) Storage เก็บไฟล์ต้นฉบับ (private) ----------
insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do nothing;

drop policy if exists "documents_storage_admin" on storage.objects;
create policy "documents_storage_admin" on storage.objects
  for all
  using (bucket_id = 'documents' and public.is_admin())
  with check (bucket_id = 'documents' and public.is_admin());

-- =====================================================
-- ตั้งแอดมิน: สมัครบัญชีผ่านหน้าเว็บก่อน แล้วรันบรรทัดนี้ (เปลี่ยนอีเมล)
-- update public.profiles set role = 'admin' where email = 'you@example.com';
-- =====================================================
