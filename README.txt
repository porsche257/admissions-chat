ADMISSIONS CHAT - GitHub Pages + Supabase + n8n

สำคัญ: GitHub Pages ให้บริการไฟล์ static เท่านั้น จึงใช้ PHP ไม่ได้
โปรเจกต์นี้เปลี่ยนเป็น HTML/CSS/JavaScript และใช้ Supabase Auth, Database,
Storage และ Edge Functions แทน PHP/api.php

โครงสร้าง
admissions-chat/
├── index.html
├── chat.html
├── login.html
├── dashboard.html
├── documents.html
├── assets/
│   ├── config.js
│   ├── app.js
│   └── style.css
└── supabase/
    ├── schema.sql
    └── functions/
        ├── _shared/cors.ts
        ├── chat/index.ts
        └── ingest-document/index.ts

1) สร้าง Supabase project
- เข้า https://supabase.com แล้วสร้าง Project
- ไป SQL Editor แล้วรันเนื้อหาไฟล์ supabase/schema.sql
- ไป Project Settings > API แล้วคัดลอก Project URL และ anon/public key
- ใส่สองค่านี้ใน assets/config.js (ใช้ได้เฉพาะ anon/public key เท่านั้น)

2) สร้างบัญชีแอดมิน
- ไป Authentication > Users > Add user แล้วสร้างผู้ใช้ด้วยอีเมล/รหัสผ่าน
- คัดลอก User UID
- ไป SQL Editor แล้วรัน โดยแทน UUID ด้วย UID จริง:
  insert into public.profiles(id, role)
  values ('ใส่-USER-UID-ตรงนี้', 'admin')
  on conflict (id) do update set role='admin';
- เปิด Authentication > URL Configuration แล้วเพิ่ม Site URL และ Redirect URLs เป็น URL GitHub Pages ของคุณ
- ผู้ใช้ทั่วไปไม่สามารถเข้า Dashboard ได้ ต้องมี role=admin ใน profiles

3) ตั้งค่า n8n อย่างปลอดภัย
- ห้ามใส่ n8n webhook secret หรือ Supabase service_role key ในไฟล์ JavaScript
- ติดตั้ง Supabase CLI และ Login:
  supabase login
  supabase link --project-ref YOUR_PROJECT_REF
- ตั้ง secrets (ใช้ Production Webhook URL):
  supabase secrets set N8N_CHAT_WEBHOOK="https://YOUR-N8N/webhook/chat"
  supabase secrets set N8N_UPLOAD_WEBHOOK="https://YOUR-N8N/webhook/upload"
- Deploy functions:
  supabase functions deploy chat --no-verify-jwt
  supabase functions deploy ingest-document
  หมายเหตุ: chat เปิดให้เรียกแบบสาธารณะ แต่ n8n URL ถูกเก็บเป็น Edge Function secret
  ส่วน ingest-document ตรวจสอบ Supabase user และ role admin ทุกครั้ง

4) Workflow n8n
CHAT:
- รับ POST JSON: {"question":"คำถาม"}
- ตอบ JSON: {"answer":"คำตอบจาก RAG"}
UPLOAD:
- รับ POST JSON: document_id, file_name, file_url, storage_path
- file_url เป็น signed URL อายุ 1 ชั่วโมง ให้ n8n ดาวน์โหลด PDF จาก URL นี้
- จากนั้น Extract PDF text > Text Splitter > Embeddings > Vector Store
- อย่าคาดหวัง multipart/form-data ใน workflow upload แบบเดิม ต้องปรับให้รับ JSON ตามสัญญานี้

5) เปิด GitHub Pages
- สร้าง GitHub repository และอัปโหลดไฟล์/โฟลเดอร์ทั้งหมดในโปรเจกต์นี้
- ไป Settings > Pages
- Build and deployment: Deploy from a branch
- เลือก branch main และ folder /(root) แล้ว Save
- เปิด URL ที่ GitHub Pages แสดงให้ (เช่น https://USERNAME.github.io/REPOSITORY/)
- แก้ Supabase Auth URL Configuration ให้ตรงกับ URL นี้

6) ทดสอบ
- เปิดหน้าแรก > chat.html แล้วลองถามคำถาม
- เปิด login.html เข้าด้วยบัญชีแอดมิน
- ไป dashboard.html > documents.html แล้วอัปโหลด PDF
- ตรวจสอบ Supabase Storage bucket documents และ workflow n8n

ข้อจำกัดและความปลอดภัย
- GitHub Pages ไม่มี PHP runtime ดังนั้นไม่มี .php และไม่มี api.php ในเวอร์ชันนี้
- Supabase anon key เป็น public key ออกแบบมาให้ใช้ใน browser ได้ โดยต้องใช้ RLS policies ตาม schema
- ห้ามเผยแพร่ service_role key, n8n webhook secret หรือรหัสผ่าน
- chat function เป็น public endpoint มีการจำกัดความยาวคำถาม 4,000 ตัวอักษร ควรเพิ่ม rate limit/CAPTCHA ก่อนเปิดสาธารณะ
- ไฟล์ PDF เก็บใน private Supabase Storage bucket
- n8n ต้องรองรับ JSON และดาวน์โหลดไฟล์จาก signed URL
