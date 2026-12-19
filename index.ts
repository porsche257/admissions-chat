import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const auth = req.headers.get("Authorization") || "";
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const userClient = createClient(url, anon, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const adminClient = createClient(url, service);
    const { data: profile } = await adminClient.from("profiles").select("role").eq("id", user.id).single();
    if (profile?.role !== "admin") return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const { document_id } = await req.json();
    const { data: doc, error } = await adminClient.from("documents").select("*").eq("id", document_id).single();
    if (error || !doc) throw new Error("Document not found");
    const { data: signed, error: signError } = await adminClient.storage.from("documents").createSignedUrl(doc.storage_path, 60 * 60);
    if (signError) throw signError;
    const webhook = Deno.env.get("N8N_UPLOAD_WEBHOOK");
    if (!webhook) throw new Error("Missing N8N_UPLOAD_WEBHOOK secret");
    const response = await fetch(webhook, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ document_id: doc.id, file_name: doc.file_name, file_url: signed.signedUrl, storage_path: doc.storage_path }) });
    if (!response.ok) throw new Error(`n8n returned HTTP ${response.status}`);
    await adminClient.from("documents").update({ status: "sent_to_n8n" }).eq("id", doc.id);
    return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: e.message || "Ingestion error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});