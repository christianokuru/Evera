// Post-build patch for the OpenNext Cloudflare bundle (run after `opennextjs-cloudflare build`).
//
// Next.js 16 shares an in-progress "use cache" fill between concurrent requests
// (module-scope `crossRequestPendingCacheInvocations`). On Cloudflare Workers a
// request may not wait on I/O started by another request, so a joiner hangs or
// errors ("This promise was created by a request that has since ended",
// "Worker's code had hung", "This socket has been closed") and the page shows the
// error screen. Seen on the live site under real concurrent traffic.
//
// Next only skips the cross-request dedupe for private caches and draft mode,
// with no option to turn it off, so we force the skip in the built code:
//   let X=Y&&!0||Z.isDraftMode;try{for(;   →   let X=!0;try{for(;
// Every request then fills (or reads) the cache itself. Remove this once
// Next.js / OpenNext handle it on Workers.
import fs from "node:fs";
import path from "node:path";

const root = path.join(process.cwd(), ".open-next", "server-functions");
const pattern = /let ([\w$]+)=[\w$]+&&!0\|\|[\w$]+\.isDraftMode;try\{for\(;/g;
const patched = /registerIn\([\w$]+,[\w$]+,[\w$]+\);let [\w$]+=!0;try\{for\(;/g;
let files = 0;
let hits = 0;
let already = 0;

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p);
    else if (/\.(m?js|cjs)$/.test(entry.name)) {
      const src = fs.readFileSync(p, "utf8");
      already += (src.match(patched) || []).length;
      if (!src.includes("isDraftMode;try{for(;")) continue;
      let n = 0;
      const out = src.replace(pattern, (_m, name) => {
        n++;
        return `let ${name}=!0;try{for(;`;
      });
      if (n) {
        fs.writeFileSync(p, out);
        files++;
        hits += n;
      }
    }
  }
}

if (!fs.existsSync(root)) {
  console.error("[patch-open-next] .open-next not found. Run `opennextjs-cloudflare build` first.");
  process.exit(1);
}
walk(root);
if (!hits && already) {
  console.log(`[patch-open-next] Already patched (${already} place(s)).`);
  process.exit(0);
}
if (!hits) {
  console.error(
    "[patch-open-next] Could not find Next.js's cross-request cache dedupe in the bundle.\n" +
      "Next.js or OpenNext changed. Check whether the Workers fix landed upstream, then update or remove this patch.",
  );
  process.exit(1);
}
console.log(`[patch-open-next] Disabled cross-request "use cache" sharing in ${hits} place(s) across ${files} file(s).`);
