// Plans a trip, changes a plan in words, and counts times, ways, budget and tickets. The page sends the form, the keys of the models stay here.
// Nothing of the person's walks is changed: the plan is given back, the person looks at it, and the app saves it in the usual way.
// Asked by people with an account, or by guests with a pass that ends by itself. docs/TRIAL.md, docs/PLAN_TRIP.md
import { readAsk } from "./ask.ts";
import { type City, readCity } from "./places.ts";
import { build, question, recount, repair, shape, ticketsFor, toSpots } from "./plan.ts";
import { chooseProviders, type Provider, ProviderError } from "./provider.ts";
import { isLive } from "../_shared/provider.ts";
import { addressOf, baseWith, countryOf, fingerprint, headersFor, newPass, whoAsks } from "../_shared/who.ts";

const LIMITS: Record<string, [number, string]> = {
  you: [429, "You have used all your plans for today. There will be more tomorrow."],
  guest: [429, "You have used the plans we give without an account. Sign in to go on, or come back tomorrow."],
  guests: [429, "The planner is full for people without an account today. Sign in to go on, or come back tomorrow."],
  day: [429, "The planner has made enough plans for today. There will be more tomorrow."],
  month: [429, "The planner has made enough plans for this month."],
  busy: [409, "A plan is being made already. Wait a moment."],
  other: [409, "This number belongs to another question."],
  uses: [429, "That was a lot for one day. Try again tomorrow."],
  off: [503, "The planner is switched off for now."],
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
const CALLS = 4, WAIT = 25000, ALL = 70000; // at most four questions to a model for one plan, and a bit more than a minute

Deno.serve(async (req: Request) => {
  const headers = headersFor(req);
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
  const limit = (code: string) => json({ error: LIMITS[code][1], code }, LIMITS[code][0]);
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return json({ error: "Method not allowed", code: "method" }, 405);
  const id = crypto.randomUUID().slice(0, 8), log = (what: string) => console.error("plan-trip", id, what);
  const env = (n: string) => Deno.env.get(n), url = env("SUPABASE_URL"), anon = env("SUPABASE_ANON_KEY"), service = env("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) {
    log("a setting is missing");
    return json({ error: "The planner is not set up yet.", code: "not_set_up" }, 503);
  }
  const ask4 = baseWith(url, service, countryOf(req));
  let run: string | null = null, last: Provider | null = null, model = "";
  const began = Date.now(), used = { p_tokens_in: 0, p_tokens_out: 0 };
  let cost: number | null = null;
  const finish = (code: string | null, answer: unknown = null) => ask4("finish_ai_run", { p_run: run, p_code: code, p_answer: answer, p_ms: Date.now() - began, ...used, p_cost: cost, p_provider: last?.name ?? "none", p_model: model || last?.model || "none" });
  try {
    // Who asks: an account, or a guest pass. A pass is good for the planner only, never for anybody's walks.
    const { user, guest, pass, down } = await whoAsks(req, ask4, url, anon);
    if (down) return log(`sign-in ${down}`), json({ error: "The sign-in could not be checked. Try again.", code: "sign_in_down" }, 503);
    const read = await readAsk(req);
    if (!("asked" in read)) return json({ error: read.error, code: read.code }, read.status);
    const asked = read.asked;
    if (asked.task === "pass") {
      const opened = await newPass(req, ask4, service);
      return opened.state === "ok" ? json({ pass: opened.pass, ends: opened.ends, ...(isLive(env) ? {} : { practice: true }) }) : limit(opened.state === "off" ? "off" : opened.state === "address" ? "guest" : "guests");
    }
    const who = user ?? guest;
    if (!who) return json({ error: pass ? "This pass has ended." : "Sign in first.", code: pass ? "pass" : "sign_in" }, 401);

    const paid = asked.task === "plan" || asked.task === "change";
    if (!paid && await ask4("count_planner_use", { p_who: who }) !== true) return limit("uses");
    if (asked.task === "cities") return json({ cities: await ask4("planner_cities", {}) });
    const destination = asked.task === "tickets" ? asked.destination : asked.ask.destination, first = asked.task === "tickets" ? asked.places[0] : null;
    const city: City | null = readCity(await ask4("planner_places", { p_destination: destination, p_lat: first?.lat ?? null, p_lon: first?.lon ?? null }));
    if (!city) return json({ error: TROUBLE.no_places[1], code: "no_places" }, TROUBLE.no_places[0]);
    if (asked.task === "tickets") return json(ticketsFor(asked.places, asked.people, city));
    const { ask } = asked, walk = "walk" in asked ? toSpots(asked.walk, city.places) : undefined, starts = "starts" in asked ? asked.starts : undefined;
    if (asked.task === "count") return json({ plan: recount(ask, city, walk!, starts) });
    if (asked.task === "example") {
      const by = new Map(city.places.map((p) => [p.id, p])), day = (city.example?.stops ?? []).flatMap((s) => by.has(s) ? [{ place: by.get(s)!, minutes: by.get(s)!.minutes, at: "", done: false }] : []);
      if (!day.length) return json({ error: TROUBLE.no_places[1], code: "no_places" }, TROUBLE.no_places[0]);
      const plan = recount({ ...ask, days: 1, start: null }, city, [day]);
      plan.days[0].title = city.example!.title;
      return json({ plan, example: true });
    }

    if (!chooseProviders(env).length) return log("no key"), json({ error: "The planner is not set up yet.", code: "not_set_up" }, 503);
    // The database counts the plan before anything is paid, and knows a question it has already answered.
    const mark = await fingerprint(JSON.stringify(asked));
    const start = await ask4("begin_ai_run", { p_user: user, p_guest: guest, p_address: guest ? await addressOf(req, service) : null, p_ask: ask.ask, p_mark: mark, p_task: asked.task });
    if (start?.state === "done") return json({ plan: start.answer, again: true });
    if (typeof start?.state === "string" && LIMITS[start.state]) return limit(start.state);
    if (start?.state !== "go" || typeof start.run !== "string") throw Error("begin_ai_run said something else");
    run = start.run;

    const providers = chooseProviders(env, start.chain), places = [...city.places, ...(walk ?? []).flat().map((s) => s.place).filter((p) => !city.places.includes(p))], form = shape(places, !!walk);
    const asking = question(ask, places, asked.task === "change" ? { walk: walk!, starts: starts!, request: asked.request } : undefined);
    let messages = asking, spare: ReturnType<typeof recount> | null = null, trouble: ProviderError | null = null;
    // One answer and one chance to correct it from each provider. Trouble with one goes straight to the next.
    for (let who = 0, tries = 0, calls = 0; who < providers.length && calls < CALLS; calls++) {
      const left = ALL - (Date.now() - began);
      if (left < 3000) {
        trouble ??= new ProviderError("timeout");
        break;
      }
      last = providers[who];
      model = "";
      let said;
      try {
        said = await last.say(messages, form, Math.min(WAIT, left));
      } catch (e) {
        if (!(e instanceof ProviderError)) throw e;
        log(`${last.name} ${e.code} ${e.status}`);
        trouble = e;
        who++;
        tries = 0;
        continue;
      }
      trouble = null;
      model = said.model;
      used.p_tokens_in += said.tokensIn;
      used.p_tokens_out += said.tokensOut;
      cost = said.cost === null ? cost : (cost ?? 0) + said.cost;
      const made = build(said.text, ask, city, walk, starts);
      if ("plan" in made && (!made.tight || tries)) {
        await finish(null, made.plan);
        return json({ plan: made.plan });
      }
      if ("plan" in made) spare = made.plan; // good, only too expensive: one more try, otherwise this one
      const wrong = "plan" in made ? [made.tight] : made.wrong;
      log(`${last.name} bad answer: ${wrong.length}`);
      messages = repair(asking, said.text, wrong);
      if (++tries > 1) who++, tries = 0;
      if (spare && tries === 0) break;
    }
    if (spare) {
      await finish(null, spare);
      return json({ plan: spare });
    }
    if (trouble) throw trouble;
    await finish("bad_answer");
    return json({ error: `${TROUBLE.bad_answer[1]} (${id})`, code: "bad_answer" }, TROUBLE.bad_answer[0]);
  } catch (e) {
    const code = e instanceof ProviderError ? e.code : "error";
    if (!(e instanceof ProviderError)) log(e instanceof Error ? /^\w+ \d+$/.test(e.message) ? e.message : e.name : "error");
    if (run) await finish(code).catch(() => log("the end was not written"));
    return json({ error: `${TROUBLE[code][1]} (${id})`, code }, TROUBLE[code][0]);
  }
});
