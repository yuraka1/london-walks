// Everything the app asks a model for: a new walk, a change of a walk in words, walks from ideas, wishes into a plan, a trip with friends,
// opening hours, guides and prices of tickets. The page sends fields, the questions and the keys stay here, and only a checked answer goes back.
// Asked by people with an account, or by guests with a pass that ends by itself. Nothing of their walks is changed here: the app shows the answer and keeps it in the usual way. docs/AI_TASKS.md
import { readAsk } from "./ask.ts";
import { BadAnswer, Run } from "./run.ts";
import { type GuideBook, NoTour } from "./tours.ts";
import { Nothing, work } from "./tasks.ts";
import { chooseProviders, isLive, type Link, ProviderError } from "../_shared/provider.ts";
import { addressOf, baseWith, countryOf, fingerprint, headersFor, newPass, whoAsks } from "../_shared/who.ts";
import { mock } from "./mock.ts";

// Groq has a browser of its own and few requests a day on its free level, so it searches and OpenRouter writes. Each stands in for the other.
const WRITERS: Link[] = [{ provider: "openrouter", models: ["openai/gpt-oss-120b", "google/gemma-4-31b-it"], in: 0.1, out: 0.5 }, { provider: "groq", models: ["openai/gpt-oss-120b"], in: 0.33, out: 0.71 }];
const LOOKERS: Link[] = [{ provider: "groq", models: ["openai/gpt-oss-120b"], in: 0.33, out: 0.71 }, { provider: "openrouter", models: ["openai/gpt-oss-120b"], in: 0.1, out: 0.5 }];
const LIMITS: Record<string, [number, string]> = {
  you: [429, "You have used all your questions for today. There will be more tomorrow."],
  looks: [429, "You have used all your searches for today. There will be more tomorrow."],
  day: [429, "The app has answered enough questions for today. There will be more tomorrow."],
  month: [429, "The app has answered enough questions for this month."],
  guest: [429, "You have used what we give without an account. Sign in to go on, or come back tomorrow."],
  guests: [429, "It is full for people without an account today. Sign in to go on, or come back tomorrow."],
  busy: [409, "Your last question is still being answered. Wait a moment."],
  other: [409, "This number belongs to another question."],
  off: [503, "This is switched off for now."],
};
const TROUBLE: Record<string, [number, string]> = {
  timeout: [504, "It took too long. Try again."],
  busy: [503, "Too many people ask right now. Try again in a few minutes."],
  refused: [502, "There was no answer. Try again later."],
  down: [502, "There was no answer. Try again later."],
  cut: [502, "The answer became too long. Ask for less at once."],
  bad_answer: [502, "There was no good answer. Try again, or ask for less."],
  nothing: [502, "Nothing could be confirmed on the web. Try again later, or look at the official sites."],
  no_tour: [404, "This tour is not there any more, or it is not open for you."],
  error: [500, "This did not work. Try again."],
};
const ALL = 125000; // the server stops a function after 150 seconds

Deno.serve(async (req: Request) => {
  const headers = headersFor(req), json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers }), sorry = (code: string, id = "") => json({ error: TROUBLE[code][1] + (id && ` (${id})`), code }, TROUBLE[code][0]);
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return json({ error: "Method not allowed", code: "method" }, 405);
  // Neither the question nor the answer is written to the log.
  const id = crypto.randomUUID().slice(0, 8), log = (what: string) => console.error("ai-task", id, what);
  const env = (n: string) => Deno.env.get(n), url = env("SUPABASE_URL"), anon = env("SUPABASE_ANON_KEY"), service = env("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) return log("a setting is missing"), json({ error: "This is not set up yet.", code: "not_set_up" }, 503);
  const base = baseWith(url, service, countryOf(req));
  const began = Date.now(), practice = isLive(env) ? {} : { practice: true }; // nobody may take an answer of the stand-in for a real one
  let started = "", run: Run | null = null;
  const finish = (code: string | null, answer: unknown = null) => base("finish_ai_run", { p_run: started, p_code: code, p_answer: answer, p_ms: Date.now() - began, p_tokens_in: run?.tokensIn ?? 0, p_tokens_out: run?.tokensOut ?? 0, p_cost: run?.cost ?? null, p_provider: run?.who ?? "none", p_model: run?.model ?? "none" });
  try {
    const { user, guest, pass, down } = await whoAsks(req, base, url, anon);
    if (down) return log(`sign-in ${down}`), json({ error: "The sign-in could not be checked. Try again.", code: "sign_in_down" }, 503);
    const read = await readAsk(req);
    if (!("asked" in read)) return json({ error: read.error, code: read.code }, read.status);
    const { asked } = read, limit = (code: string) => json({ error: LIMITS[code][1], code }, LIMITS[code][0]);
    if (asked.task === "pass") {
      const opened = await newPass(req, base, service);
      return opened.state === "ok" ? json({ pass: opened.pass, ends: opened.ends, ...practice }) : limit(opened.state === "off" ? "off" : opened.state === "address" ? "guest" : "guests");
    }
    if (!user && !guest) return json({ error: pass ? "This pass has ended." : "Sign in first.", code: pass ? "pass" : "sign_in" }, 401);
    // These are about the ideas of a family and about trips with friends, and both need an account.
    if (!user && (asked.task === "ideas" || asked.task === "trip")) return json({ error: "Sign in first.", code: "sign_in" }, 401);
    if (!chooseProviders(env, null, WRITERS, mock).length) return log("no key"), json({ error: "This is not set up yet.", code: "not_set_up" }, 503);
    // The database counts the question before anything is paid, and knows one it has already answered.
    const start = await base("begin_ai_run", { p_user: user, p_guest: guest, p_address: guest ? await addressOf(req, service) : null, p_ask: asked.ask, p_mark: await fingerprint(JSON.stringify(asked)), p_task: asked.task });
    if (start?.state === "done") return json({ answer: start.answer, again: true, ...practice });
    if (typeof start?.state === "string" && LIMITS[start.state]) return limit(start.state);
    if (start?.state !== "go" || typeof start.run !== "string") throw Error("begin_ai_run said something else");
    started = start.run;
    run = new Run(chooseProviders(env, start.writers, WRITERS, mock), chooseProviders(env, start.lookers, LOOKERS, mock), began + ALL, log);
    // What guides have made, as this person may see it. Without an answer the plan is made without stories.
    const book: GuideBook = {
      hears: !!user,
      tour: (id) => base("guide_tour_for", { p_user: user, p_tour: id }),
      here: (places) => base("guide_here_for", { p_user: user, p_places: places }).then((l) => Array.isArray(l) ? l : [], () => (log("no stories"), [])),
    };
    const answer = await work(asked, run, book);
    await finish(null, answer);
    return json({ answer, ...practice });
  } catch (e) {
    const code = e instanceof ProviderError ? e.code : e instanceof BadAnswer ? "bad_answer" : e instanceof Nothing ? "nothing" : e instanceof NoTour ? "no_tour" : "error";
    if (code === "error") log(e instanceof Error ? /^\w+ \d+$/.test(e.message) ? e.message : e.name : "error");
    if (started) await finish(code).catch(() => log("the end was not written"));
    return sorry(code, id);
  }
});
