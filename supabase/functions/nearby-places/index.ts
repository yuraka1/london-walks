const corsHeaders = {
  "Access-Control-Allow-Origin": "https://yuraka1.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const apiKey = Deno.env.get("GOOGLE_MAPS_API_KEY");
  if (!apiKey) return json({ error: "GOOGLE_MAPS_API_KEY is not configured in Supabase secrets." }, 500);

  try {
    const authorization = req.headers.get("Authorization") || "";
    if (!authorization.startsWith("Bearer ")) {
      return json({ error: "Authentication required." }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
    if (!supabaseUrl || !supabaseAnonKey) {
      return json({ error: "Supabase authentication is not configured." }, 500);
    }

    const authResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        "apikey": supabaseAnonKey,
        "Authorization": authorization,
      },
    });
    if (!authResponse.ok) {
      return json({ error: "A valid signed-in session is required." }, 401);
    }

    const body = await req.json();
    const points = Array.isArray(body.points) ? body.points.slice(0, 5) : [];
    const radius = Math.max(100, Math.min(Number(body.radius) || 600, 2000));
    const includedTypes = Array.isArray(body.includedTypes)
      ? body.includedTypes.filter((x: unknown) => typeof x === "string").slice(0, 10)
      : ["restaurant", "cafe"];

    const customQuery = typeof body.customQuery === "string" ? body.customQuery.trim().slice(0, 160) : "";

    if (!points.length || (!includedTypes.length && !customQuery)) {
      return json({ error: "At least one route point and either a place type or search phrase are required." }, 400);
    }

    const placesById = new Map<string, unknown>();
    for (const point of points) {
      const latitude = Number(point.latitude);
      const longitude = Number(point.longitude);
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
          latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) continue;

      const searchEndpoint = customQuery ? "searchText" : "searchNearby";
      const searchBody = customQuery
        ? { textQuery: customQuery, maxResultCount: 20, rankPreference: "DISTANCE", locationBias: { circle: { center: { latitude, longitude }, radius } } }
        : { includedTypes, maxResultCount: 20, rankPreference: "DISTANCE", locationRestriction: { circle: { center: { latitude, longitude }, radius } } };
      const response = await fetch(`https://places.googleapis.com/v1/places:${searchEndpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": apiKey,
          "X-Goog-FieldMask": [
            "places.id",
            "places.displayName",
            "places.formattedAddress",
            "places.location",
            "places.types",
            "places.primaryType",
            "places.rating",
            "places.userRatingCount",
            "places.priceLevel",
            "places.currentOpeningHours",
            "places.regularOpeningHours",
            "places.googleMapsUri",
            "places.businessStatus"
          ].join(","),
        },
        body: JSON.stringify(searchBody),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message = payload?.error?.message || "Google Places request failed.";
        return json({ error: message, googleStatus: response.status }, response.status >= 500 ? 502 : 400);
      }
      for (const place of (payload.places || [])) {
        if (place.id) placesById.set(place.id, place);
      }
    }

    return json({ places: Array.from(placesById.values()) });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Unexpected server error." }, 500);
  }
});
