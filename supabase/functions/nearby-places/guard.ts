// What a search may look like. Everything here is decided before a paid request to Google is made.

export const MAX_BODY = 8192; // bytes; a true request with five points and a long phrase has less than a thousand
export const MAX_POINTS = 5; // each point is one paid request
export const MAX_QUERY = 160;

// The kinds of places the app asks for. Another kind has to be added here first.
export const TYPES = new Set([
  "aquarium", "art_gallery", "bakery", "bar", "book_store", "bus_station", "bus_stop", "cafe", "clothing_store", "coffee_shop", "cultural_center",
  "department_store", "fast_food_restaurant", "ferry_terminal", "food_court", "garden", "gift_shop", "historical_landmark", "ice_cream_shop",
  "light_rail_station", "market", "meal_takeaway", "movie_theater", "museum", "national_park", "observation_deck", "park", "parking", "performing_arts_theater", "pub",
  "restaurant", "sandwich_shop", "shopping_mall", "store", "subway_station", "tourist_attraction", "train_station", "transit_station", "wine_bar",
]);

export type Point = { latitude: number; longitude: number };
export type Search = { points: Point[]; radius: number; types: string[]; query: string };
export type Read = { search: Search } | { status: number; error: string };

// Reads no more than MAX_BODY, whatever the sender says about the length. Null when it is longer.
async function readText(req: Request): Promise<string | null> {
  if (Number(req.headers.get("Content-Length")) > MAX_BODY) return null;
  const reader = req.body?.getReader(), decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0, text = "";
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY) {
      await reader.cancel().catch(() => {});
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
  return text + decoder.decode();
}

const isPoint = (p: unknown): p is Point => {
  const { latitude: a, longitude: b } = (p && typeof p === "object" ? p : {}) as Record<string, unknown>;
  return typeof a === "number" && typeof b === "number" && Math.abs(a) <= 90 && Math.abs(b) <= 180;
};

export async function readSearch(req: Request): Promise<Read> {
  if (!/^application\/json\s*(;|$)/i.test(req.headers.get("Content-Type") || "")) return { status: 415, error: "Send JSON." };
  let body: unknown;
  try {
    const text = await readText(req);
    if (text === null) return { status: 413, error: "The request is too long." };
    body = JSON.parse(text);
  } catch {
    return { status: 400, error: "The search could not be read." };
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return { status: 400, error: "The search could not be read." };
  const { points, radius = 600, includedTypes = [], customQuery = "" } = body as Record<string, unknown>;
  if (!Array.isArray(points) || !points.length || points.length > MAX_POINTS || !points.every(isPoint)) return { status: 400, error: "The search needs one to five points on the map." };
  if (typeof radius !== "number" || !(radius > 0)) return { status: 400, error: "The distance of the search is not a number." };
  if (!Array.isArray(includedTypes) || includedTypes.length > 10 || !includedTypes.every((t) => typeof t === "string" && TYPES.has(t))) return { status: 400, error: "This kind of place cannot be searched." };
  if (typeof customQuery !== "string") return { status: 400, error: "The search could not be read." };
  const query = customQuery.trim().slice(0, MAX_QUERY);
  if (!includedTypes.length && !query) return { status: 400, error: "Choose a kind of place or write what you look for." };
  return {
    search: {
      points: points.map(({ latitude, longitude }) => ({ latitude, longitude })),
      radius: Math.max(100, Math.min(radius, 2000)),
      types: [...new Set(includedTypes as string[])],
      query,
    },
  };
}

// The pages that may read the answers. More of them, with commas, stand in the setting APP_ORIGINS.
export const HOME = "https://yuraka1.github.io";
export function originFor(req: Request, more: string | undefined): string {
  const allowed = [HOME, ...(more || "").split(",").map((o) => o.trim()).filter((o) => /^https:\/\/[a-z0-9.-]+$/.test(o))];
  const asked = req.headers.get("Origin") || "";
  return allowed.includes(asked) ? asked : HOME;
}
