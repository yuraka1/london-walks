// How long a walk with the stories of a guide takes, and what of a tour fits into the time people have. No model is asked and nothing is
// guessed here: the same tour and the same hours always give the same plan. docs/GUIDE_CONTENT.md
import { type Point, way } from "./way.ts";

export type Piece = { id: string; title: string; kind: "story" | "audio"; seconds: number; heard: "here" | "apart" | "way"; needed: boolean; locked: boolean; by?: string };
export type Hours = Record<string, [string, string] | null> | null; // 0 is Sunday, null is closed, a missing day is not known
export type TourStop = Point & { place: string; name: string; address: string; kind: string; indoors: boolean; about: string; hours: Hours; visit: number; needed: boolean; pieces: Piece[] };
export type Left = { name: string; what: "place" | "content"; why: string };
export type Timed = { stop: TourStop; at: number; walk: number; wait: number; stay: Stay };
// The three numbers are kept apart: being there, listening or reading, and what both take together.
export type Stay = { visit: number; content: number; total: number };

const up = (seconds: number) => Math.ceil(seconds / 60);
// What is heard while looking runs beside the visit, so the longer of the two counts. What is heard on the way costs only what the way is
// too short for. What needs them to stand still comes on top. Nothing is ever counted twice, and one content that stands in two parts counts once.
export function stayOf(visit: number, pieces: { seconds: number; heard: Piece["heard"] }[], walk = 0): Stay {
  const sum = (h: Piece["heard"]) => pieces.reduce((n, p) => p.heard === h ? n + p.seconds : n, 0), here = up(sum("here")), apart = up(sum("apart")), onWay = up(sum("way"));
  return { visit, content: up(pieces.reduce((n, p) => n + p.seconds, 0)), total: Math.max(visit, here) + apart + Math.max(0, onWay - walk) };
}

const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3)), clock = (m: number) => String(Math.floor(m / 60) % 24).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
export const five = (m: number) => Math.ceil(m / 5) * 5;
const WAIT = 45; // so long people wait at a door that opens soon
type Row = { stop: TourStop; pieces: Piece[] };
type Trouble = { row: Row; kind: "closed" | "late" | "early"; at: string };
// The times of one day in the order of the tour. Nothing is moved: a door that is shut is reported.
export function timeline(rows: Row[], from: string, weekday: number | null, before: Point | null = null, seen = new Set<string>()): { rows: Timed[]; end: number; trouble: Trouble[] } {
  let now = mins(from), last = before;
  const out: Timed[] = [], trouble: Trouble[] = [], heard = new Set(seen);
  for (const row of rows) {
    const walk = last ? way(last, row.stop) : 0, fresh = row.pieces.filter((p) => !heard.has(p.id) && heard.add(p.id)), stay = stayOf(row.stop.visit, fresh, walk), today = weekday === null || !row.stop.hours ? undefined : row.stop.hours[String(weekday)];
    let at = five(now + walk), wait = 0;
    if (today === null) trouble.push({ row, kind: "closed", at: "" });
    else if (today) {
      const [open, close] = [mins(today[0]), mins(today[1]) || 1440];
      if (at < open) {
        if (open - at <= WAIT) wait = open - at, at = open;
        else trouble.push({ row, kind: "early", at: today[0] });
      }
      if (at + stay.total > close) trouble.push({ row, kind: "late", at: today[1] });
    }
    out.push({ stop: { ...row.stop, pieces: fresh }, at, walk, wait, stay });
    now = at + stay.total;
    last = row.stop;
  }
  return { rows: out, end: now, trouble };
}

// The parts of a tour as they come from the database become stops: neighbours at the same place are one. What nobody may see is told apart.
type Part = { n: number; needed: boolean; visit: number; place: (Point & { id: string; name: string; address: string; kind: string; indoors: boolean; about: string; hours: Hours }) | null; content: (Omit<Piece, "needed">) | null };
// Sound is handed out only to people with an account, so nobody else gets time planned for it.
export function stopsOf(parts: Part[], hears = true): { stops: TourStop[]; left: Left[] } {
  const stops: TourStop[] = [], left: Left[] = [];
  for (const p of [...parts].sort((a, b) => a.n - b.n)) {
    if (!p.place) {
      left.push({ name: "", what: "place", why: "not open for you" });
      continue;
    }
    let s = stops.at(-1);
    if (s?.place !== p.place.id) stops.push(s = { place: p.place.id, name: p.place.name, address: p.place.address, kind: p.place.kind, indoors: p.place.indoors, about: p.place.about, hours: p.place.hours, lat: p.place.lat, lon: p.place.lon, visit: p.visit, needed: false, pieces: [] });
    // A closed text does not close the place: only the text is missing.
    if (p.content?.locked) left.push({ name: p.content.title, what: "content", why: "not open for you" });
    else if (p.content?.kind === "audio" && !hears) left.push({ name: p.content.title, what: "content", why: "sign in to hear it" });
    else if (p.content) s.pieces.push({ ...p.content, needed: p.needed });
    if (p.needed) s.needed = true;
    s.visit = Math.max(s.visit, p.visit);
  }
  return { stops, left };
}

