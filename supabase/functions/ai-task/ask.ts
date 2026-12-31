// What the app may ask for. It sends fields, never a question of its own: the questions to the models are written in tasks.ts.
// Everything is checked here again, whatever the page has checked. An unknown field is refused. docs/AI_TASKS.md

export const MAX_BODY = 49152;
type Fields = Record<string, unknown>;
export type Spot = { name: string; lat: number; lon: number; day: number; at: string; minutes: number; fixed: boolean };
export type Day = { n: number; date: string; start: string };
export type Base = { ask: string; language: string; today: string };
export type Route = Base & { task: "route"; where: string; near: { lat: number; lon: number } | null; date: string; days: number; start: string; end: string; likes: string; group: Group | null; interests: string[]; pace: string; food: string; access: string; budget: { amount: number; currency: string } | null; tour: string };
export type Group = { adults: number; children: number[] };
// needed: a part of a tour that has to stay, in its order. least: the minutes that what is told there takes.
export type Old = Spot & { done: boolean; base: boolean; meal: boolean; needed: boolean; least: number };
export type Change = Base & { task: "change"; city: string; request: string; now: string; days: Day[]; end: string; stops: Old[]; group: Group | null; food: string; access: string; pace: string; tickets: string };
export type Ideas = Base & { task: "ideas"; brief: string; ideas: string[] };
export type Fit = Base & { task: "fit"; city: string; now: string; days: Day[]; stops: Spot[]; wishes: string[]; tickets: string };
export type Trip = Base & { task: "trip"; title: string; groups: number; days: Day[]; stops: Spot[]; away: { group: string; day: number; from: string; to: string }[]; wishes: { title: string; yes: string[]; either: string[]; no: string[] }[] };
export type Hours = Base & { task: "hours"; city: string; date: string; places: { name: string; address: string; at: string; guide: boolean }[] };
export type GuidePlace = { name: string; address: string; date: string; at: string; minutes: number };
export type Guides = Base & { task: "guides"; city: string; kids: boolean; places: GuidePlace[]; before: unknown };
export type Way = { there: string; arriveBy: string; to: string; address: string; back: string; leaveAbout: string; backFrom: string };
export type Prices = Base & { task: "prices"; city: string; ride: boolean; people: string[]; places: { name: string; address: string; date: string; at: string }[]; have: string[]; way: { home: string; station: boolean; trips: Way[] } | null };
export type Asked = Route | Change | Ideas | Fit | Trip | Hours | Guides | Prices;
export type Read = { asked: Asked | { task: "pass" } } | { status: number; error: string; code: string };

class Wrong extends Error {}
const no = (text: string): never => {
  throw new Wrong(text);
};
// One line, without signs that cannot be seen.
export const tidy = (s: string) => s.replace(/[\p{C}\s]+/gu, " ").trim();
export const realDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v)) && new Date(v + "T00:00:00Z").toISOString().slice(0, 10) === v;
const isObject = (v: unknown): v is Fields => !!v && typeof v === "object" && !Array.isArray(v);
const LOST = "The question could not be read.";
// Reads the fields of one object; "end" refuses whatever is left.
function reader(v: unknown, about: string) {
  if (!isObject(v)) no(LOST);
  const o = v as Fields, seen = new Set<string>(), get = (k: string) => (seen.add(k), o[k]);
  return {
    get,
    text(k: string, max: number, least = 0): string {
      const x = get(k) ?? "";
      if (typeof x !== "string" || x.length > max) no(`${about}: up to ${max} letters.`);
      const clean = tidy(x as string);
      if (clean.length < least) no(`${about}: something is missing.`);
      return clean;
    },
    clock(k: string): string {
      const x = get(k) ?? "";
      if (x !== "" && !(typeof x === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(x))) no(`${about}: the time is not a time.`);
      return x as string;
    },
    date(k: string, need = false): string {
      const x = get(k) ?? "";
      if (x === "" ? need : !realDate(x)) no(`${about}: the date is not a date.`);
      return x as string;
    },
    whole(k: string, from: number, to: number, none?: number): number {
      const x = get(k) ?? none;
      if (!Number.isInteger(x) || (x as number) < from || (x as number) > to) no(`${about}: a number from ${from} to ${to}.`);
      return x as number;
    },
    yes(k: string): boolean {
      const x = get(k) ?? false;
      if (typeof x !== "boolean") no(LOST);
      return x as boolean;
    },
    point(): { lat: number; lon: number } {
      const lat = get("lat"), lon = get("lon");
      if (typeof lat !== "number" || typeof lon !== "number" || !(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180)) no(`${about}: not on the map.`);
      return { lat: lat as number, lon: lon as number };
    },
    list<T>(k: string, least: number, most: number, read: (x: unknown) => T): T[] {
      const x = get(k) ?? [];
      if (!Array.isArray(x) || x.length < least || x.length > most) no(`${about}: from ${least} to ${most} of them.`);
      return (x as unknown[]).map(read);
    },
    end() {
      if (Object.keys(o).some((k) => !seen.has(k))) no("The question has something the server does not know.");
    },
  };
}
const line = (max: number) => (x: unknown) => {
  if (typeof x !== "string" || x.length > max || !tidy(x)) no(`Up to ${max} letters each.`);
  return tidy(x as string);
};
// About a kilometre: enough to begin on the right side of the town, and nobody's address.
const near = (n: number) => Math.round(n * 100) / 100;
const letters = (groups: number) => (x: unknown) => {
  const known = Array.from({ length: groups }, (_, i) => i < 26 ? String.fromCharCode(65 + i) : "A" + String.fromCharCode(39 + i));
  if (!known.includes(x as string)) no(LOST);
  return x as string;
};
const spot = (x: unknown): Spot => {
  const r = reader(x, "A stop"), out = { name: r.text("name", 200, 1), ...r.point(), day: r.whole("day", 1, 60, 1), at: r.clock("at"), minutes: r.whole("minutes", 0, 1440, 0), fixed: r.yes("fixed") };
  r.end();
  return out;
};
const day = (x: unknown): Day => {
  const r = reader(x, "A day"), out = { n: r.whole("n", 1, 60), date: r.date("date"), start: r.clock("start") };
  r.end();
  return out;
};
const old = (x: unknown): Old => {
  const r = reader(x, "A stop"), out = { name: r.text("name", 200, 1), ...r.point(), day: r.whole("day", 1, 60, 1), at: r.clock("at"), minutes: r.whole("minutes", 0, 1440, 0), fixed: r.yes("fixed"), done: r.yes("done"), base: r.yes("base"), meal: r.yes("meal"), needed: r.yes("needed"), least: r.whole("least", 0, 600, 0) };
  r.end();
  return out;
};
const group = (x: unknown): Group | null => {
  if (x === undefined || x === null) return null;
  const r = reader(x, "Who is going"), out = { adults: r.whole("adults", 0, 40), children: r.list("children", 0, 20, (a) => Number.isInteger(a) && (a as number) >= 0 && (a as number) < 18 ? a as number : no("The age of a child is a number under 18.")) };
  r.end();
  if (out.adults + out.children.length < 1) no("Say who is going.");
  return out;
};
const pace = (x: unknown): string => x === undefined || x === "" ? "" : ["easy", "normal", "full"].includes(x as string) ? x as string : no("How much to see is not known.");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const PERSON = /^(adult|student|senior|child (\d|1[0-7]))$/;

