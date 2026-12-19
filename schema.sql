-- Run this file in Supabase SQL Editor.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'user' check (role in ('user','admin')),
  created_at timestamptz not null default now()
);
create table if not exists public.documents (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  file_name text not null,
  storage_path text not null unique,
  size_bytes bigint not null default 0,
  status text not null default 'uploaded',
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
alter table public.documents enable row level security;
create policy "users read own profile" on public.profiles for select to authenticated using (id=auth.uid());
create policy "admins read all profiles" on public.profiles for select to authenticated using (exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));
create policy "admins manage documents" on public.documents for all to authenticated using (exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin')) with check (exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('documents','documents',false,20971520,array['application/pdf'])
on conflict (id) do update set public=false,file_size_limit=20971520,allowed_mime_types=array['application/pdf'];
create policy "admins upload documents" on storage.objects for insert to authenticated with check (bucket_id='documents' and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));
create policy "admins read documents" on storage.objects for select to authenticated using (bucket_id='documents' and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));
create policy "admins delete documents" on storage.objects for delete to authenticated using (bucket_id='documents' and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));
-- หลังสร้างผู้ใช้แอดมินผ่าน Authentication > Users แล้ว ให้แทน UUID ด้านล่างด้วย User UID:
-- insert into public.profiles(id,role) values ('ADMIN-USER-UUID','admin')
-- on conflict (id) do update set role='admin';