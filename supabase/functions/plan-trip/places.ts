// The places a plan may be made of. The model only chooses from them: names, positions, hours, prices and sources come from here.
// They stand in the database. In the trial they are demonstration data (supabase/trial/), and every place says so with status "demo".
// A real source takes the place of this one later: whoever gives a City has done the work.

export type Money = { amount: number; child?: number; currency: string; per: "person" | "group" };
export type Status = "demo" | "estimated" | "verified" | "unverified";
export type Source = { url: string; checkedAt: string; status: "verified" | "estimated" | "unverified" };
export type Place = {
  id: string;
  name: string;
  address: string;
  kind: "attraction" | "restaurant";
  sort?: string; // the kind of the app: museum, park …
  about: string; // a few plain words for the model
  lat: number;
  lon: number;
  minutes: number; // a usual visit
  hours?: Record<number, [string, string] | null>; // 0 is Sunday; null is closed; a missing day is not known
  price?: Money;
  source?: Source;
  status?: Status; // how much its hours and its price are worth
};
export type City = {
  id: string;
  name: string;
  country: string;
  currency: string;
  demo: boolean;
  ride: [number, number] | null; // an example of what getting around costs for a day: adult, child
  pass: { name: string; adult: number; child: number; covers: string[] } | null;
  example: { title: string; stops: string[] } | null;
  places: Place[];
};

const metres = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => {
  const r = Math.PI / 180, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
};
// The same name, not further than 300 metres. Only the name would mix up two cities, only the position two houses.
export const known = (places: Place[], s: { name: string; lat: number; lon: number }) => places.find((p) => p.name.toLowerCase() === s.name.toLowerCase() && metres(p, s) < 300);

// Null when nobody knows the place. Rows that cannot be used are left out, so a mistake in the data does not become a stop.
export function readCity(found: unknown): City | null {
  const f = found as { city?: City; places?: Place[] } | null, c = f?.city;
  if (!c || typeof c.name !== "string" || !Array.isArray(f?.places)) return null;
  const places = f.places.filter((p) => p && typeof p.id === "string" && typeof p.name === "string" && Number.isFinite(p.lat) && Number.isFinite(p.lon) && Number.isInteger(p.minutes) && (p.kind === "attraction" || p.kind === "restaurant"));
  return places.length ? { id: c.id, name: c.name, country: c.country, currency: c.currency, demo: c.demo === true, ride: Array.isArray(c.ride) ? c.ride : null, pass: c.pass ?? null, example: c.example ?? null, places } : null;
}
