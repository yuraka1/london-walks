// Places near points of a walk, from Google. The key of Google stays here; the person has to be signed in,
// and the database counts every paid request before it is made: for the person, for the day and for the month.
import { baseWith, placeOf } from "../_shared/who.ts";
import { originFor, readSearch } from "./guard.ts";

const FIELDS = ["id", "displayName", "formattedAddress", "location", "types", "primaryType", "rating", "userRatingCount", "priceLevel", "currentOpeningHours",
  "regularOpeningHours", "googleMapsUri", "websiteUri", "internationalPhoneNumber", "businessStatus"].map((f) => "places." + f).join(",");
const LIMITS: Record<string, string> = {
  you: "You have used your searches for today. Search opens again at about 08:00 UK time",
  day: "The daily search limit has been reached. Search opens again at about 08:00 UK time",
  month: "The monthly search limit has been reached. Search opens again on the 1st",
};

Deno.serve(async (req: Request) => {
  const headers = {
    "Access-Control-Allow-Origin": originFor(req, Deno.env.get("APP_ORIGINS")),
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-place",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
    "Vary": "Origin",
  };
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  // The number is told to the person and written to the log, so the two can be put together. What went wrong is only in the log.
  const id = crypto.randomUUID().slice(0, 8);
  const trouble = (what: string, status = 502, error = "Google Places did not answer. Try again in a minute") => {
    console.error("nearby-places", id, what);
    return json({ error: `${error} (${id})` }, status);
  };
  const key = Deno.env.get("GOOGLE_MAPS_API_KEY"), url = Deno.env.get("SUPABASE_URL"), anon = Deno.env.get("SUPABASE_ANON_KEY"), service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!key || !url || !anon || !service) return trouble("a setting is missing", 500, "Search is not set up");

  try {
    const authorization = req.headers.get("Authorization") || "";
    if (!/^Bearer \S+$/.test(authorization)) return json({ error: "Authentication required." }, 401);
    const own = { "apikey": anon, "Authorization": authorization };
    const who = await fetch(`${url}/auth/v1/user`, { headers: own, signal: AbortSignal.timeout(6000) });
    const person = (await who.json().catch(() => null))?.id;
    if (who.status >= 500) return trouble(`sign-in ${who.status}`, 503, "The sign-in could not be checked");
    if (!who.ok || typeof person !== "string") return json({ error: "A valid signed-in session is required." }, 401);
    // The switch places_search, for this person and their country. Only its question goes with the rights of the server.
    const may = await baseWith(url, service, placeOf(req))("feature_on", { p_user: person, p_name: "places_search" }).catch(() => null);
    if (typeof may !== "boolean") return trouble("the switch", 503, "The search could not be checked");
    if (!may) return json({ error: "Searching for more places is switched off for now." }, 403);

    const read = await readSearch(req);
    if (!("search" in read)) return json({ error: read.error }, read.status);
    const { points, radius, types, query } = read.search;

    // Each point is one paid Google request. Without a reservation nothing is sent.
    const limit = await fetch(`${url}/rest/v1/rpc/reserve_places_requests`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...own },
      body: JSON.stringify({ p_count: points.length }),
      signal: AbortSignal.timeout(6000),
    });
    const reservation = limit.ok ? await limit.json().catch(() => null) : null;
    if (typeof reservation === "string" && LIMITS[reservation]) return json({ error: LIMITS[reservation] }, 429);
    if (reservation !== "ok") return trouble(`limit ${limit.status}`, 503, "The search limit could not be checked");

    const signal = AbortSignal.timeout(12000);
    const lists = await Promise.all(points.map(async (center) => {
      const circle = { circle: { center, radius } };
      const response = await fetch(`https://places.googleapis.com/v1/places:${query ? "searchText" : "searchNearby"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": FIELDS },
        body: JSON.stringify({ maxResultCount: 20, rankPreference: "DISTANCE", ...(query ? { textQuery: query, locationBias: circle } : { includedTypes: types, locationRestriction: circle }) }),
        signal,
      });
      const payload = await response.json().catch(() => null);
      // The state is a word of Google like INVALID_ARGUMENT. Its message may repeat the request, so it is not written down.
      if (!response.ok) return `google ${response.status} ${String(payload?.error?.status || "").replace(/[^A-Z_]/g, "").slice(0, 40)}`;
      return Array.isArray(payload?.places) ? payload.places as { id?: string }[] : [];
    }));
    const failed = lists.find((l) => typeof l === "string");
    if (failed) return trouble(failed as string);
    const places = new Map<string, unknown>();
    for (const place of (lists as { id?: string }[][]).flat()) if (place?.id) places.set(place.id, place);
    return json({ places: [...places.values()] });
  } catch (e) {
    return trouble(e instanceof Error ? e.name : "error");
  }
});
