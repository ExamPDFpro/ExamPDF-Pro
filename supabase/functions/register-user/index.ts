import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

async function sha(value: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map(x => x.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ ok: false, error: "Method not allowed." }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) return json({ ok: false, error: "Registration service is not configured." }, 503);
    const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const body = await req.json();
    const identifier = String(body.identifier || "").trim();
    const password = String(body.password || "");
    const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier) ? identifier.toLowerCase() : "";
    const phone = !email ? identifier.replace(/[^\d+]/g, "") : "";
    if (!email && !/^\+[1-9]\d{7,14}$/.test(phone)) return json({ ok: false, error: "Enter a valid email address or phone number in international format." }, 400);
    if (password.length < 8 || password.length > 72) return json({ ok: false, error: "Password must be 8–72 characters." }, 400);

    const forwarded = (req.headers.get("x-forwarded-for") || req.headers.get("cf-connecting-ip") || "").split(",")[0].trim();
    const ipHash = await sha(forwarded || "unknown-ip");
    const identifierHash = await sha(email || phone);
    const { error: rateInsertError } = await admin.from("auth_registration_attempts").insert({ ip_hash: ipHash, identifier_hash: identifierHash });
    if (rateInsertError) throw rateInsertError;
    const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { count, error: rateCountError } = await admin.from("auth_registration_attempts")
      .select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gt("attempted_at", since);
    if (rateCountError) throw rateCountError;
    if ((count || 0) > 5) return json({ ok: false, error: "Too many registration attempts. Please try again later." }, 429);

    // Phone accounts sign in with an internal email derived from the number, so no SMS provider is needed.
    const loginEmail = email || (phone.replace(/\D/g, "") + "@phone.exampdfpro.com");
    const input: Record<string, unknown> = {
      password,
      email: loginEmail,
      phone: phone || undefined,
      email_confirm: true,
      phone_confirm: !!phone,
      user_metadata: { registration_source: "exampdfpro-new-frontend", phone: phone || undefined },
    };
    const { data, error } = await admin.auth.admin.createUser(input as any);
    if (error) {
      const msg = /already|registered|exists/i.test(error.message)
        ? "An account already exists. Please log in instead."
        : "Could not create the account. Check the contact details and try again.";
      return json({ ok: false, error: msg }, 409);
    }
    return json({ ok: true, user_id: data.user?.id });
  } catch (_error) {
    return json({ ok: false, error: "Registration is temporarily unavailable. Please try again later." }, 500);
  }
});
