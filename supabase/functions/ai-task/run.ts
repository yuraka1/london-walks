// One question of a person and all it costs: who is asked, how long, how often. Trouble with one provider goes straight to the next.
import { type Message, type Page, type Provider, ProviderError, type Seen, type Shape } from "../_shared/provider.ts";

export type Read<T> = { value?: T; wrong: string[] }; // what can be used of an answer, and what the model has to correct
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
const CALLS = 36, LOOK = 50000, SAY = 45000;

export class Run {
  tokensIn = 0;
  tokensOut = 0;
  cost: number | null = null;
  who = "none";
  model = "none";
  calls = 0;
  private writers: Provider[];
  private lookers: Provider[];
  private until: number;
  private log: (what: string) => void;
  constructor(writers: Provider[], lookers: Provider[], until: number, log: (what: string) => void) {
    this.writers = writers;
    this.lookers = lookers;
    this.until = until;
    this.log = log;
  }
  left() {
    return this.until - Date.now();
  }
  private count(p: Provider, s: { tokensIn: number; tokensOut: number; cost: number | null; model: string }) {
    this.tokensIn += s.tokensIn;
    this.tokensOut += s.tokensOut;
    if (s.cost !== null) this.cost = (this.cost ?? 0) + s.cost;
    this.who = p.name;
    this.model = s.model;
  }
  private wait(most: number) {
    if (this.calls++ >= CALLS) throw new ProviderError("cut");
    const left = this.left();
    if (left < 4000) throw new ProviderError("timeout");
    return Math.min(most, left - 1500);
  }
  // At most two questions at once to one provider: on their small levels they refuse more. A refusal that passes soon is waited for.
  private open = new Map<string, number>();
  private async ask<T>(p: Provider, most: number, go: (wait: number) => Promise<T>, last: boolean): Promise<T> {
    for (let tries = 0;; tries++) {
      while ((this.open.get(p.name) ?? 0) >= 2) await sleep(150);
      const wait = this.wait(most);
      this.open.set(p.name, (this.open.get(p.name) ?? 0) + 1);
      try {
        return await go(wait);
      } catch (e) {
        const pause = e instanceof ProviderError && e.code === "busy" ? e.status === 402 ? 4 + 2 * tries : last && e.again <= 15 ? Math.max(2, e.again + 1) : 0 : 0;
        if (!pause || tries >= (last ? 3 : 1) || this.left() < pause * 1000 + 20000) throw e;
        this.log(`${p.name} busy ${(e as ProviderError).status}, once more`);
        await sleep(pause * 1000);
      } finally {
        this.open.set(p.name, this.open.get(p.name)! - 1);
      }
    }
  }
  // Searches the web. Null when nobody could: what was not looked up stays unknown and is never made up.
  async look(question: Message[]): Promise<Seen | null> {
    for (const p of this.lookers) {
      if (!p.look) continue;
      try {
        const seen = await this.ask(p, LOOK, (wait) => p.look!(question, wait), p === this.lookers.at(-1));
        this.count(p, seen);
        if (seen.pages.length) return seen;
        this.log(`${p.name} opened no page${seen.came ? ` (${seen.came})` : ""}`);
      } catch (e) {
        if (!(e instanceof ProviderError)) throw e;
        this.log(`${p.name} look ${e.code} ${e.status}`);
      }
    }
    return null;
  }
  // Writes in the form that is asked for. One chance to correct it for each provider; what is good in the end is taken without the rest.
  // usual: how long such an answer is as a rule. Providers count the longest possible answer against their limits, so a small question asks for little room.
  async write<T>(question: Message[], shape: Shape, read: (data: unknown) => Read<T> | Promise<Read<T>>, max = 6000, usual = max): Promise<T> {
    let room = Math.min(max, usual);
    let trouble: ProviderError | null = null, best: Read<T> | null = null;
    for (const p of this.writers) {
      let messages = question;
      for (let tries = 0; tries < 2; tries++) {
        let said;
        try {
          said = await this.ask(p, SAY, (wait) => p.say(messages, shape, wait, room), p === this.writers.at(-1));
        } catch (e) {
          if (!(e instanceof ProviderError)) throw e;
          this.log(`${p.name} ${e.code} ${e.status}`);
          trouble = e;
          if (e.status === 400 && !tries) continue; // now and then a model leaves the form, and the next time it keeps to it
          if (e.code === "cut" && !tries && room < max) { // more to say than usual
            room = max;
            continue;
          }
          break;
        }
        this.count(p, said);
        let data: unknown = null;
        try {
          data = JSON.parse(said.text);
        } catch { /* said below */ }
        const got: Read<T> = data && typeof data === "object" ? await read(data) : { wrong: ["The answer was not one JSON object."] };
        if (got.value !== undefined && !got.wrong.length) return got.value;
        this.log(`${p.name} bad answer: ${got.wrong.length}`);
        if (got.value !== undefined && (!best || got.wrong.length <= best.wrong.length)) best = got;
        if (this.left() < 12000) break;
        messages = [...question, { role: "assistant", content: said.text.slice(0, 16000) }, { role: "user", content: "This answer cannot be used:\n- " + got.wrong.slice(0, 12).join("\n- ") + "\nSend the whole corrected JSON object, and nothing else." }];
      }
      if (best) return best.value as T;
    }
    if (trouble) throw trouble;
    throw new BadAnswer();
  }
}
export class BadAnswer extends Error {}

