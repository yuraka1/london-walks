// Who writes the plan. Groq is asked first, OpenRouter stands in. The keys are secrets of the function; which models are asked, in which
// order and what they cost stands in the database (planner_settings, "chain"), so it can be changed without a new version. docs/TRIAL.md
import type { Ask } from "./ask.ts";
import type { Place } from "./places.ts";

export type Message = { role: "system" | "user" | "assistant"; content: string };
export type Said = { text: string; tokensIn: number; tokensOut: number; cost: number | null; model: string };
export type Shape = { name: string; schema: Record<string, unknown> };
export interface Provider {
  name: string;
  model: string;
  say(messages: Message[], shape: Shape, wait: number): Promise<Said>;
}
// The reasons a person can be told about. What the provider itself said is never passed on.
export class ProviderError extends Error {
  code: "timeout" | "busy" | "refused" | "down" | "cut";
  status: number;
  constructor(code: ProviderError["code"], status = 0) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

const MAX_TOKENS = 4000;
type Env = (name: string) => string | undefined;
type Link = { provider: string; models: string[]; in: number; out: number }; // dollars for a million tokens
// Both speak the language of chat completions. What is different: how several models are named, and what may happen with the question.
const SERVERS: Record<string, { url: string; key: string; more(models: string[]): Record<string, unknown> }> = {
  groq: { url: "https://api.groq.com/openai/v1/chat/completions", key: "GROQ_API_KEY", more: ([model]) => ({ model, ...(model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" } : {}) }) },
  // It goes to the next model by itself when one is down. Only servers that keep to the form and do not keep the question.
  openrouter: { url: "https://openrouter.ai/api/v1/chat/completions", key: "OPENROUTER_API_KEY", more: (models) => ({ models, provider: { require_parameters: true, data_collection: "deny" } }) },
};
export const CHAIN: Link[] = [
  { provider: "groq", models: ["openai/gpt-oss-120b"], in: 0.33, out: 0.71 },
  { provider: "openrouter", models: ["openai/gpt-oss-120b", "google/gemma-4-31b-it"], in: 0.1, out: 0.5 },
];

function chat(link: Link, key: string): Provider {
  const server = SERVERS[link.provider];
  return {
    name: link.provider, model: link.models[0],
    async say(messages, shape, wait) {
      let response: Response, body;
      try {
        response = await fetch(server.url, {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": `Bearer ${key}` },
          body: JSON.stringify({ ...server.more(link.models), messages, max_tokens: MAX_TOKENS, temperature: 0.3, response_format: { type: "json_schema", json_schema: { ...shape, strict: true } } }),
          signal: AbortSignal.timeout(wait),
        });
        body = await response.json().catch((e) => {
          if (e?.name === "TimeoutError") throw e;
          return null;
        });
      } catch (e) {
        throw new ProviderError(e instanceof Error && e.name === "TimeoutError" ? "timeout" : "down");
      }
      if (!response.ok) throw new ProviderError(response.status === 429 ? "busy" : response.status >= 500 ? "down" : "refused", response.status);
      const choice = body?.choices?.[0], text = choice?.message?.content;
      if (choice?.finish_reason === "length") throw new ProviderError("cut");
      if (typeof text !== "string") throw new ProviderError("down");
      const count = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 ? n as number : 0;
      const tokensIn = count(body.usage?.prompt_tokens), tokensOut = count(body.usage?.completion_tokens), said = body.usage?.cost;
      return { text, tokensIn, tokensOut, cost: typeof said === "number" && said >= 0 ? said : (tokensIn * link.in + tokensOut * link.out) / 1e6, model: typeof body.model === "string" ? body.model.slice(0, 120) : link.models[0] };
    },
  };
}

// Plans without a model, always in the same way: for the tests.
export const mock: Provider = {
  name: "mock", model: "none",
  say(messages) {
    const { ask, places, walk } = JSON.parse(messages[1].content) as { ask: Ask; places: Place[]; walk?: { id: string }[][] };
    const score = (p: Place) => ask.interests.filter((i) => p.about.includes(i.toLowerCase())).length;
    const sights = places.filter((p) => p.kind === "attraction").sort((a, b) => score(b) - score(a)), food = places.filter((p) => p.kind === "restaurant");
    const count = { easy: 2, normal: 3, full: 4 }[ask.pace], [h1, h2] = [ask.startTime, ask.endTime].map((t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3)));
    const days = Array.from({ length: ask.days }, (_, i) => {
      const stops: { id: string; minutes: number; note: string }[] = [];
      let left = h2 - h1 - 60;
      // A change of the stand-in takes the last stop of every day away.
      for (const p of walk ? walk[i].slice(0, -1).map((w) => places.find((x) => x.id === w.id)) : [sights.shift(), food.shift(), ...sights.splice(0, count - 1)]) {
        if (!p || left < p.minutes + 45) continue;
        left -= p.minutes + 45;
        stops.push({ id: p.id, minutes: p.minutes, note: p.about });
      }
      return { title: `Day ${i + 1}`, start: "", stops };
    });
    return Promise.resolve({ text: JSON.stringify({ days, assumptions: ["Made without a model, to try the app."], reply: "One stop less every day.", done: true, endTime: "" }), tokensIn: 0, tokensOut: 0, cost: 0, model: "none" });
  },
};

const price = (n: unknown): n is number => typeof n === "number" && n >= 0 && n < 1000;
const good = (l: unknown): l is Link => {
  const x = l as Link;
  return !!x && Object.hasOwn(SERVERS, x.provider) && Array.isArray(x.models) && x.models.length > 0 && x.models.length <= 3 && x.models.every((m) => typeof m === "string" && /^[\w.:/-]{1,120}$/.test(m)) && price(x.in) && price(x.out);
};
// Everybody who can be asked, in order. A provider without a key is left out; settings that make no sense give the usual order.
export function chooseProviders(env: Env, chain: unknown = null): Provider[] {
  if ((env("AI_PROVIDER") || "").trim().toLowerCase() === "mock") return [mock];
  const links = Array.isArray(chain) && chain.length && chain.length <= 4 && chain.every(good) ? chain as Link[] : CHAIN;
  return links.flatMap((l) => env(SERVERS[l.provider].key) ? [chat(l, env(SERVERS[l.provider].key)!)] : []);
}
