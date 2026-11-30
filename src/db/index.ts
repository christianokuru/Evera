import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { cache } from "react";
import * as schema from "./schema";

/**
 * The only way the app reaches Neon: Worker → Hyperdrive → Neon (ARCHITECTURE.md §6).
 * A Worker can't reuse a connection across requests, so a client is created per
 * request (memoised for that request by React `cache`).
 */
export const getDb = cache(() => {
  const { env } = getCloudflareContext();
  const pool = new Pool({ connectionString: env.HYPERDRIVE.connectionString, maxUses: 1 });
  return drizzle({ client: pool, schema, casing: "snake_case" });
});

export type Database = ReturnType<typeof getDb>;
export type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
/** Either the database or an open transaction. */
export type Conn = Database | Tx;
