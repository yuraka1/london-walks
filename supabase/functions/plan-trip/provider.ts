// Who writes the plan. The name, the model and the key are settings of the function, so the provider can be changed without a new version.
import type { Ask } from "./ask.ts";
import type { Place } from "./places.ts";

export type Message = { role: "system" | "user" | "assistant"; content: string };
export type Said = { text: string; tokensIn: number; tokensOut: number };
export interface Provider {
  name: string;
  model: string;
  say(messages: Message[]): Promise<Said>;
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

const MAX_TOKENS = 4000, WAIT = 30000;
// These speak the same language, the one of chat completions.
const SERVERS: Record<string, string> = {
  groq: "https://api.groq.com/openai/v1/chat/completions",
  openrouter: "https://openrouter.ai/api/v1/chat/completions",
};

function chat(name: string, model: string, key: string): Provider {
  return {
    name, model,
    async say(messages) {
      let response: Response, body;
      try {
        response = await fetch(SERVERS[name], {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": `Bearer ${key}` },
          body: JSON.stringify({ model, messages, max_tokens: MAX_TOKENS, temperature: 0.3, response_format: { type: "json_object" } }),
          signal: AbortSignal.timeout(WAIT),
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
      return { text, tokensIn: count(body.usage?.prompt_tokens), tokensOut: count(body.usage?.completion_tokens) };
    },
  };
}

// Plans without a model, always in the same way: for the tests and for trying the page.
const mock: Provider = {
  name: "mock", model: "none",
  say(messages) {
    const { ask, places } = JSON.parse(messages[1].content) as { ask: Ask; places: Place[] };
    const score = (p: Place) => ask.interests.filter((i) => p.about.includes(i.toLowerCase())).length;
    const sights = places.filter((p) => p.kind === "attraction").sort((a, b) => score(b) - score(a)), food = places.filter((p) => p.kind === "restaurant");
    const count = { easy: 2, normal: 3, full: 4 }[ask.pace], [h1, h2] = [ask.startTime, ask.endTime].map((t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3)));
    const days = Array.from({ length: ask.days }, (_, i) => {
      const stops: { id: string; minutes: number; note: string }[] = [];
      let left = h2 - h1 - 60;
      for (const p of [sights.shift(), food.shift(), ...sights.splice(0, count - 1)]) {
        if (!p || left < p.minutes + 45) continue;
        left -= p.minutes + 45;
        stops.push({ id: p.id, minutes: p.minutes, note: p.about });
      }
      return { title: `Day ${i + 1}`, stops };
    });
    return Promise.resolve({ text: JSON.stringify({ days, assumptions: ["Made without a model, to try the app."] }), tokensIn: 0, tokensOut: 0 });
  },
};

// Null when a setting is missing or the name is not known.
export function chooseProvider(env: (name: string) => string | undefined): Provider | null {
  const name = (env("AI_PROVIDER") || "").trim().toLowerCase(), key = env("AI_API_KEY"), model = env("AI_MODEL");
  if (name === "mock") return mock;
  return Object.hasOwn(SERVERS, name) && key && model ? chat(name, model, key) : null;
}
