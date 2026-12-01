import { eq } from "drizzle-orm";
import { revalidateTag } from "next/cache";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { adminOrNull } from "@/features/auth/session";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";
import { ImageValidationError, MAX_UPLOAD_BYTES, uploadImage } from "@/lib/storage";

/**
 * Admin image upload → validated, re-encoded, stored in R2.
 * `productId` attaches it to a product; otherwise the URL is returned (rituals, concerns).
 */
export async function POST(req: Request) {
  const session = await adminOrNull();
  if (!session) return new Response("Not found", { status: 404 });
  try {
    await enforceRateLimit("upload", 60, 600);
  } catch (e) {
    if (e instanceof RateLimitError) return Response.json({ error: e.message }, { status: 429 });
    throw e;
  }
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_UPLOAD_BYTES + 64 * 1024) return Response.json({ error: "Image must be 4 MB or smaller." }, { status: 413 });
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "Choose an image to upload." }, { status: 400 });
  const productId = Number(form?.get("productId") ?? 0);
  const folder = form?.get("folder") === "rituals" ? "rituals" : productId ? "products" : "site";
  try {
    const url = await uploadImage(new Uint8Array(await file.arrayBuffer()), folder);
    if (productId > 0) {
      const db = getDb();
      const [p] = await db.select({ id: s.product.id, name: s.product.name }).from(s.product).where(eq(s.product.id, productId));
      if (!p) return Response.json({ error: "Product not found." }, { status: 404 });
      const count = await db.$count(s.productImage, eq(s.productImage.productId, productId));
      const [img] = await db.insert(s.productImage).values({ productId, url, alt: p.name, sort: count }).returning();
      revalidateTag("catalogue", { expire: 0 }); // route handlers can't use updateTag; expire now so the store shows the photo
      return Response.json({ ok: true, url, image: img });
    }
    return Response.json({ ok: true, url });
  } catch (e) {
    if (e instanceof ImageValidationError) return Response.json({ error: e.message }, { status: 400 });
    console.error("[upload]", e);
    return Response.json({ error: "Upload failed. Please try again." }, { status: 500 });
  }
}