// ---- What pages say, against what the model says they say ----
// The pages for the model that writes: their number, and as much of their text as there is room for.
export const pageList = (pages: Page[], room = 0) => pages.map((p, i) => ({ page: i + 1, url: p.url, title: p.title || undefined, text: room ? p.text.slice(0, Math.floor(room / pages.length)) : undefined }));
// Only letters and digits count when a quote is looked for: the pages come with marks of links and lists in between.
const plain = (t: string) => t.normalize("NFKD").replace(/\p{M}/gu, "").replace(/【[^】]*】/g, "").replace(/\]\([^)]*\)/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const words = new WeakMap<Page, string>();
const wordsOf = (p: Page) => words.get(p) ?? (words.set(p, " " + plain(p.text) + " "), words.get(p)!);
// The address of a page, but only when the words are really on one: on the page that was named, or on another one that was opened.
export function quoted(pages: Page[], n: unknown, quote: unknown): string {
  const q = plain(typeof quote === "string" ? quote.replace(/^["“«]|["”»]$/g, "") : "");
  if (q.length < 8 || !q.includes(" ") && q.length < 12) return "";
  const named = pages[(n as number) - 1], on = [named, ...pages].find((p) => p && wordsOf(p).includes(" " + q + " "));
  return on?.url ?? "";
}
// The number of a page becomes its address. A number that is not in the list is no source.
export const source = (pages: Page[], n: unknown) => Number.isInteger(n) ? pages[(n as number) - 1]?.url ?? "" : "";
const numbers = new WeakMap<Page[], Set<string>>();
// Every number that stands on the pages: "1 250,50", "1,250.50" and "12.50" are written down as 1250.5 and 12.5.
export function numbersOn(pages: Page[]): Set<string> {
  let all = numbers.get(pages);
  if (all) return all;
  numbers.set(pages, all = new Set());
  for (const p of pages) {
    for (const [n] of p.text.matchAll(/\d+(?:[ \u00a0\u202f.,'’]\d{3})+(?:[.,]\d{1,2})?(?!\d)|\d+(?:[.,:]\d{1,2})?(?!\d)/g)) {
      const cents = /[.,](\d{1,2})$/.exec(n), whole = (cents ? n.slice(0, -cents[0].length) : n).replace(/\D/g, "");
      all.add(String(Number(whole + (cents ? "." + cents[1] : ""))));
      if (/^\d+:/.test(n)) all.add(String(Number(n.split(":")[0])));
      for (const part of n.split(/[ \u00a0\u202f'’]/)) if (/^\d+$/.test(part)) all.add(String(Number(part))); // "15 180" may be two prices
    }
  }
  return all;
}
const FREE = /\b(free|gratis|gratuit[eos]?|gratuito|kostenlos|frei|zdarma|bezpłatn\w*|ingyenes\w*|ilmai\w*|gratuït\w*|entrada libre|libre)\b|бесплатн|безкоштовн|безплатн|δωρεάν|無料|免费|免費|무료/i;
export const isFree = (pages: Page[]) => pages.some((p) => FREE.test(p.text));
// A price stays only when it stands on a page. Nothing at all is a price only where somebody lets people in for nothing.
export const onPages = (pages: Page[], v: unknown): number | null => typeof v !== "number" || !(v >= 0) || v > 1e7 ? null : v === 0 ? isFree(pages) ? 0 : null : numbersOn(pages).has(String(Math.round(v * 100) / 100)) ? Math.round(v * 100) / 100 : null;
// An hour may be written as 17:00, 17.00, 17h or 5 pm.
export function hourOnPages(pages: Page[], time: string): boolean {
  const h = Number(time.slice(0, 2)), m = time.slice(3), all = numbersOn(pages), forms = [h, h > 12 ? h - 12 : h || 12, h === 0 ? 24 : h];
  return forms.some((x) => all.has(String(Number(`${x}.${m}`))) || (m === "00" ? all.has(String(x)) : pages.some((p) => new RegExp(`\\b0?${x}[:.h ]?${m}\\b`).test(p.text))));
}
