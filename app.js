(() => {
  const cfg = window.APP_CONFIG || {};
  const ready = cfg.SUPABASE_URL && cfg.SUPABASE_URL.startsWith("https://") &&
    cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_URL.includes("YOUR-PROJECT");
  const client = ready && window.supabase ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;
  const $ = (id) => document.getElementById(id);
  const status = (el, msg, kind="") => { if(el){el.textContent=msg;el.className="status "+kind;} };
  const fmtSize = n => n < 1024*1024 ? (n/1024).toFixed(1)+" KB" : (n/1024/1024).toFixed(1)+" MB";
  async function requireAdmin() {
    if (!client) { location.href="login.html?setup=1"; return null; }
    const {data:{user}} = await client.auth.getUser();
    if (!user) { location.href="login.html"; return null; }
    const {data:profile,error} = await client.from("profiles").select("role").eq("id",user.id).maybeSingle();
    if (error || profile?.role !== "admin") { await client.auth.signOut(); alert("บัญชีนี้ไม่มีสิทธิ์แอดมิน"); location.href="login.html"; return null; }
    return user;
  }
  const loginForm=$("login-form");
  if(loginForm) loginForm.addEventListener("submit",async e=>{
    e.preventDefault(); const out=$("login-status");
    if(!client){status(out,"กรุณาตั้งค่า Supabase URL และ anon key ใน assets/config.js","error");return;}
    const {error}=await client.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});
    if(error){status(out,error.message,"error");return;}
    const {data:{user}}=await client.auth.getUser();
    const {data:profile}=await client.from("profiles").select("role").eq("id",user.id).maybeSingle();
    if(profile?.role!=="admin"){await client.auth.signOut();status(out,"บัญชีนี้ยังไม่ได้รับสิทธิ์แอดมิน","error");return;}
    location.href="dashboard.html";
  });
  const logout=$("logout-btn");
  if(logout) logout.addEventListener("click",async()=>{if(client)await client.auth.signOut();location.href="index.html";});
  if($("dashboard-status")) (async()=>{const user=await requireAdmin();if(user)$("admin-email").textContent=user.email;})();
  const chatForm=$("chat-form");
  if(chatForm) chatForm.addEventListener("submit",async e=>{
    e.preventDefault();const question=$("question").value.trim();if(!question)return;
    const messages=$("messages"), send=$("send-btn"), out=$("chat-status");
    const add=(txt,cls)=>{const d=document.createElement("div");d.className="bubble "+cls;d.textContent=txt;messages.appendChild(d);messages.scrollTop=messages.scrollHeight;return d;};
    add(question,"user");$("question").value="";send.disabled=true;const pending=add("กำลังค้นหาคำตอบ...","bot");
    try{
      if(!client) throw new Error("กรุณาตั้งค่า Supabase ใน assets/config.js");
      const {data,error}=await client.functions.invoke("chat",{body:{question}});
      if(error) throw error;
      pending.textContent=data?.answer||data?.output||"ยังไม่พบคำตอบจากระบบ";
    }catch(err){pending.textContent="ขออภัย เกิดข้อผิดพลาด: "+(err.message||"ไม่สามารถเชื่อมต่อระบบได้");}
    finally{send.disabled=false;$("question").focus();messages.scrollTop=messages.scrollHeight;}
  });
  const fileInput=$("pdf-file"), uploadBtn=$("upload-btn");
  if(fileInput){fileInput.addEventListener("change",()=>{const f=fileInput.files[0];$("file-name").textContent=f?`${f.name} (${fmtSize(f.size)})`:"ยังไม่ได้เลือกไฟล์";uploadBtn.disabled=!f;});}
  async function loadDocs(){
    const user=await requireAdmin();if(!user)return;
    const body=$("documents-list");body.innerHTML='<tr><td colspan="5">กำลังโหลด...</td></tr>';
    const {data,error}=await client.from("documents").select("*").order("created_at",{ascending:false});
    if(error){body.innerHTML=`<tr><td colspan="5">${escapeHtml(error.message)}</td></tr>`;return;}
    body.innerHTML="";
    if(!data?.length){body.innerHTML='<tr><td colspan="5" class="muted">ยังไม่มีเอกสาร</td></tr>';return;}
    data.forEach(doc=>{
      const tr=document.createElement("tr");
      const date=new Date(doc.created_at).toLocaleString("th-TH");
      tr.innerHTML=`<td>${escapeHtml(doc.file_name)}</td><td>${fmtSize(doc.size_bytes||0)}</td><td>${date}</td><td>${escapeHtml(doc.status||"uploaded")}</td><td><button class="small danger" data-delete="${doc.id}">ลบ</button></td>`;
      body.appendChild(tr);
    });
    body.querySelectorAll("[data-delete]").forEach(btn=>btn.addEventListener("click",()=>deleteDoc(btn.dataset.delete)));
  }
  function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
  async function deleteDoc(id){
    if(!confirm("ต้องการลบเอกสารนี้ใช่หรือไม่?"))return;
    const {data:doc}=await client.from("documents").select("storage_path").eq("id",id).single();
    if(doc?.storage_path) await client.storage.from("documents").remove([doc.storage_path]);
    const {error}=await client.from("documents").delete().eq("id",id);
    if(error) alert(error.message); else loadDocs();
  }
  if($("refresh-docs")) $("refresh-docs").addEventListener("click",loadDocs);
  if(uploadBtn) uploadBtn.addEventListener("click",async()=>{
    const user=await requireAdmin();if(!user)return;
    const file=fileInput.files[0], out=$("upload-status");
    if(!file)return;
    if(file.type!=="application/pdf"&&!file.name.toLowerCase().endsWith(".pdf")){status(out,"รองรับเฉพาะ PDF","error");return;}
    if(file.size>20*1024*1024){status(out,"ไฟล์ต้องมีขนาดไม่เกิน 20 MB","error");return;}
    uploadBtn.disabled=true;status(out,"กำลังอัปโหลดไปยัง Supabase Storage...");
    const id=crypto.randomUUID(), safeName=file.name.replace(/[^a-zA-Z0-9ก-๙._-]/g,"_"), path=`${user.id}/${id}-${safeName}`;
    try{
      const {error:storageError}=await client.storage.from("documents").upload(path,file,{contentType:"application/pdf",upsert:false});
      if(storageError)throw storageError;
      const {data:doc,error:dbError}=await client.from("documents").insert({id,user_id:user.id,file_name:file.name,storage_path:path,size_bytes:file.size,status:"uploaded"}).select().single();
      if(dbError)throw dbError;
      status(out,"บันทึกสำเร็จ กำลังส่งเอกสารให้ n8n...");
      const {error:fnError}=await client.functions.invoke("ingest-document",{body:{document_id:doc.id}});
      if(fnError) {await client.from("documents").update({status:"ingest_error"}).eq("id",doc.id);throw fnError;}
      await client.from("documents").update({status:"sent_to_n8n"}).eq("id",doc.id);
      status(out,"อัปโหลดและส่งให้ n8n สำเร็จ","success");fileInput.value="";$("file-name").textContent="ยังไม่ได้เลือกไฟล์";loadDocs();
    }catch(err){status(out,"ดำเนินการไม่สำเร็จ: "+(err.message||"เกิดข้อผิดพลาด"),"error");}
    finally{uploadBtn.disabled=!fileInput.files[0];}
  });
  if($("documents-list")) loadDocs();
})();