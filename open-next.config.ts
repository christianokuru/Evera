import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";
import d1NextTagCache from "@opennextjs/cloudflare/overrides/tag-cache/d1-next-tag-cache";

// Page cache in R2 (evera-cache) and cache tags in D1 (evera-tag-cache),
// so revalidateTag() works for the catalogue. See ARCHITECTURE.md §9.
export default defineCloudflareConfig({
	incrementalCache: r2IncrementalCache,
	tagCache: d1NextTagCache,
});
