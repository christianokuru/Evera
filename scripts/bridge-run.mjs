// Sandbox-only: run a command with the database URLs pointed at the local
// pg-ws-bridge (see pg-ws-bridge.mjs). Usage: node --env-file=.env.local scripts/bridge-run.mjs <cmd> [...args]
import { spawn } from "node:child_process";

const url = process.env.BRIDGE_DATABASE_URL;
if (!url) throw new Error("BRIDGE_DATABASE_URL is not set");
const [cmd, ...args] = process.argv.slice(2);
const child = spawn(cmd, args, {
  stdio: "inherit",
  env: {
    ...process.env,
    DATABASE_URL: url,
    TEST_DATABASE_URL: url,
    CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE: url,
  },
});
child.on("exit", (code) => process.exit(code ?? 1));