export function checkAsked(b: unknown, now = Date.now()): Asked | { task: "pass" } | string {
  try {
    const r = reader(b, "The question"), task = r.get("task");
    if (task === "pass") return r.end(), { task };
    if (r.get("v") !== 1) no("This version of the app is too old or too new. Close it and open it again.");
    const ask = r.get("ask"), language = r.get("language"), today = r.date("today", true);
    if (typeof ask !== "string" || !UUID.test(ask)) no("The question has no number.");
    if (typeof language !== "string" || !/^[a-z]{2}$/.test(language)) no("The language is not known.");
    if (Math.abs(Date.parse(today + "T12:00:00Z") - now) > 2 * 864e5) no("The date of the phone is wrong.");
    const base = { ask: ask as string, language: language as string, today };
    const out = ((): Asked => {
      switch (task) {
        case "route": {
          const at = r.get("near") ?? null, point = at === null ? null : (() => {
            const p = reader(at, "Where you are"), x = p.point();
            p.end();
            return { lat: near(x.lat), lon: near(x.lon) };
          })();
          const o = { ...base, task: "route" as const, where: r.text("where", 120, point ? 0 : 2), near: point, date: r.date("date", true), days: r.whole("days", 1, 7), start: r.clock("start"), end: r.clock("end"), likes: r.text("likes", 500),
            group: group(r.get("group")), interests: r.list("interests", 0, 12, line(40)), pace: pace(r.get("pace")), food: r.text("food", 200), access: r.text("access", 200), tour: r.text("tour", 36),
            budget: (r.get("budget") ?? null) === null ? null : (() => {
              const m = reader(r.get("budget"), "The budget"), y = { amount: m.whole("amount", 1, 1e7), currency: m.text("currency", 3) };
              m.end();
              if (!/^[A-Z]{3}$/.test(y.currency)) no("The budget has no currency.");
              return y;
            })(),
          };
          if (o.tour && !UUID.test(o.tour)) no("This tour is not known.");
          if (!o.start || !o.end || o.end <= o.start) no("The day has to end after it starts.");
          return o;
        }
        case "change": {
          const o = {
            ...base, task: "change" as const, city: r.text("city", 120), request: r.text("request", 300, 2), now: r.clock("now"), days: r.list("days", 1, 14, day), end: r.clock("end"), stops: r.list("stops", 1, 60, old),
            group: group(r.get("group")), food: r.text("food", 200), access: r.text("access", 200), pace: pace(r.get("pace")), tickets: r.text("tickets", 2000),
          };
          if (o.stops.some((s) => !o.days.some((d) => d.n === s.day))) no("A stop: its day is not there.");
          return o;
        }
        case "ideas":
          return { ...base, task, brief: r.text("brief", 500, 2), ideas: r.list("ideas", 1, 20, line(200)) };
        case "fit": {
          const o = { ...base, task: "fit" as const, city: r.text("city", 120), now: r.clock("now"), days: r.list("days", 1, 31, day), stops: r.list("stops", 1, 60, spot), wishes: r.list("wishes", 1, 20, line(300)), tickets: r.text("tickets", 2000) };
          if (o.stops.some((s) => !o.days.some((d) => d.n === s.day))) no("A stop: its day is not there.");
          return o;
        }
        case "trip": {
          const groups = r.whole("groups", 1, 40), letter = letters(groups);
          const o = {
            ...base, task: "trip" as const, title: r.text("title", 120), groups, days: r.list("days", 1, 31, day), stops: r.list("stops", 0, 60, spot),
            away: r.list("away", 0, 60, (x) => {
              const a = reader(x, "Away"), y = { group: letter(a.get("group")), day: a.whole("day", 1, 60), from: a.clock("from"), to: a.clock("to") };
              a.end();
              return y;
            }),
            wishes: r.list("wishes", 1, 30, (x) => {
              const w = reader(x, "A wish"), y = { title: w.text("title", 300, 1), yes: w.list("yes", 0, 40, letter), either: w.list("either", 0, 40, letter), no: w.list("no", 0, 40, letter) };
              w.end();
              return y;
            }),
          };
          if (o.stops.some((s) => !o.days.some((d) => d.n === s.day))) no("A stop: its day is not there.");
          return o;
        }
        case "hours":
          return {
            ...base, task, city: r.text("city", 120), date: r.date("date", true), places: r.list("places", 1, 30, (x) => {
              const p = reader(x, "A place"), y = { name: p.text("name", 200, 1), address: p.text("address", 400), at: p.clock("at"), guide: p.yes("guide") };
              p.end();
              return y;
            }),
          };
        case "guides": {
          const o = {
            ...base, task: "guides" as const, city: r.text("city", 120), kids: r.yes("kids"), before: r.get("before") ?? null, places: r.list("places", 1, 10, (x) => {
              const p = reader(x, "A place"), y = { name: p.text("name", 200, 1), address: p.text("address", 400), date: p.date("date"), at: p.clock("at"), minutes: p.whole("minutes", 0, 1440, 0) };
              p.end();
              return y;
            }),
          };
          if (o.before !== null && (o.places.length !== 1 || !isObject(o.before) || JSON.stringify(o.before).length > 24000)) no("The guide could not be read.");
          return o;
        }
        case "prices": {
          const way = r.get("way") ?? null;
          return {
            ...base, task, city: r.text("city", 120), ride: r.yes("ride"),
            people: r.list("people", 1, 16, (x) => typeof x === "string" && PERSON.test(x) ? x : no("Say who needs tickets.")),
            places: r.list("places", 1, 20, (x) => {
              const p = reader(x, "A place"), y = { name: p.text("name", 200, 1), address: p.text("address", 400), date: p.date("date"), at: p.clock("at") };
              p.end();
              return y;
            }),
            have: r.list("have", 0, 12, line(120)),
            way: way === null ? null : (() => {
              const w = reader(way, "The way there"), y = {
                home: w.text("home", 160, 2), station: w.yes("station"), trips: w.list("trips", 1, 10, (x) => {
                  const t = reader(x, "The way there"), z = { there: t.date("there", true), arriveBy: t.clock("arriveBy"), to: t.text("to", 200, 1), address: t.text("address", 400), back: t.date("back", true), leaveAbout: t.clock("leaveAbout"), backFrom: t.text("backFrom", 200, 1) };
                  t.end();
                  return z;
                }),
              };
              w.end();
              return y;
            })(),
          };
        }
        default:
          return no("The server cannot do this.");
      }
    })();
    r.end();
    return out;
  } catch (e) {
    if (e instanceof Wrong) return e.message;
    throw e;
  }
}

export async function readAsk(req: Request): Promise<Read> {
  if (!/^application\/json\s*(;|$)/i.test(req.headers.get("Content-Type") || "")) return { status: 415, code: "not_json", error: "Send JSON." };
  const long = { status: 413, code: "too_long", error: "The question is too long." };
  if (Number(req.headers.get("Content-Length")) > MAX_BODY) return long;
  let body: unknown;
  try {
    const stream = req.body?.getReader(), decoder = new TextDecoder("utf-8", { fatal: true });
    let size = 0, text = "";
    while (stream) {
      const { done, value } = await stream.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY) {
        await stream.cancel().catch(() => {});
        return long;
      }
      text += decoder.decode(value, { stream: true });
    }
    body = JSON.parse(text + decoder.decode());
  } catch {
    return { status: 400, code: "bad_request", error: LOST };
  }
  const asked = checkAsked(body);
  return typeof asked === "string" ? { status: 400, code: "bad_request", error: asked } : { asked };
}
