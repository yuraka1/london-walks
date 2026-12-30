// Makes an account for the trial: a name and a password of the tester's own choice, no e-mail address and no Google.
// ONLY for the test project. The live app signs in with Google and never gets this function. docs/TRIAL.md
const HOME = "https://yuraka1.github.io";
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");

Deno.serve(async (req: Request) => {
  const headers = { "Access-Control-Allow-Origin": HOME, "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Content-Type": "application/json", "Cache-Control": "no-store" };
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const url = Deno.env.get("SUPABASE_URL"), service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !service) return json({ error: "Trial accounts are not set up." }, 503);
  if (Number(req.headers.get("Content-Length")) > 1000) return json({ error: "This is too long." }, 413);
  const body = await req.json().catch(() => null), name = typeof body?.name === "string" ? body.name.trim().toLowerCase() : "", password = body?.password;
  if (!/^[a-z0-9][a-z0-9_-]{2,29}$/.test(name)) return json({ error: "Choose a name of 3 to 30 letters or digits, without spaces." }, 400);
  if (typeof password !== "string" || password.length < 8 || password.length > 72) return json({ error: "Choose a password of at least 8 signs." }, 400);
  const admin = { "Content-Type": "application/json", "apikey": service, "Authorization": `Bearer ${service}` };
  try {
    const ip = req.headers.get("cf-connecting-ip") || (req.headers.get("x-forwarded-for") || "none").split(",")[0].trim(), net = ip.includes(":") ? ip.split(":").slice(0, 4).join(":") : ip;
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(service), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]), address = hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode("trial address " + net)));
    const may = await fetch(`${url}/rest/v1/rpc/reserve_trial_account`, { method: "POST", headers: admin, body: JSON.stringify({ p_address: address }), signal: AbortSignal.timeout(6000) });
    if (!may.ok) throw Error("reserve " + may.status);
    if (await may.json() !== true) return json({ error: "Too many new accounts today. Try again tomorrow." }, 429);
    const made = await fetch(`${url}/auth/v1/admin/users`, { method: "POST", headers: admin, body: JSON.stringify({ email: `${name}@trial.anywalks.test`, password, email_confirm: true, user_metadata: { full_name: name } }), signal: AbortSignal.timeout(8000) });
    if (made.ok) return json({ ok: true });
    const why = await made.json().catch(() => null), code = String(why?.error_code || why?.code || "");
    if (/exists/.test(code)) return json({ error: "This name is taken. Sign in with it, or choose another." }, 409);
    if (/weak/.test(code)) return json({ error: "This password is too easy. Choose another." }, 400);
    throw Error("made " + made.status);
  } catch (e) {
    console.error("trial-account", e instanceof Error ? (/^\w+ \d+$/.test(e.message) ? e.message : e.name) : "error");
    return json({ error: "The account could not be made. Try again." }, 502);
  }
});
