// Makes a plan for a trip. The page sends the form, the key of the model stays here. Nothing of the person's walks is changed:
// the plan is given back, the person looks at it, and the app saves it in the usual way. docs/PLAN_TRIP.md
import { readAsk } from "./ask.ts";
import { byHand } from "./places.ts";
import { build, question, repair } from "./plan.ts";
import { chooseProvider, ProviderError } from "./provider.ts";

const HOME = "https://yuraka1.github.io";
function originFor(req: Request): string {
  const allowed = [HOME, ...(Deno.env.get("APP_ORIGINS") || "").split(",").map((o) => o.trim()).filter((o) => /^https:\/\/[a-z0-9.-]+$/.test(o))], asked = req.headers.get("Origin") || "";
  return allowed.includes(asked) ? asked : HOME;
}
const LIMITS: Record<string, [number, string]> = {
  you: [429, "You have made five plans today. There will be more tomorrow."],
  day: [429, "The planner has made enough plans for today. There will be more tomorrow."],
  month: [429, "The planner has made enough plans for this month."],
  busy: [409, "A plan is being made already. Wait a moment."],
  other: [409, "This number belongs to another question."],
};
const TROUBLE: Record<string, [number, string]> = {
  timeout: [504, "The planner took too long. Try again."],
  busy: [503, "The planner is busy. Try again in a few minutes."],
  refused: [502, "The planner did not answer. Try again later."],
  down: [502, "The planner did not answer. Try again later."],
  cut: [502, "The plan became too long. Ask for fewer days."],
  bad_answer: [502, "The planner did not make a good plan. Try again, or ask for less."],
  no_places: [422, "The planner does not know this place yet."],
  error: [500, "The plan could not be made."],
};

Deno.serve(async (req: Request) => {
  const headers = { "Access-Control-Allow-Origin": originFor(req), "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Content-Type": "application/json", "Vary": "Origin" };
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return json({ error: "Method not allowed", code: "method" }, 405);
  const id = crypto.randomUUID().slice(0, 8), log = (what: string) => console.error("plan-trip", id, what);
  const url = Deno.env.get("SUPABASE_URL"), anon = Deno.env.get("SUPABASE_ANON_KEY"), service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), provider = chooseProvider((n) => Deno.env.get(n));
  if (!url || !anon || !service || !provider) {
    log("a setting is missing");
    return json({ error: "The planner is not set up yet.", code: "not_set_up" }, 503);
  }
  const ask4 = async (name: string, body: unknown) => {
    const r = await fetch(`${url}/rest/v1/rpc/${name}`, { method: "POST", headers: { "Content-Type": "application/json", "apikey": service, "Authorization": `Bearer ${service}` }, body: JSON.stringify(body), signal: AbortSignal.timeout(6000) });
    if (!r.ok) throw Error(`${name} ${r.status}`);
    return await r.json();
  };
  let run: string | null = null;
  const began = Date.now(), used = { p_tokens_in: 0, p_tokens_out: 0 };
  const finish = async (code: string | null, answer: unknown = null) => {
    const price = (name: string) => Number(Deno.env.get(name) || NaN); // dollars for a million tokens
    const cost = (used.p_tokens_in * price("AI_PRICE_IN") + used.p_tokens_out * price("AI_PRICE_OUT")) / 1e6;
    await ask4("finish_ai_run", { p_run: run, p_code: code, p_answer: answer, p_ms: Date.now() - began, ...used, p_cost: Number.isFinite(cost) ? cost : null });
  };
  try {
    const authorization = req.headers.get("Authorization") || "";
    if (!/^Bearer \S+$/.test(authorization)) return json({ error: "Sign in first.", code: "sign_in" }, 401);
    const who = await fetch(`${url}/auth/v1/user`, { headers: { "apikey": anon, "Authorization": authorization }, signal: AbortSignal.timeout(6000) });
    if (!who.ok) {
      await who.body?.cancel();
      return who.status >= 500 ? (log(`sign-in ${who.status}`), json({ error: "The sign-in could not be checked. Try again.", code: "sign_in_down" }, 503)) : json({ error: "Sign in again.", code: "sign_in" }, 401);
    }
    const user = (await who.json())?.id;
    if (typeof user !== "string") return json({ error: "Sign in again.", code: "sign_in" }, 401);

    const read = await readAsk(req);
    if (!("ask" in read)) return json({ error: read.error, code: read.code }, read.status);
    const ask = read.ask, places = await byHand.find(ask.destination);
    if (!places.length) return json({ error: TROUBLE.no_places[1], code: "no_places" }, TROUBLE.no_places[0]);

    // The database counts the plan before anything is paid, and knows a question it has already answered.
    const mark = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(ask))))].map((b) => b.toString(16).padStart(2, "0")).join("");
    const start = await ask4("begin_ai_run", { p_user: user, p_ask: ask.ask, p_mark: mark, p_provider: provider.name, p_model: provider.model });
    if (start?.state === "done") return json({ plan: start.answer, again: true });
    if (typeof start?.state === "string" && LIMITS[start.state]) return json({ error: LIMITS[start.state][1], code: start.state }, LIMITS[start.state][0]);
    if (start?.state !== "go" || typeof start.run !== "string") throw Error("begin_ai_run said something else");
    run = start.run;

    let messages = question(ask, places), wrong: string[] = [];
    for (let attempt = 0; attempt < 2; attempt++) { // one answer, and one chance to correct it
      const said = await provider.say(messages);
      used.p_tokens_in += said.tokensIn;
      used.p_tokens_out += said.tokensOut;
      const made = build(said.text, ask, places);
      if ("plan" in made) {
        await finish(null, made.plan);
        return json({ plan: made.plan });
      }
      wrong = made.wrong;
      messages = repair(messages, said.text, wrong);
    }
    log(`bad answer, ${wrong.length} things`);
    await finish("bad_answer");
    return json({ error: `${TROUBLE.bad_answer[1]} (${id})`, code: "bad_answer" }, TROUBLE.bad_answer[0]);
  } catch (e) {
    const code = e instanceof ProviderError ? e.code : "error";
    log(e instanceof ProviderError ? `${provider.name} ${e.code} ${e.status}` : e instanceof Error ? /^\w+ \d+$/.test(e.message) ? e.message : e.name : "error");
    if (run) await finish(code).catch(() => log("the end was not written"));
    return json({ error: `${TROUBLE[code][1]} (${id})`, code }, TROUBLE[code][0]);
  }
});
