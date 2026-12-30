// Puts the demonstration sound of the trial into its private bucket. ONLY for the test project.
// It takes nothing from who calls it: the files are the ones beside this function in the repository, checked by their sum, and what is there already stays.
import { FILES } from "./files.ts";
Deno.serve(async (req: Request) => {
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const url = Deno.env.get("SUPABASE_URL"), service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !service) return json({ error: "Not set up." }, 503);
  const done: Record<string, string> = {};
  for (const { n, file, sha } of FILES) {
    try {
      const r = await fetch(new URL(`../../audio/${n}.mp3`, import.meta.url), { signal: AbortSignal.timeout(15000) }), sound = await r.arrayBuffer();
      const sum = [...new Uint8Array(await crypto.subtle.digest("SHA-256", sound))].map((b) => b.toString(16).padStart(2, "0")).join("");
      if (!r.ok || sum !== sha) { done[n] = "the file is not the right one"; continue; }
      const put = await fetch(`${url}/storage/v1/object/audio/${file}`, { method: "POST", headers: { "apikey": service, "Authorization": `Bearer ${service}`, "Content-Type": "audio/mpeg" }, body: sound, signal: AbortSignal.timeout(20000) });
      const said = put.ok ? "" : await put.text();
      done[n] = put.ok ? "added" : /exists|Duplicate/i.test(said) ? "was there" : "not added, " + put.status;
    } catch (e) { done[n] = e instanceof Error ? e.name : "error"; }
  }
  return json({ done });
});
