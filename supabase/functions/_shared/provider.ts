// The one door to the models, for every function that asks one. Which provider is behind it is not known to the code that asks.
// The keys are secrets of the function. Which models are asked, in which order and what they cost can stand in the database
// (planner_settings: "chain" for the plans of the trial, "writers" and "lookers" for ai-task), so it changes without a new version. docs/AI_TASKS.md

export type Message = { role: "system" | "user" | "assistant"; content: string };
export type Said = { text: string; tokensIn: number; tokensOut: number; cost: number | null; model: string };
export type Page = { url: string; title: string; text: string };
export type Seen = Said & { pages: Page[]; came?: string };
export type Shape = { name: string; schema: Record<string, unknown> };
export interface Provider {
  name: string;
  model: string;
  say(messages: Message[], shape: Shape, wait: number, max?: number): Promise<Said>;
  look?(messages: Message[], wait: number): Promise<Seen>; // with the web: what was found, and the pages it really opened
}
// The reasons a person can be told about. What the provider itself said is never passed on.
export class ProviderError extends Error {
  code: "timeout" | "busy" | "refused" | "down" | "cut";
  status: number;
  again: number; // seconds until it may work, 0 when nobody said
  constructor(code: ProviderError["code"], status = 0, again = 0) {
    super(code);
    this.code = code;
    this.status = status;
    this.again = again;
  }
}

