// The places a plan may be made of. The model only chooses from them: names, positions, hours, prices and sources come from here.

export type Money = { amount: number; child?: number; currency: string; per: "person" | "group" };
export type Source = { url: string; checkedAt: string; status: "verified" | "estimated" | "unverified" };
export type Place = {
  id: string;
  name: string;
  address: string;
  kind: "attraction" | "restaurant";
  about: string; // a few plain words for the model
  lat: number;
  lon: number;
  minutes: number; // a usual visit
  hours?: Record<number, [string, string] | null>; // 0 is Sunday; null is closed; a missing day is not known
  price?: Money;
  source?: Source;
};
export interface PlaceSource {
  find(destination: string): Promise<Place[]>;
}

const row = (id: string, name: string, kind: Place["kind"], lat: number, lon: number, minutes: number, about: string): Place => ({ id, name, address: `${name}, Prague, Czechia`, kind, lat, lon, minutes, about });

// The first slice: one city, written by hand, to try the whole way without a paid service. No prices and no hours,
// because nobody has checked them, and the plan says so. A real source takes the place of this one later.
const PRAGUE: Place[] = [
  row("p1", "Prague Castle", "attraction", 50.0909, 14.4005, 120, "castle, history"),
  row("p2", "Wallenstein Garden", "attraction", 50.09, 14.406, 30, "garden, children"),
  row("p3", "Charles Bridge", "attraction", 50.0865, 14.4114, 30, "bridge, view"),
  row("p4", "Klementinum", "attraction", 50.0867, 14.4163, 60, "library, tower, history"),
  row("p5", "Old Town Hall with the Astronomical Clock", "attraction", 50.087, 14.4207, 45, "clock, tower, history"),
  row("p6", "Petřín Lookout Tower", "attraction", 50.0835, 14.3951, 60, "tower, park, view, children"),
  row("p7", "National Museum", "attraction", 50.0789, 14.4308, 120, "museum, nature, children"),
  row("p8", "National Technical Museum", "attraction", 50.0973, 14.425, 120, "museum, technology, trains, children"),
  row("p9", "Letná Park", "attraction", 50.096, 14.42, 45, "park, view, playground, children"),
  row("p10", "Vyšehrad", "attraction", 50.0645, 14.418, 90, "fortress, park, view, history"),
  row("r1", "Lokál Dlouhááá", "restaurant", 50.0907, 14.4255, 60, "Czech food, beer"),
  row("r2", "Café Louvre", "restaurant", 50.082, 14.4188, 60, "café, cakes, breakfast"),
  row("r3", "Havel's Market", "restaurant", 50.0849, 14.4211, 30, "market, fruit, snack"),
  row("r4", "Náplavka", "restaurant", 50.0719, 14.4142, 60, "river, street food"),
];
const NAMES: [RegExp, Place[]][] = [[/^(prague|praha|прага)\b|^прага/i, PRAGUE]];
export const byHand: PlaceSource = { find: (destination) => Promise.resolve(NAMES.find(([name]) => name.test(destination))?.[1] || []) };
