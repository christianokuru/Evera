/**
 * Every test (Vitest + Playwright) runs on the Neon "dev" branch, never the live store.
 * Refuses to run without TEST_DATABASE_URL, or when it equals LIVE_DATABASE_URL.
 */
const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error('TEST_DATABASE_URL is not set. Tests only run on the "dev" database branch; see .env.example.');
if (process.env.LIVE_DATABASE_URL && url === process.env.LIVE_DATABASE_URL) throw new Error("TEST_DATABASE_URL points at the live database.");
process.env.DATABASE_URL = url;
process.env.ADMIN_EMAIL ??= "admin@evera.test";
delete process.env.RESEND_API_KEY; // emails are logged, never sent, during tests
