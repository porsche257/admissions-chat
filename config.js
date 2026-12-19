// แก้ค่าตรงนี้ให้ตรงกับโปรเจกต์ของคุณ
// ใช้ได้เฉพาะ anon (public) key เท่านั้น ห้ามใส่ service_role key ในไฟล์นี้
window.CONFIG = {
  SUPABASE_URL: 'https://YOUR_PROJECT.supabase.co',
  SUPABASE_ANON_KEY: 'YOUR_SUPABASE_ANON_PUBLIC_KEY',
  N8N_CHAT_URL: 'https://YOUR_N8N_HOST/webhook/chat',
  N8N_INGEST_URL: 'https://YOUR_N8N_HOST/webhook/ingest'
};
