// ตัวช่วยกลางสำหรับ index.html และ admin.html
const sb = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);

async function getAuth() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return { session: null, role: null };
  const { data } = await sb.from('profiles').select('role').eq('id', session.user.id).maybeSingle();
  return { session, role: (data && data.role) || 'user' };
}

function thaiAuthError(err) {
  const m = (err && err.message || '').toLowerCase();
  if (m.includes('invalid login')) return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
  if (m.includes('already registered')) return 'อีเมลนี้สมัครไว้แล้ว';
  if (m.includes('at least 6')) return 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร';
  if (m.includes('email not confirmed')) return 'กรุณายืนยันอีเมลก่อนเข้าสู่ระบบ';
  if (m.includes('rate limit')) return 'ลองบ่อยเกินไป กรุณารอสักครู่';
  return 'เกิดข้อผิดพลาด: ' + (err && err.message || 'ไม่ทราบสาเหตุ');
}

// ธีมสว่าง/มืด ใช้ร่วมกันทุกหน้า
function applyTheme(theme) {
  document.body.classList.toggle('dark', theme === 'dark');
  const label = document.getElementById('themeLabel');
  if (label) label.textContent = theme === 'dark' ? '☀ สว่าง' : '☾ มืด';
  localStorage.setItem('admissions-theme', theme);
}
function toggleTheme() {
  applyTheme(document.body.classList.contains('dark') ? 'light' : 'dark');
}