const MAX_TOKENS = 4000, LOOK_TOKENS = 3500;
export type Env = (name: string) => string | undefined;
export type Link = { provider: string; models: string[]; in: number; out: number }; // dollars for a million tokens
// Both speak the language of chat completions. What is different: how several models are named, and what may happen with the question.
const SERVERS: Record<string, { url: string; key: string; more(models: string[]): Record<string, unknown>; web: Record<string, unknown> }> = {
  groq: { url: "https://api.groq.com/openai/v1/chat/completions", key: "GROQ_API_KEY", more: ([model]) => ({ model, ...(model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" } : {}) }), web: { tools: [{ type: "browser_search" }], tool_choice: "required" } },
  // It goes to the next model by itself when one is down. Only servers that keep to the form and do not keep the question.
  openrouter: { url: "https://openrouter.ai/api/v1/chat/completions", key: "OPENROUTER_API_KEY", more: (models) => ({ models, reasoning: { effort: "low" }, provider: { require_parameters: true, data_collection: "deny", sort: "throughput" } }), web: { plugins: [{ id: "web", max_results: 6 }] } },
};
export const CHAIN: Link[] = [
  { provider: "groq", models: ["openai/gpt-oss-120b"], in: 0.33, out: 0.71 },
  { provider: "openrouter", models: ["openai/gpt-oss-120b", "google/gemma-4-31b-it"], in: 0.1, out: 0.5 },
];

type Tool = { type?: string; output?: unknown; browser_results?: unknown; search_results?: { results?: unknown } | null };
const toolsOf = (message: unknown): Tool[] => {
  const l = (message as { executed_tools?: unknown } | null)?.executed_tools;
  return Array.isArray(l) ? l.filter((t) => t && typeof t === "object") : [];
};
// What came when no page was found in it, for the log: kinds and lengths, never a word of the answer.
const cameWith = (message: unknown) => toolsOf(message).slice(0, 12).map((t) => `${/^[\w.]{1,24}$/.test(t.type ?? "") ? t.type : "tool"} ${typeof t.output === "string" ? t.output.length : "none"}`).join(", ") || "no tools";
// The pages a provider says it has opened: Groq hands over what its browser did or what its search read, OpenRouter the places it quotes.
// Lines of the browser begin with their number, "L12: ". A page of a search engine is not a source.
export function pagesOf(message: unknown): Page[] {
  const m = message as { annotations?: { url_citation?: { url?: unknown; title?: unknown; content?: unknown } }[] } | null, pages = new Map<string, Page>();
  const add = (url: unknown, title: unknown, text: unknown) => {
    if (typeof url !== "string" || !/^https:\/\/[^\s"<>]{4,390}$/.test(url) || /^https:\/\/(www\.)?(exa\.ai|google\.[a-z.]+|bing\.com|duckduckgo\.com)\//.test(url)) return;
    const words = typeof text === "string" ? text.slice(0, 60000) : "", before = pages.get(url);
    if (before) before.text = (before.text + "\n" + words).slice(0, 120000);
    else if (pages.size < 40) pages.set(url, { url, title: typeof title === "string" ? title.slice(0, 160) : "", text: words });
  };
  for (const t of toolsOf(message)) {
    for (const l of [t.browser_results, t.search_results?.results]) for (const p of Array.isArray(l) ? l : []) add(p?.url, p?.title, p?.content);
    const lines = String(t?.output ?? "").split("\n").map((l) => l.replace(/^L\d+: ?/, "")), at = lines.findIndex((l) => /^URL: https:/.test(l));
    if (at >= 0) add(lines[at].slice(5).trim(), lines[at + 1], lines.slice(at + 1).join("\n"));
  }
  for (const a of Array.isArray(m?.annotations) ? m!.annotations! : []) add(a?.url_citation?.url, a?.url_citation?.title, a?.url_citation?.content);
  return [...pages.values()];
}

function chat(link: Link, key: string): Provider {
  const server = SERVERS[link.provider];
  const send = async (body: Record<string, unknown>, wait: number) => {
    let response: Response, answer;
    try {
      response = await fetch(server.url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${key}` },
        body: JSON.stringify({ ...server.more(link.models), temperature: 0.3, ...body }),
        signal: AbortSignal.timeout(wait),
      });
      answer = await response.json().catch((e) => {
        if (e?.name === "TimeoutError") throw e;
        return null;
      });
    } catch (e) {
      throw new ProviderError(e instanceof Error && e.name === "TimeoutError" ? "timeout" : "down");
    }
    if (!response.ok) {
      // 402 from OpenRouter: too many questions at once for the credit that is left.
      throw new ProviderError(response.status === 429 || response.status === 402 ? "busy" : response.status >= 500 ? "down" : "refused", response.status, Number(response.headers.get("retry-after")) || 0);
    }
    const choice = answer?.choices?.[0], text = choice?.message?.content;
    if (choice?.finish_reason === "length") throw new ProviderError("cut");
    if (typeof text !== "string") throw new ProviderError("down");
    const count = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 ? n as number : 0;
    const tokensIn = count(answer.usage?.prompt_tokens), tokensOut = count(answer.usage?.completion_tokens), said = answer.usage?.cost;
    return { text, tokensIn, tokensOut, limit: Number(response.headers.get("x-ratelimit-limit-tokens")) || 0, cost: typeof said === "number" && said >= 0 ? said : (tokensIn * link.in + tokensOut * link.out) / 1e6, model: typeof answer.model === "string" ? answer.model.slice(0, 120) : link.models[0], message: choice.message };
  };
  return {
    name: link.provider, model: link.models[0],
    async say(messages, shape, wait, max = MAX_TOKENS) {
      const { message: _message, limit: _limit, ...said } = await send({ messages, max_tokens: max, response_format: { type: "json_schema", json_schema: { ...shape, strict: true } } }, wait);
      return said;
    },
    async look(messages, wait) {
      const { message, limit, ...said } = await send({ messages, max_tokens: LOOK_TOKENS, ...server.web }, wait);
      return { ...said, pages: pagesOf(message), came: cameWith(message) + (limit ? `; limit ${limit}` : "") };
    },
  };
}

const price = (n: unknown): n is number => typeof n === "number" && n >= 0 && n < 1000;
const good = (l: unknown): l is Link => {
  const x = l as Link;
  return !!x && Object.hasOwn(SERVERS, x.provider) && Array.isArray(x.models) && x.models.length > 0 && x.models.length <= 3 && x.models.every((m) => typeof m === "string" && /^[\w.:/-]{1,120}$/.test(m)) && price(x.in) && price(x.out);
};
// Everybody who can be asked, in order. A provider without a key is left out; settings that make no sense give the usual order.
// The stand-in answers unless the secret AI_PROVIDER of the function says "live". A key alone switches nothing on, so a new project, a test or a
// forgotten setting never costs anything. Asking a real model for a test needs the word of the owner every time. docs/AI_TESTING.md
export const isLive = (env: Env) => (env("AI_PROVIDER") || "").trim().toLowerCase() === "live";
export function chooseProviders(env: Env, chain: unknown = null, usual: Link[] = CHAIN, mock?: Provider): Provider[] {
  if (!isLive(env)) return mock ? [mock] : [];
  const links = Array.isArray(chain) && chain.length && chain.length <= 4 && chain.every(good) ? chain as Link[] : usual;
  return links.flatMap((l) => env(SERVERS[l.provider].key) ? [chat(l, env(SERVERS[l.provider].key)!)] : []);
}
