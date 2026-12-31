// Distances, and several things at once. Whether a place is really there is looked up by the app on the phone: the open maps do not answer
// servers (Photon and Nominatim refuse them), and the app asks them anyway, for every place, with rules of its own (assets/js/features/ask-ai.js).
export type Point = { lat: number; lon: number };

export const metres = (a: Point, b: Point) => {
  const r = Math.PI / 180, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
};
export const onEarth = (p: { lat: unknown; lon: unknown }) => typeof p.lat === "number" && typeof p.lon === "number" && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180 && !(p.lat === 0 && p.lon === 0);
// The middle of most of them, so that one point far away does not pull it.
export function middleOf(l: Point[]): Point | null {
  if (!l.length) return null;
  const half = (v: number[]) => v.sort((a, b) => a - b)[Math.floor(v.length / 2)];
  return { lat: half(l.map((s) => s.lat)), lon: half(l.map((s) => s.lon)) };
}
// So many at once and no more.
export async function each<T, R>(list: T[], most: number, work: (x: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(list.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(most, list.length) }, async () => {
    while (next < list.length) {
      const i = next++;
      out[i] = await work(list[i], i);
    }
  }));
  return out;
}
