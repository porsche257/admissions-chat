# Admissions AI : คู่มือติดตั้ง

โครงสร้าง: เว็บ (HTML) → n8n (webhook) → Supabase (ล็อกอิน, ฐานข้อมูล, เวกเตอร์) + OpenAI

```
แอดมิน ─ล็อกอิน→ admin.html ─ดึงข้อความจากไฟล์ในเบราว์เซอร์→ n8n /ingest ─→ ตัดชิ้น + embedding → Supabase
ผู้ใช้ ─ล็อกอิน→ index.html ─คำถาม→ n8n /chat ─→ ค้นเวกเตอร์ + LLM → คำตอบ + แหล่งที่มา
```

## 1) Supabase
1. สร้างโปรเจกต์ → **SQL Editor** → วาง `supabase.sql` ทั้งไฟล์ → Run
2. **Authentication → Providers → Email**: ตอนทดสอบแนะนำปิด "Confirm email" (ถ้าเปิด ผู้สมัครต้องกดยืนยันในอีเมลก่อน)
3. เปิดหน้าเว็บ สมัครบัญชีของคุณก่อน แล้วกลับมารัน SQL นี้เพื่อตั้งเป็นแอดมิน
   ```sql
   update public.profiles set role = 'admin' where email = 'you@example.com';
   ```
   (ทุกคนที่สมัครเองจะเป็น `user` เสมอ ไม่มีทางเลื่อนตัวเองเป็นแอดมินได้)
4. **Project Settings → API** คัดลอก 3 ค่า: Project URL, `anon` key, `service_role` key

## 2) n8n
1. Import `n8n-ingest.json` และ `n8n-chat.json` (Workflows → Import from file)
2. ในแต่ละ workflow เปิดโหนด **Config** แล้วแก้ 4 ค่า: `supabase_url`, `anon_key`, `service_key`, `openai_key`
3. กด **Active** ทั้งสอง workflow
4. คัดลอก **Production URL** ของโหนด Webhook (รูปแบบ `https://โฮสต์ของคุณ/webhook/chat` และ `/webhook/ingest`) ไม่ใช่ Test URL

> ถ้าเรียกจากเบราว์เซอร์แล้วติด CORS ให้ตรวจว่าโหนด Webhook มี Allowed Origins เป็น `*` (หรือใส่โดเมนเว็บของคุณ)

## 3) หน้าเว็บ
1. แก้ `config.js` ใส่ Supabase URL, anon key และ URL ของ webhook ทั้งสอง
2. ทดสอบในเครื่อง: `python3 -m http.server 8000` แล้วเปิด http://localhost:8000
3. ขึ้นใช้งานจริงด้วย Netlify / Vercel / Cloudflare Pages / GitHub Pages ได้เลย (เป็นไฟล์ static)

## วิธีใช้
- ผู้ใช้ทั่วไป: สมัคร/เข้าสู่ระบบ → คุยกับแชทบอทในหน้าแรก
- แอดมิน: เข้าสู่ระบบด้วยฟอร์มเดียวกัน → ระบบพาไป `admin.html` อัตโนมัติ → ลากไฟล์ PDF/DOCX/TXT/MD/CSV มาวาง → รอสถานะ "พร้อมใช้งาน" → ถามแชทบอทได้ทันที

## ความปลอดภัย (สำคัญ)
- `service_role` key และ OpenAI key อยู่ใน n8n เท่านั้น ห้ามใส่ใน `config.js`
- สิทธิ์แอดมินบังคับที่ฐานข้อมูล (RLS) และตรวจซ้ำใน n8n ด้วย token ของผู้ใช้ การซ่อนหน้าในเบราว์เซอร์ไม่ใช่ตัวป้องกันจริง
- webhook `/chat` ปฏิเสธคนที่ไม่ได้ล็อกอิน (401) กันคนนอกใช้ OpenAI ของคุณ
- ประวัติแชทเก็บในเบราว์เซอร์ของผู้ใช้เอง (localStorage) ถ้าอยากเก็บบนเซิร์ฟเวอร์ ต้องเพิ่มตาราง `chats` เพิ่ม

## ข้อจำกัดที่ควรรู้
- PDF ที่เป็นภาพสแกนจะไม่มีข้อความให้ดึง ต้องทำ OCR ก่อนอัปโหลด
- ตารางซับซ้อนใน PDF อาจเรียงข้อความเพี้ยน ถ้าข้อมูลสำคัญเป็นตาราง (เช่น ค่าเทอม) แนะนำแปลงเป็น CSV หรือ TXT
- เปลี่ยนโมเดลได้ในโค้ดของโหนด Code: embedding ใช้ `text-embedding-3-small` (1536 มิติ ตรงกับ `vector(1536)` ใน SQL ถ้าเปลี่ยนโมเดลต้องแก้ SQL ให้ตรงมิติ) และแชทใช้ `gpt-4o-mini`
