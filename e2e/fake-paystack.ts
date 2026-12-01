import http from "node:http";

/**
 * A tiny stand-in for Paystack's API for local end-to-end tests.
 * Run the app with PAYSTACK_API_BASE=http://localhost:4010 and any PAYSTACK_SECRET_KEY (dev only;
 * production builds ignore PAYSTACK_API_BASE). The hosted "payment page" has #pay and #fail links.
 */
type Tx = { amount: number; email: string; callback: string; status: string };

export function startFakePaystack(port = 4010) {
  const tx = new Map<string, Tx>();
  const json = (res: http.ServerResponse, code: number, body: unknown) => {
    res.writeHead(code, { "Content-Type": "application/json" });
    res.end(JSON.stringify(body));
  };
  const server = http.createServer((req, res) => {
    const url = new URL(req.url ?? "/", `http://localhost:${port}`);
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      if (req.method === "POST" && url.pathname === "/transaction/initialize") {
        const b = JSON.parse(raw || "{}");
        if (!req.headers.authorization?.startsWith("Bearer ")) return json(res, 401, { status: false, message: "No key" });
        if (b.currency !== "NGN") return json(res, 400, { status: false, message: "NGN only" });
        if (tx.has(b.reference)) return json(res, 400, { status: false, message: "Duplicate Transaction Reference" }); // like Paystack
        tx.set(b.reference, { amount: b.amount, email: b.email, callback: b.callback_url, status: "ongoing" });
        return json(res, 200, { status: true, data: { authorization_url: `http://localhost:${port}/pay/${encodeURIComponent(b.reference)}`, access_code: "x", reference: b.reference } });
      }
      if (url.pathname.startsWith("/pay/")) {
        const ref = decodeURIComponent(url.pathname.slice(5));
        const t = tx.get(ref);
        if (!t) return json(res, 404, { status: false });
        const outcome = url.searchParams.get("outcome");
        if (outcome) {
          t.status = outcome;
          const sep = t.callback.includes("?") ? "&" : "?";
          res.writeHead(302, { Location: `${t.callback}${sep}trxref=${encodeURIComponent(ref)}&reference=${encodeURIComponent(ref)}` });
          return res.end();
        }
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        return res.end(`<h1>Fake Paystack</h1><p>${t.amount / 100} NGN for ${t.email}</p><a id="pay" href="?outcome=success">Pay</a> <a id="fail" href="?outcome=failed">Fail</a>`);
      }
      if (url.pathname.startsWith("/transaction/verify/")) {
        const ref = decodeURIComponent(url.pathname.split("/").pop() ?? "");
        const t = tx.get(ref);
        if (!t) return json(res, 404, { status: false, message: "Transaction reference not found" });
        return json(res, 200, { status: true, data: { status: t.status, reference: ref, amount: t.amount, currency: "NGN", channel: "card", paid_at: t.status === "success" ? new Date().toISOString() : null } });
      }
      json(res, 404, { status: false });
    });
  });
  return new Promise<http.Server>((resolve, reject) => server.once("error", reject).listen(port, () => resolve(server)));
}
