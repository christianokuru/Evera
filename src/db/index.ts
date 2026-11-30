import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

function createDb(connectionString: string) {
  // maxUses: 1 → a connection is never reused after it's released.
  return drizzle({ client: new Pool({ connectionString, maxUses: 1 }), schema, casing: "snake_case" });
}

export type Database = ReturnType<typeof createDb>;
export type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
/** Either the database or an open transaction. */
export type Conn = Database | Tx;

/**
 * One client per request, keyed by the request's ExecutionContext.
 * The only way the app reaches Neon: Worker → Hyperdrive → Neon (ARCHITECTURE.md §6).
 * Workers forbid sharing sockets between requests, so nothing is cached at module level.
 */
const perRequest = new WeakMap<object, Database>();

export function getDb(): Database {
  const { env, ctx } = getCloudflareContext();
  const key = ctx as object;
  let db = perRequest.get(key);
  if (!db) {
    db = createDb(env.HYPERDRIVE.connectionString);
    perRequest.set(key, db);
  }
  return db;
}
