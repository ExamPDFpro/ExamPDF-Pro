import { createClient } from "npm:@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map(x => x.toString(16).padStart(2, "0")).join("");

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ ok: false, error: "Method not allowed." }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key) return json({ ok: false, error: "Password recovery is not configured." }, 503);
    const { token, password } = await req.json();
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/i.test(token)) return json({ ok: false, error: "This reset link is invalid or has expired." }, 400);
    if (typeof password !== "string" || password.length < 8 || password.length > 72) return json({ ok: false, error: "Password must be 8–72 characters." }, 400);
    const admin = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
    const tokenHash = await sha(token);
    const { data: row, error } = await admin.from("password_reset_tokens").select("id,user_id").eq("token_hash", tokenHash).is("consumed_at", null).gt("expires_at", new Date().toISOString()).maybeSingle();
    if (error) throw error;
    if (!row) return json({ ok: false, error: "This reset link is invalid or has expired. Request a new one." }, 400);
    const { data: claimed, error: claimError } = await admin.from("password_reset_tokens").update({ consumed_at: new Date().toISOString() }).eq("id", row.id).is("consumed_at", null).select("id").maybeSingle();
    if (claimError) throw claimError;
    if (!claimed) return json({ ok: false, error: "This reset link has already been used." }, 400);
    const { error: updateError } = await admin.auth.admin.updateUserById(row.user_id, { password });
    if (updateError) return json({ ok: false, error: "Could not update the password. Request a new reset link." }, 500);
    await admin.from("password_reset_tokens").delete().eq("user_id", row.user_id).neq("id", row.id);
    return json({ ok: true });
  } catch (_error) {
    return json({ ok: false, error: "Password reset is temporarily unavailable." }, 500);
  }
});
