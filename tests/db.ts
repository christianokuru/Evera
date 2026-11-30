/**
 * Test double for "@/db": the same Drizzle API on node-postgres, connected to
 * TEST_DATABASE_URL (the Neon dev branch) instead of the Worker's Hyperdrive binding.
 */
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "@/db/schema";

const pool = new Pool({ connectionString: process.env.TEST_DATABASE_URL, max: 8 });
const db = drizzle({ client: pool, schema, casing: "snake_case" });

export const getDb = () => db;
export type Database = typeof db;
export type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
export type Conn = Database | Tx;
export const closeTestDb = () => pool.end();
