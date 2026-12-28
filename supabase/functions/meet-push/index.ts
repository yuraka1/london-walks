// Tells the phones of a family or of the crews that somebody calls them, also when the app is closed,
// and tells a person's own phones that it is time to go.
// The database decides who is told and in which words; this function only sends.
import { type Device, type Keys, makeKeys, send } from "./webpush.ts";

const SUBJECT = "https://yuraka1.github.io/london-walks/";
const corsHeaders = {
  "Access-Control-Allow-Origin": "https://yuraka1.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: corsHeaders });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const url = Deno.env.get("SUPABASE_URL"), anon = Deno.env.get("SUPABASE_ANON_KEY"), service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) return json({ error: "The function is not configured." }, 500);
  try {
    const body = await req.json().catch(() => ({}));
    // The clock of the database asks without a person. It can only send what is due anyway, and each message goes once.
    const due = body?.kind === "due";
    let user = null;
    if (!due) {
      const authorization = req.headers.get("Authorization") || "";
      if (!authorization.startsWith("Bearer ")) return json({ error: "Authentication required." }, 401);
      const who = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anon, Authorization: authorization } });
      user = who.ok ? (await who.json())?.id : null;
      if (!user) return json({ error: "A valid signed-in session is required." }, 401);
    }

    const admin = (path: string, init: RequestInit = {}) =>
      fetch(`${url}/rest/v1/${path}`, { ...init, headers: { apikey: service, Authorization: `Bearer ${service}`, "Content-Type": "application/json", ...(init.headers || {}) } });
    const readKeys = async (): Promise<Keys | null> => {
      const answer = await admin("push_keys?select=public_key,private_key");
      if (!answer.ok) throw new Error(`keys ${answer.status}`);
      return (await answer.json())[0] ?? null;
    };
    let keys = await readKeys();
    if (!keys && due) return json({ sent: 0 });
    if (!keys) {
      // Two phones may ask at the same moment: the first key stays, both read it back.
      await admin("push_keys", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=minimal" }, body: JSON.stringify(await makeKeys()) });
      keys = await readKeys();
      if (!keys) throw new Error("no key");
    }

    if (body.ask === "key") return json({ key: keys.public_key });
    if (!due && (!["call", "lost"].includes(body.kind) || !/^[0-9a-f-]{36}$/.test(String(body.meet)))) return json({ error: "Nothing to send." }, 400);

    const list = due
      ? await admin("rpc/take_leave_reminders", { method: "POST", body: "{}" })
      : await admin("rpc/push_for_meet", { method: "POST", body: JSON.stringify({ p_meet: body.meet, p_user: user, p_kind: body.kind }) });
    if (!list.ok) throw new Error(`list ${list.status}`);
    const devices = (await list.json() as (Device & { title: string; body: string })[]).slice(0, 200);
    const results = await Promise.all(devices.map((d) => send(d, JSON.stringify({ title: d.title, body: d.body, ...(due ? { tag: "leave" } : {}) }), keys!, SUBJECT, due ? "leave" : "meet")));
    const gone = devices.filter((_, i) => results[i] === false);
    await Promise.all(gone.map((d) => admin(`push_devices?endpoint=eq.${encodeURIComponent(d.endpoint)}`, { method: "DELETE" })));
    return json({ sent: results.filter((r) => r === true).length });
  } catch (e) {
    console.error(String(e));
    return json({ error: "The phones could not be told." }, 500);
  }
});