export type Fitted = { days: { rows: Timed[]; end: number }[]; left: Left[]; warnings: string[] };
// 1. The needed parts, in their order, one day after the other. They are never left out, not moved, and not cut: when they do not fit, it is said.
// 2. What can be left out is taken in again piece by piece, what costs least first, as long as everything still fits and no door closes.
export function fitTour(stops: TourStop[], days: { start: string; end: string; weekday: number | null }[], spare = 0): Fitted {
  const warnings: string[] = [], left: Left[] = [], must = stops.filter((s) => s.needed), order = (r: Row) => stops.indexOf(r.stop), plan: Row[][] = days.map(() => []), end = (i: number) => mins(days[i].end) - spare;
  const run = (i: number, rows: Row[]) => timeline(rows, days[i].start, days[i].weekday, null, new Set(plan.slice(0, i).flat().flatMap((r) => r.pieces.map((p) => p.id))));
  let day = 0;
  for (const stop of must) {
    const row = { stop, pieces: stop.pieces.filter((p) => p.needed) }, fits = (i: number) => run(i, [...plan[i], row]).end <= end(i) && !run(i, [...plan[i], row]).trouble.some((t) => t.row === row);
    // The next day only when that helps; the order stays, so nothing goes back to an earlier day.
    if (!fits(day) && plan[day].length) for (let i = day + 1; i < days.length; i++) if (fits(i)) {
      day = i;
      break;
    }
    plan[day].push(row);
  }
  days.forEach((d, i) => {
    const t = run(i, plan[i]);
    if (t.end > mins(d.end)) warnings.push(`What has to be in the tour takes until ${clock(t.end)}, longer than your time until ${d.end}.`);
    for (const x of t.trouble) warnings.push(x.kind === "closed" ? `${x.row.stop.name} is closed on this day.` : x.kind === "early" ? `${x.row.stop.name} opens at ${x.at}, later than you get there.` : `${x.row.stop.name} closes at ${x.at}, before you are done there.`);
  });
  type Extra = { stop: TourStop; piece: Piece | null };
  const extras: Extra[] = stops.flatMap((s) => [...(s.needed ? [] : [{ stop: s, piece: null }]), ...s.pieces.filter((p) => !p.needed).map((piece) => ({ stop: s, piece }))]);
  // A place that can be left out goes into the day of the part before it, or of the one after.
  const homes = (s: TourStop) => {
    const at = plan.findIndex((rows) => rows.some((r) => r.stop === s));
    if (at >= 0) return [at];
    const before = plan.findLastIndex((rows) => rows.some((r) => order(r) < stops.indexOf(s))), after = plan.findIndex((rows) => rows.some((r) => order(r) > stops.indexOf(s)));
    const from = before < 0 ? 0 : before, to = after < 0 ? days.length - 1 : after;
    return Array.from({ length: Math.max(1, to - from + 1) }, (_, i) => from + i);
  };
  const reason = new Map<Extra, string>();
  let open = extras;
  const attempt = (x: Extra, i: number) => {
    const has = plan[i].some((r) => r.stop === x.stop);
    if (x.piece && !has) return null; // the place first, then what is told there
    const rows = has ? plan[i].map((r) => r.stop === x.stop ? { ...r, pieces: x.stop.pieces.filter((p) => r.pieces.includes(p) || p === x.piece) } : r) : [...plan[i], { stop: x.stop, pieces: [] as Piece[] }].sort((a, b) => order(a) - order(b));
    const was = run(i, plan[i]), now = run(i, rows), comes = (l: Timed[], s: TourStop) => l.find((r) => r.stop.place === s.place && r.stop.name === s.name)?.at ?? 0, bad = now.trouble.find((t) => !was.trouble.some((w) => w.row.stop === t.row.stop && w.kind === t.kind) || t.kind === "late" && comes(now.rows, t.row.stop) > comes(was.rows, t.row.stop)), over = now.end - Math.max(end(i), was.end > end(i) ? was.end : 0);
    return { i, rows, cost: now.end - was.end, bad, over };
  };
  while (open.length) {
    const tried = open.map((x) => ({ x, ways: homes(x.stop).map((i) => attempt(x, i)).filter((a) => a !== null) }));
    const good = tried.flatMap(({ x, ways }) => ways.filter((a) => !a.bad && a.over <= 0).map((a) => ({ x, a }))).sort((p, q) => p.a.cost - q.a.cost || extras.indexOf(p.x) - extras.indexOf(q.x))[0];
    for (const { x, ways } of tried) {
      const w = ways.sort((a, b) => a.over - b.over)[0];
      reason.set(x, !w ? "its place is left out" : w.bad ? w.bad.kind === "closed" ? `${w.bad.row.stop.name} is closed on this day` : w.bad.kind === "early" ? `${w.bad.row.stop.name} opens only at ${w.bad.at}` : `${w.bad.row.stop.name} closes at ${w.bad.at}` : `it needs ${w.over} min more than you have`);
    }
    if (!good) break;
    plan[good.a.i] = good.a.rows;
    open = open.filter((x) => x !== good.x);
  }
  for (const x of open) {
    // A place that is left out is said once, not again for everything that is told there.
    if (x.piece && open.some((o) => o.stop === x.stop && !o.piece)) continue;
    left.push({ name: x.piece ? x.piece.title : x.stop.name, what: x.piece ? "content" : "place", why: reason.get(x)! });
  }
  return { days: days.map((_, i) => (({ rows, end }) => ({ rows, end }))(run(i, plan[i]))), left, warnings };
}
export { clock, mins };
