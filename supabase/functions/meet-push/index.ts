// Tells the phones of a family or of the crews that somebody calls them, also when the app is closed,
// and tells a person's own phones that it is time to go.
// The database decides who is told and in which words; this function only sends.
// A signed-in person may ask for the public key and tell about an own meeting point. Only the clock of the database,
// which knows the scheduler secret, may send the reminders that are due: see docs/MEET_PUSH_SCHEDULER.md.
import { isScheduler, MIN_SECRET, readAsk, SCHEDULER_SECRET, signedInUser } from "./guard.ts";
import { type Device, type Keys, makeKeys, send } from "./webpush.ts";

const SUBJECT = "https://yuraka1.github.io/london-walks/";
const corsHeaders = {
  "Access-Control-Allow-Origin": "https://yuraka1.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
// Words of our own that are safe to write to the log.
class Trouble extends Error {}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: corsHeaders });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const url = Deno.env.get("SUPABASE_URL"), anon = Deno.env.get("SUPABASE_ANON_KEY"), service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) return json({ error: "The function is not configured." }, 500);
  try {
    const read = await readAsk(req);
    if (!("ask" in read)) return json({ error: read.error }, read.status);
    const ask = read.ask, due = ask.op === "due";
    let user: string | null = null;
    if (due) {
      const secret = Deno.env.get(SCHEDULER_SECRET);
      if ((secret || "").length < MIN_SECRET) console.error(`${SCHEDULER_SECRET} is missing or too short: no reminders are sent`);
      if (!await isScheduler(req, secret)) return json({ error: "Authentication required." }, 401);
    } else {
      user = await signedInUser(req, url, anon);
      if (!user) return json({ error: "A valid signed-in session is required." }, 401);
    }

    const admin = (path: string, init: RequestInit = {}) =>
      fetch(`${url}/rest/v1/${path}`, { ...init, headers: { apikey: service, Authorization: `Bearer ${service}`, "Content-Type": "application/json", ...(init.headers || {}) } });
    const readKeys = async (): Promise<Keys | null> => {
      const answer = await admin("push_keys?select=public_key,private_key");
      if (!answer.ok) throw new Trouble(`keys ${answer.status}`);
      return (await answer.json())[0] ?? null;
    };
    let keys = await readKeys();
    if (!keys && due) return json({ sent: 0 });
    if (!keys) {
      // Two phones may ask at the same moment: the first key stays, both read it back.
      await admin("push_keys", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=minimal" }, body: JSON.stringify(await makeKeys()) });
      keys = await readKeys();
      if (!keys) throw new Trouble("no key");
    }

    if (ask.op === "key") return json({ key: keys.public_key });

    const list = ask.op === "due"
      ? await admin("rpc/take_leave_reminders", { method: "POST", body: "{}" })
      : await admin("rpc/push_for_meet", { method: "POST", body: JSON.stringify({ p_meet: ask.meet, p_user: user, p_kind: ask.op }) });
    if (!list.ok) throw new Trouble(`list ${list.status}`);
    const devices = (await list.json() as (Device & { title: string; body: string })[]).slice(0, 200);
    const results = await Promise.all(devices.map((d) => send(d, JSON.stringify({ title: d.title, body: d.body, ...(due ? { tag: "leave" } : {}) }), keys!, SUBJECT, due ? "leave" : "meet")));
    const gone = devices.filter((_, i) => results[i] === false);
    await Promise.all(gone.map((d) => admin(`push_devices?endpoint=eq.${encodeURIComponent(d.endpoint)}`, { method: "DELETE" })));
    return json({ sent: results.filter((r) => r === true).length });
  } catch (e) {
    // An error of the platform may name an address of a phone, so only its kind is written down.
    console.error("meet-push", e instanceof Trouble ? e.message : e instanceof Error ? e.name : "error");
    return json({ error: "The phones could not be told." }, 500);
  }
});
