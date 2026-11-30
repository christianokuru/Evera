/** Randomness + HMAC via WebCrypto (works on Workers and Node). */

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Unbiased random index below `max` (max ≤ 256). */
function randomIndex(max: number) {
  const limit = 256 - (256 % max);
  const buf = new Uint8Array(1);
  for (;;) {
    crypto.getRandomValues(buf);
    if (buf[0] < limit) return buf[0] % max;
  }
}

/** Human-friendly code without look-alike characters (no 0/O, 1/I). */
export function randomCode(n: number) {
  let out = "";
  for (let i = 0; i < n; i++) out += ALPHABET[randomIndex(ALPHABET.length)];
  return out;
}

/** URL-safe random token. */
export function randomToken(bytes = 24) {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  let bin = "";
  for (const b of buf) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function hmacHex(algorithm: "SHA-256" | "SHA-512", secret: string, data: string) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: algorithm }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
  return [...sig].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Constant-time string comparison. */
export function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
