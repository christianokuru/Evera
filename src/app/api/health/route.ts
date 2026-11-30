import { sql } from "drizzle-orm";

import { getDb } from "@/db";

export const dynamic = "force-dynamic";

/** Simple check that the app can reach the database. */
export async function GET() {
	try {
		await getDb().execute(sql`select 1`);
		return Response.json({ ok: true, database: "up" });
	} catch {
		return Response.json({ ok: false, database: "down" }, { status: 503 });
	}
}
