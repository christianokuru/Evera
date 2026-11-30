// Sandbox-only helper. Cloud sandboxes block raw Postgres TCP (5432), so this
// listens on localhost:5433 and tunnels each connection to Neon over a secure
// WebSocket (port 443, through HTTPS_PROXY). Point local URLs at
// postgresql://USER:PASS@localhost:5433/DB?sslmode=disable&options=endpoint%3D<endpoint-id>
// Usage: node --env-file=.env.local scripts/pg-ws-bridge.mjs
// Never used in production (the Worker reaches Neon through Hyperdrive).
import net from "node:net";
import WebSocket from "ws";
import { HttpsProxyAgent } from "https-proxy-agent";

const target = process.env.NEON_BRIDGE_HOST; // e.g. ep-xxx.region.aws.neon.tech
if (!target) throw new Error("NEON_BRIDGE_HOST is not set");
const port = Number(process.env.NEON_BRIDGE_PORT ?? 5433);
const agent = process.env.HTTPS_PROXY ? new HttpsProxyAgent(process.env.HTTPS_PROXY) : undefined;

net
  .createServer((socket) => {
    const ws = new WebSocket(`wss://${target}/v2?address=${target}:5432`, { agent });
    ws.binaryType = "nodebuffer";
    const pending = [];
    socket.on("data", (d) => (ws.readyState === WebSocket.OPEN ? ws.send(d) : pending.push(d)));
    ws.on("open", () => pending.splice(0).forEach((d) => ws.send(d)));
    ws.on("message", (d) => socket.write(d));
    const close = () => { socket.destroy(); ws.terminate(); };
    ws.on("close", close); ws.on("error", close);
    socket.on("close", close); socket.on("error", close);
  })
  .listen(port, "127.0.0.1", () => console.log(`pg-ws-bridge on 127.0.0.1:${port} -> ${target}`));
