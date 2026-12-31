// Stories of guides at the places of an ordinary plan. The model never sees or writes them: they come from the database, only what this person may
// have, and only as much as there is time for. docs/GUIDE_CONTENT.md
import type { Route } from "./ask.ts";
import { way } from "./map.ts";
import { type Left, type Piece, stayOf } from "../_shared/tour-time.ts";

export class NoTour extends Error {}
type Found = Omit<Piece, "needed"> & { at: number; lang: string; audience: string };
export type GuideBook = { hears: boolean; tour(id: string): Promise<unknown>; here(places: { name: string; lat: number; lon: number }[]): Promise<Found[]> };
export type Told = { tour: boolean; needed: boolean; visit: number; content: number; pieces: Piece[] };
// Only what the plan needs: the words of a story are read where they are shown, and never kept in a walk.
export const bare = (p: Omit<Piece, "needed">, needed: boolean): Piece => ({ id: p.id, title: p.title, kind: p.kind, seconds: p.seconds, heard: p.heard, needed, locked: false, ...(p.by ? { by: p.by } : {}) });
type Row = { day: number; name: string; lat: number; lon: number; arrivalTime: string; visitMinutes: number; fixedTime?: boolean; meal?: boolean; base?: string };

const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
export async function withStories<T extends Row>(stops: T[], q: Route, book: GuideBook, clockDay: (day: T[], n: number) => { stops: T[]; end: number }): Promise<{ stops: (T & { guide?: Told })[]; left: Left[] }> {
  const places = stops.map((s, i) => ({ s, i })).filter(({ s }) => !s.base && !s.meal).slice(0, 60);
  if (!places.length) return { stops, left: [] };
  // In their language, and what is made for children only when children come.
  const kids = !!q.group?.children.length, found = (await book.here(places.map(({ s }) => ({ name: s.name, lat: s.lat, lon: s.lon })))).filter((f) => !f.locked && (book.hears || f.kind !== "audio") && f.lang === q.language && (f.audience !== "children" || kids) && (f.audience !== "adults" || (q.group?.adults ?? 1) > 0));
  if (!found.length) return { stops, left: [] };
  const left: Left[] = [], out: (T & { guide?: Told })[] = [], taken = new Set<string>();
  for (const n of new Set(stops.map((s) => s.day))) {
    const day = stops.filter((s) => s.day === n), told = new Map<T, Piece[]>(day.map((s) => [s, []])), end = mins(q.end);
    const walk = (s: T) => day.indexOf(s) > 0 ? way(day[day.indexOf(s) - 1], s) : 0;
    const make = () => clockDay(day.map((s) => ({ ...s, visitMinutes: stayOf(s.visitMinutes, told.get(s)!, walk(s)).total })), n);
    // A set time is a promise: whoever listens longer still has to be there.
    const late = (l: T[]) => l.some((s, i) => i > 0 && s.fixedTime && mins(l[i - 1].arrivalTime) + l[i - 1].visitMinutes + way(l[i - 1], s) > mins(s.arrivalTime));
    let now = make();
    const was = { end: now.end, late: late(now.stops) }, open = found.filter((f) => places[f.at]?.s.day === n && !taken.has(f.id)).map((f) => ({ f, s: places[f.at].s })).sort((a, b) => Number(a.f.heard === "apart") - Number(b.f.heard === "apart") || a.f.seconds - b.f.seconds);
    for (const { f, s } of open) {
      if (taken.has(f.id)) continue;
      const list = told.get(s)!;
      list.push(bare(f, false));
      const next = make(), over = next.end - Math.max(end, was.end);
      if (over > 0 || !was.late && late(next.stops)) {
        list.pop();
        left.push({ name: f.title, what: "content", why: over > 0 ? `it needs ${over} min more than you have` : "you would be late for something with a set time" });
      } else now = next, taken.add(f.id);
    }
    now.stops.forEach((s, i) => {
      const pieces = told.get(day[i])!, stay = stayOf(day[i].visitMinutes, pieces, walk(day[i]));
      out.push(pieces.length ? { ...s, guide: { tour: false, needed: false, visit: stay.visit, content: stay.content, pieces } } : s);
    });
  }
  return { stops: out, left };
}
