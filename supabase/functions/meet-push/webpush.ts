// Web Push without a library: the message is encrypted for one phone (RFC 8291) and signed with the key of this app (RFC 8292).
export type Device = { endpoint: string; p256dh: string; auth: string };
export type Keys = { public_key: string; private_key: JsonWebKey };

const text = new TextEncoder();
export const toBase64Url = (bytes: Uint8Array) => {
  let raw = "";
  for (const b of bytes) raw += String.fromCharCode(b);
  return btoa(raw).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
export const fromBase64Url = (value: string) =>
  Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const join = (...parts: Uint8Array[]) => {
  const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { all.set(p, at); at += p.length; }
  return all;
};

export async function makeKeys(): Promise<Keys> {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]) as CryptoKeyPair;
  return {
    public_key: toBase64Url(new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey))),
    private_key: await crypto.subtle.exportKey("jwk", pair.privateKey),
  };
}

export async function signature(endpoint: string, keys: Keys, subject: string, now = Date.now()) {
  const part = (value: unknown) => toBase64Url(text.encode(JSON.stringify(value)));
  const head = part({ typ: "JWT", alg: "ES256" }) + "." + part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject });
  const key = await crypto.subtle.importKey("jwk", keys.private_key, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const sign = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, text.encode(head)));
  return `vapid t=${head}.${toBase64Url(sign)}, k=${keys.public_key}`;
}

async function derive(secret: Uint8Array, salt: Uint8Array, info: Uint8Array, length: number) {
  const key = await crypto.subtle.importKey("raw", secret, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, length * 8));
}

export async function encrypt(device: Device, message: string) {
  const theirs = fromBase64Url(device.p256dh), auth = fromBase64Url(device.auth), salt = crypto.getRandomValues(new Uint8Array(16));
  const own = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]) as CryptoKeyPair;
  const mine = new Uint8Array(await crypto.subtle.exportKey("raw", own.publicKey));
  const peer = await crypto.subtle.importKey("raw", theirs, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: peer }, own.privateKey, 256));
  const secret = await derive(shared, auth, join(text.encode("WebPush: info\0"), theirs, mine), 32);
  const key = await crypto.subtle.importKey("raw", await derive(secret, salt, text.encode("Content-Encoding: aes128gcm\0"), 16), "AES-GCM", false, ["encrypt"]);
  const nonce = await derive(secret, salt, text.encode("Content-Encoding: nonce\0"), 12);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, join(text.encode(message), new Uint8Array([2]))));
  // salt, record size 4096, length of the key, the key, then the sealed message
  return join(salt, new Uint8Array([0, 0, 16, 0, mine.length]), mine, sealed);
}

// true: accepted, false: this phone is gone, null: it did not work this time
export async function send(device: Device, message: string, keys: Keys, subject: string, topic = "meet"): Promise<boolean | null> {
  try {
    const answer = await fetch(device.endpoint, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
      headers: {
        "Authorization": await signature(device.endpoint, keys, subject),
        "Content-Encoding": "aes128gcm",
        "Content-Type": "application/octet-stream",
        "TTL": "1800",
        "Urgency": "high",
        "Topic": topic,
      },
      body: await encrypt(device, message),
    });
    if (!answer.ok) console.error("push", new URL(device.endpoint).hostname, answer.status, (await answer.text()).slice(0, 200));
    else await answer.body?.cancel();
    return answer.ok ? true : answer.status === 404 || answer.status === 410 ? false : null;
  } catch (e) {
    console.error("push", new URL(device.endpoint).hostname, String(e).slice(0, 200));
    return null;
  }
}
