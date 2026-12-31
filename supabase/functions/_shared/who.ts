// Who asks a function, and from which page. The same for every function that people without an account may use.
const HOME = "https://yuraka1.github.io";
export function originFor(req: Request): string {
  const allowed = [HOME, ...(Deno.env.get("APP_ORIGINS") || "").split(",").map((o) => o.trim()).filter((o) => /^https:\/\/[a-z0-9.-]+$/.test(o))], asked = req.headers.get("Origin") || "";
  return allowed.includes(asked) ? asked : HOME;
}
export const headersFor = (req: Request) => ({ "Access-Control-Allow-Origin": originFor(req), "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-guest-pass, x-place", "Access-Control-Allow-Methods": "POST, OPTIONS", "Content-Type": "application/json", "Cache-Control": "no-store", "Vary": "Origin" });

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
export const fingerprint = async (text: string) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
// Only a fingerprint with a secret is kept, so nobody can find the address again by trying all of them.
export async function addressOf(req: Request, secret: string): Promise<string> {
  const ip = req.headers.get("cf-connecting-ip") || (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "none", net = ip.includes(":") ? ip.split(":").slice(0, 4).join(":") : ip;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode("guest address " + net)));
}

export type Base = (name: string, body: unknown) => Promise<any>;
// The ticket with the country of the person, which the database gave their phone. We are not told the country; the database checks what it signed.
export const placeOf = (req: Request) => (req.headers.get("x-place") || "").match(/^[a-z]{2}\.\d{10}\.[0-9a-f]{64}$/)?.[0] || "";
// Calls a function of the database with the rights of the server.
export const baseWith = (url: string, service: string, place = ""): Base => async (name, body) => {
  const r = await fetch(`${url}/rest/v1/rpc/${name}`, { method: "POST", headers: { "Content-Type": "application/json", "apikey": service, "Authorization": `Bearer ${service}`, "x-place": place }, body: JSON.stringify(body), signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw Error(`${name} ${r.status}`);
  return await r.json();
};
export type Who = { user: string | null; guest: string | null; pass: boolean; down: number };
// An account, or a guest pass. A pass is good for questions only, never for anybody's walks.
export async function whoAsks(req: Request, base: Base, url: string, anon: string): Promise<Who> {
  const authorization = req.headers.get("Authorization") || "", pass = req.headers.get("x-guest-pass") || "", who: Who = { user: null, guest: null, pass: !!pass, down: 0 };
  if (/^[0-9a-f]{64}$/.test(pass)) {
    const found = await base("find_guest_pass", { p_mark: await fingerprint(pass) });
    if (typeof found === "string") who.guest = found;
  } else if (/^Bearer \S+$/.test(authorization) && authorization !== `Bearer ${anon}`) {
    const r = await fetch(`${url}/auth/v1/user`, { headers: { "apikey": anon, "Authorization": authorization }, signal: AbortSignal.timeout(6000) });
    if (!r.ok) {
      await r.body?.cancel();
      if (r.status >= 500) who.down = r.status;
    } else {
      const known = (await r.json())?.id;
      if (typeof known === "string") who.user = known;
    }
  }
  return who;
}
// A new pass: random, and only its fingerprint is kept.
export async function newPass(req: Request, base: Base, secret: string): Promise<{ state: string; pass: string; ends: string }> {
  const pass = hex(crypto.getRandomValues(new Uint8Array(32)).buffer), opened = await base("open_guest_pass", { p_mark: await fingerprint(pass), p_address: await addressOf(req, secret) });
  return { state: String(opened?.state), pass, ends: opened?.ends };
}
