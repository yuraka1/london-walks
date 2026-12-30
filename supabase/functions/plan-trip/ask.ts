// What a person may ask for. Version 1 of the form. Everything is checked here again, whatever the page has checked.

export const MAX_BODY = 24576; // a walk of a week with its stops
export const MAX_FORM = 8192;
export const MAX_DAYS = 7;
export const PACES = ["easy", "normal", "full"] as const;
const INCLUDES = ["tickets", "food", "transport"];

export type Ask = {
  schemaVersion: 1;
  ask: string; // a number the page makes up for each question, so a repeated request is not planned and paid twice
  destination: string;
  startDate: string; // YYYY-MM-DD at the destination, or empty
  days: number;
  startTime: string;
  endTime: string;
  group: { adults: number; children: number };
  interests: string[];
  budget: { amount: number; currency: string; includes: string[] } | null;
  pace: typeof PACES[number];
  food: string;
  access: string;
  wishes: string; // anything else, in their own words
  start: { lat: number; lon: number } | null;
  language: string;
};
type Fields = Record<string, unknown>;
// A stop of the walk as the phone has it. The planner believes it the name and the position, never a price or hours.
export type Now = { name: string; lat: number; lon: number; minutes: number; at: string; done: boolean };
export type Asked =
  | { task: "cities" | "pass" }
  | { task: "plan" | "example"; ask: Ask }
  | { task: "count"; ask: Ask; walk: Now[][]; starts: string[] }
  | { task: "change"; ask: Ask; walk: Now[][]; starts: string[]; request: string }
  | { task: "tickets"; destination: string; people: { type: string; count: number }[]; places: { name: string; lat: number; lon: number }[] };
export type Read = { asked: Asked } | { status: number; error: string; code: string };

export async function readText(req: Request, max: number): Promise<string | null> {
  if (Number(req.headers.get("Content-Length")) > max) return null;
  const reader = req.body?.getReader(), decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0, text = "";
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel().catch(() => {});
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
  return text + decoder.decode();
}

const isObject = (v: unknown): v is Fields => !!v && typeof v === "object" && !Array.isArray(v);
const whole = (v: unknown, from: number, to: number): v is number => Number.isInteger(v) && (v as number) >= from && (v as number) <= to;
const words = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= max;
const clock = (v: unknown): v is string => typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
export const realDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v)) && new Date(v + "T00:00:00Z").toISOString().slice(0, 10) === v;
const only = (o: Fields, names: string[]) => Object.keys(o).every((k) => names.includes(k));
// One line, without signs that cannot be seen.
const tidy = (s: string) => s.replace(/[\p{C}\s]+/gu, " ").trim();

export function checkAsk(b: unknown): Ask | string {
  if (!isObject(b)) return "The question could not be read.";
  if (b.schemaVersion !== 1) return "This version of the app is too old or too new for the planner.";
  if (!only(b, ["schemaVersion", "ask", "destination", "startDate", "days", "startTime", "endTime", "group", "interests", "budget", "pace", "food", "access", "wishes", "start", "language"])) return "The question has something the planner does not know.";
  if (typeof b.ask !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(b.ask)) return "The question has no number.";
  if (!words(b.destination, 100) || tidy(b.destination).length < 2) return "Say where you go.";
  if (!whole(b.days, 1, MAX_DAYS)) return `Choose one to ${MAX_DAYS} days.`;
  const { startDate = "", startTime = "10:00", endTime = "18:00", interests = [], budget = null, pace = "normal", food = "", access = "", wishes = "", start = null, language = "en" } = b;
  if (startDate !== "" && !realDate(startDate)) return "The date is not a date.";
  if (!clock(startTime) || !clock(endTime) || endTime <= startTime) return "The day has to end after it starts.";
  const g = b.group;
  if (!isObject(g) || !only(g, ["adults", "children"]) || !whole(g.adults, 1, 20) || !whole(g.children ?? 0, 0, 20)) return "Say how many adults and children go.";
  if (!Array.isArray(interests) || interests.length > 10 || !interests.every((i) => words(i, 40))) return "Choose up to ten interests.";
  let money: Ask["budget"] = null;
  if (budget !== null) {
    if (!isObject(budget) || !only(budget, ["amount", "currency", "includes"])) return "The budget could not be read.";
    const { amount, currency, includes = INCLUDES } = budget;
    if (typeof amount !== "number" || !(amount > 0 && amount <= 1e7) || typeof currency !== "string" || !/^[A-Z]{3}$/.test(currency)) return "The budget needs a sum and a currency.";
    if (!Array.isArray(includes) || !includes.length || !includes.every((i) => INCLUDES.includes(i))) return "Say what the budget is for.";
    money = { amount, currency, includes: [...new Set(includes as string[])] };
  }
  if (!PACES.includes(pace as Ask["pace"])) return "Choose how much to walk.";
  if (!words(food, 200) || !words(access, 200)) return "Write food and other needs in up to 200 letters.";
  if (!words(wishes, 300)) return "Write your wishes in up to 300 letters.";
  let from: Ask["start"] = null;
  if (start !== null) {
    if (!isObject(start) || !only(start, ["lat", "lon"]) || typeof start.lat !== "number" || typeof start.lon !== "number" || !(Math.abs(start.lat) <= 90) || !(Math.abs(start.lon) <= 180)) return "The start is not on the map.";
    // About a kilometre: enough to begin on the right side of the city, and nobody's address.
    from = { lat: Math.round(start.lat * 100) / 100, lon: Math.round(start.lon * 100) / 100 };
  }
  if (typeof language !== "string" || !/^[a-z]{2}$/.test(language)) return "The language is not known.";
  return {
    schemaVersion: 1, ask: b.ask, destination: tidy(b.destination), startDate, days: b.days, startTime, endTime, group: { adults: g.adults, children: (g.children ?? 0) as number },
    interests: (interests as string[]).map(tidy).filter(Boolean), budget: money, pace: pace as Ask["pace"], food: tidy(food), access: tidy(access), wishes: tidy(wishes), start: from, language,
  };
}

