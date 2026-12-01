import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { isOwnImageUrl, mediaUrl } from "./site";

/**
 * Product/site images in Cloudflare R2 (IMAGES_BUCKET binding, no keys).
 * Validation + re-encode with the Cloudflare Images binding (sharp doesn't run on Workers):
 * real image only, ≥400px, ≤4 MB, JPG/PNG/WebP/AVIF; re-encoding to WebP drops EXIF/GPS.
 * Served by /media/[...key] (or an R2 custom domain via NEXT_PUBLIC_MEDIA_URL).
 */

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const MIN_PX = 400;
const MAX_PX = 1800;

export class ImageValidationError extends Error {}

/** Sniff the real file type from its first bytes (never trust the name or Content-Type). */
export function sniffImageType(bytes: Uint8Array): "jpeg" | "png" | "webp" | "avif" | null {
  const b = bytes;
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "png";
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  if (ascii(4, 8) === "ftyp" && /^avi[fs]$/.test(ascii(8, 12))) return "avif";
  return null;
}

const toStream = (bytes: Uint8Array) => new Response(bytes as BodyInit).body!;

/** Validate, re-encode and store. Returns the public URL. */
export async function uploadImage(bytes: Uint8Array, folder: "products" | "site" | "rituals" = "products") {
  if (bytes.byteLength > MAX_UPLOAD_BYTES) throw new ImageValidationError("Image must be 4 MB or smaller.");
  if (!sniffImageType(bytes)) throw new ImageValidationError("That file isn't a real image. Use a JPG, PNG, WebP or AVIF.");

  const { env } = getCloudflareContext();
  let body: Uint8Array = bytes;
  let contentType = `image/${sniffImageType(bytes)}`;
  let ext = sniffImageType(bytes)!;
  try {
    const images = env.IMAGES;
    if (!images) throw new Error("IMAGES binding missing");
    const info = await images.info(toStream(bytes));
    if (!("width" in info) || Math.min(info.width, info.height) < MIN_PX) throw new ImageValidationError(`Image must be at least ${MIN_PX}px on each side.`);
    const out = await images.input(toStream(bytes)).transform({ width: MAX_PX, height: MAX_PX, fit: "scale-down" }).output({ format: "image/webp", quality: 82 });
    // R2 only accepts streams of known length, so read the WebP fully first (≤ a few hundred KB).
    body = new Uint8Array(await new Response(out.image()).arrayBuffer());
    contentType = "image/webp";
    ext = "webp";
  } catch (err) {
    if (err instanceof ImageValidationError) throw err;
    // Local dev without the Images service: keep the validated original.
    if (process.env.NODE_ENV === "production") throw new ImageValidationError("We couldn't process that image. Try another file.");
    console.warn("[storage] Images binding unavailable, storing original", err);
  }

  const key = `${folder}/${crypto.randomUUID()}.${ext}`;
  await env.IMAGES_BUCKET.put(key, body, { httpMetadata: { contentType, cacheControl: "public, max-age=31536000, immutable" } });
  return mediaUrl ? `${mediaUrl}/${key}` : `/media/${key}`;
}

/** Delete a stored image (only ours; static /images are never deleted). */
export async function deleteImage(url: string) {
  if (!isOwnImageUrl(url) || url.startsWith("/images/")) return;
  const key = url.startsWith("/media/") ? url.slice("/media/".length) : url.slice(mediaUrl.length + 1);
  if (!/^[a-z]+\/[A-Za-z0-9-]+\.(webp|jpeg|png|avif)$/.test(key)) return;
  const { env } = getCloudflareContext();
  await env.IMAGES_BUCKET.delete(key);
}
