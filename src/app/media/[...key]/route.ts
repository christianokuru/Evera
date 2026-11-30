import { getCloudflareContext } from "@opennextjs/cloudflare";

/** Serves uploaded images from R2 with long-lived cache headers. */
export async function GET(_req: Request, ctx: RouteContext<"/media/[...key]">) {
  const { key: parts } = await ctx.params;
  const key = parts.join("/");
  if (!/^(products|site|rituals)\/[A-Za-z0-9-]+\.(webp|jpeg|png|avif)$/.test(key)) return new Response("Not found", { status: 404 });
  const { env } = getCloudflareContext();
  const obj = await env.IMAGES_BUCKET.get(key);
  if (!obj) return new Response("Not found", { status: 404 });
  return new Response(obj.body, {
    headers: {
      "Content-Type": obj.httpMetadata?.contentType ?? "image/webp",
      "Cache-Control": "public, max-age=31536000, immutable",
      ETag: obj.httpEtag,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