const PEOPLE = /^(adult|student|senior|child (\d|1[0-7]))$/;
const point = (o: Fields) => typeof o.lat === "number" && typeof o.lon === "number" && Math.abs(o.lat) <= 90 && Math.abs(o.lon) <= 180;

function checkWalk(walk: unknown, days: number): Now[][] | string {
  if (!Array.isArray(walk) || walk.length !== days) return "The days of the walk could not be read.";
  const out: Now[][] = [];
  for (const day of walk) {
    if (!Array.isArray(day) || day.length > 30) return "A day of the walk could not be read.";
    const stops: Now[] = [];
    for (const s of day) {
      if (!isObject(s) || !only(s, ["name", "lat", "lon", "minutes", "at", "done"]) || !words(s.name, 200) || !tidy(s.name) || !point(s)) return "A stop of the walk could not be read.";
      const { minutes = 0, at = "", done = false } = s;
      if (!whole(minutes, 0, 1440) || at !== "" && !clock(at) || typeof done !== "boolean") return "A stop of the walk could not be read.";
      stops.push({ name: tidy(s.name), lat: s.lat as number, lon: s.lon as number, minutes, at: at as string, done });
    }
    out.push(stops);
  }
  return out;
}

export function checkAsked(b: unknown): Asked | string {
  if (!isObject(b)) return "The question could not be read.";
  const { task = "plan", ...rest } = b;
  if (task === "cities" || task === "pass") return Object.keys(rest).length ? "The question has something the planner does not know." : { task };
  if (task === "plan" || task === "example") {
    if (JSON.stringify(rest).length > MAX_FORM) return "The question is too long.";
    const ask = checkAsk(rest);
    return typeof ask === "string" ? ask : { task, ask };
  }
  if (task === "count" || task === "change") {
    const { walk, starts, request, ...form } = rest, ask = checkAsk(form);
    if (typeof ask === "string") return ask;
    const begins = starts ?? Array(ask.days).fill(ask.startTime); // each day may begin at its own time
    if (!Array.isArray(begins) || begins.length !== ask.days || !begins.every((t) => clock(t) && t < ask.endTime)) return "The day has to end after it starts.";
    const days = checkWalk(walk, ask.days);
    if (typeof days === "string") return days;
    if (task === "count") return request === undefined ? { task, ask, walk: days, starts: begins } : "The question has something the planner does not know.";
    if (!words(request, 300) || tidy(request).length < 2) return "Say in up to 300 letters what to change.";
    return { task, ask, walk: days, starts: begins, request: tidy(request) };
  }
  if (task === "tickets") {
    if (!only(rest, ["destination", "people", "places"]) || !words(rest.destination, 100)) return "The question has something the planner does not know.";
    const { people, places } = rest;
    if (!Array.isArray(people) || !people.length || people.length > 12 || !people.every((p) => isObject(p) && only(p, ["type", "count"]) && words(p.type, 20) && PEOPLE.test(p.type) && whole(p.count, 1, 40))) return "Say how many people need tickets.";
    if (!Array.isArray(places) || !places.length || places.length > 60 || !places.every((p) => isObject(p) && only(p, ["name", "lat", "lon"]) && words(p.name, 200) && point(p))) return "The places could not be read.";
    return { task, destination: tidy(rest.destination), people: people.map(({ type, count }) => ({ type, count })), places: places.map(({ name, lat, lon }) => ({ name: tidy(name), lat, lon })) };
  }
  return "The planner cannot do this.";
}

export async function readAsk(req: Request): Promise<Read> {
  if (!/^application\/json\s*(;|$)/i.test(req.headers.get("Content-Type") || "")) return { status: 415, code: "not_json", error: "Send JSON." };
  let body: unknown;
  try {
    const text = await readText(req, MAX_BODY);
    if (text === null) return { status: 413, code: "too_long", error: "The question is too long." };
    body = JSON.parse(text);
  } catch {
    return { status: 400, code: "bad_request", error: "The question could not be read." };
  }
  const asked = checkAsked(body);
  return typeof asked === "string" ? { status: 400, code: "bad_request", error: asked } : { asked };
}
