// Who may ask this function for what. Everything here is decided before the service-role key is used.

// The clock of the database proves itself with this header. The same value stands in the secrets of the function.
export const SCHEDULER_HEADER = "x-scheduler-secret";
export const SCHEDULER_SECRET = "MEET_PUSH_SCHEDULER_SECRET";
export const MIN_SECRET = 32;
export const MAX_BODY = 1024; // bytes; the longest true request has less than a hundred

export type Ask = { op: "due" } | { op: "key" } | { op: "call" | "lost"; meet: string };
export type Read = { ask: Ask } | { status: number; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const only = (body: object, ...names: string[]) => {
  const has = Object.keys(body);
  return has.length === names.length && names.every((n) => has.includes(n));
};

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

// One of the four known requests, with exactly its own fields, or the reason why not.
export async function readAsk(req: Request): Promise<Read> {
  if (!/^application\/json\s*(;|$)/i.test(req.headers.get("Content-Type") || "")) return { status: 415, error: "Send JSON." };
  const bad = { status: 400, error: "Nothing to send." };
  let body: unknown;
  try {
    const text = await readText(req);
    if (text === null) return { status: 413, error: "The request is too long." };
    body = JSON.parse(text);
  } catch {
    return bad;
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return bad;
  const { ask, kind, meet } = body as Record<string, unknown>;
  if (only(body, "ask") && ask === "key") return { ask: { op: "key" } };
  if (only(body, "kind") && kind === "due") return { ask: { op: "due" } };
  if (only(body, "kind", "meet") && (kind === "call" || kind === "lost") && typeof meet === "string" && UUID.test(meet)) return { ask: { op: kind, meet } };
  return bad;
}

// Both sides are hashed first, so the time of the comparison says nothing about the secret or its length.
// Without a proper secret in the settings nobody is the clock.
export async function isScheduler(req: Request, secret: string | undefined): Promise<boolean> {
  const given = req.headers.get(SCHEDULER_HEADER);
  if (!secret || secret.length < MIN_SECRET || !given) return false;
  const hash = async (value: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
  const [a, b] = await Promise.all([hash(given), hash(secret)]);
  let different = 0;
  for (let i = 0; i < a.length; i++) different |= a[i] ^ b[i];
  return different === 0;
}

// The person is the one the sign-in service names for this session, never one from the request.
export async function signedInUser(req: Request, url: string, anon: string): Promise<string | null> {
  const authorization = req.headers.get("Authorization") || "";
  if (!/^Bearer \S+$/.test(authorization)) return null;
  const who = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anon, Authorization: authorization } });
  if (!who.ok) return null;
  const id = (await who.json())?.id;
  return typeof id === "string" && UUID.test(id) ? id : null;
}
