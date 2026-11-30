import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { cache } from "react";

import * as schema from "./schema";

/**
 * Database client for the current request.
 *
 * The Worker connects to Neon through Cloudflare Hyperdrive (`HYPERDRIVE` binding).
 * Workers cannot share connections between requests, so a new pool is made per
 * request (React `cache`) and each connection is used once (`maxUses: 1`).
 * Locally, the binding points at the Neon dev branch
 * (CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE in .env.local).
 */
export const getDb = cache(() => {
	const { env } = getCloudflareContext();
	const pool = new Pool({
		connectionString: env.HYPERDRIVE.connectionString,
		maxUses: 1,
	});
	return drizzle({ client: pool, schema });
});

export type Database = ReturnType<typeof getDb>;
