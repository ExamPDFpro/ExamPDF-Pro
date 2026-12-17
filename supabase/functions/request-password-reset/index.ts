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
    const sid = Deno.env.get("TWILIO_ACCOUNT_SID"), auth = Deno.env.get("TWILIO_AUTH_TOKEN");
    const messagingSid = Deno.env.get("TWILIO_MESSAGING_SERVICE_SID"), from = Deno.env.get("TWILIO_FROM_NUMBER");
    if (!sid || !auth || (!messagingSid && !from)) return json({ ok: false, error: "SMS delivery is not configured yet. Please use your registered email or contact support." }, 503);

    const admin = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
    const body = await req.json();
    const phone = String(body.phone || "").replace(/[^\d+]/g, "");
    if (!/^\+[1-9]\d{7,14}$/.test(phone)) return json({ ok: false, error: "Enter a valid phone number with country code." }, 400);

    const forwarded = (req.headers.get("x-forwarded-for") || req.headers.get("cf-connecting-ip") || "").split(",")[0].trim();
    const ipHash = await sha(forwarded || "unknown-ip"), identifierHash = await sha(phone);
    const { error: insertError } = await admin.from("auth_recovery_attempts").insert({ ip_hash: ipHash, identifier_hash: identifierHash });
    if (insertError) throw insertError;
    const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { count, error: countError } = await admin.from("auth_recovery_attempts").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gt("attempted_at", since);
    if (countError) throw countError;
    if ((count || 0) > 4) return json({ ok: false, error: "Too many reset requests. Please try again later." }, 429);

    const { data: profile, error: profileError } = await admin.from("profiles").select("id").eq("phone", phone).maybeSingle();
    if (profileError) throw profileError;
    if (!profile) return json({ ok: true, message: "If an account exists for this number, a reset link has been sent." });

    const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
    const token = [...tokenBytes].map(x => x.toString(16).padStart(2, "0")).join("");
    const tokenHash = await sha(token);
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    const { error: tokenError } = await admin.from("password_reset_tokens").insert({ user_id: profile.id, token_hash: tokenHash, expires_at: expiresAt });
    if (tokenError) throw tokenError;

    const resetUrl = "https://exampdfpro.com/#/reset-password?token=" + token;
    const form = new URLSearchParams({ To: phone, Body: "ExamPDF Pro password reset: " + resetUrl + " This link expires in 30 minutes. If you did not request this, ignore this message." });
    if (messagingSid) form.set("MessagingServiceSid", messagingSid); else form.set("From", from!);
    const sms = await fetch("https://api.twilio.com/2010-04-01/Accounts/" + sid + "/Messages.json", {
      method: "POST",
      headers: { Authorization: "Basic " + btoa(sid + ":" + auth), "Content-Type": "application/x-www-form-urlencoded" },
      body: form,
    });
    if (!sms.ok) {
      await admin.from("password_reset_tokens").delete().eq("token_hash", tokenHash);
      return json({ ok: false, error: "SMS delivery failed. Please try again or contact support." }, 502);
    }
    return json({ ok: true, message: "If an account exists for this number, a reset link has been sent." });
  } catch (_error) {
    return json({ ok: false, error: "Password reset is temporarily unavailable." }, 500);
  }
});
