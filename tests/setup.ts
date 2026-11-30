import { vi } from "vitest";

// Next.js request APIs are not available in plain Node tests.
vi.mock("next/cache", () => ({ revalidateTag: () => {}, updateTag: () => {}, refresh: () => {}, cacheTag: () => {}, cacheLife: () => {} }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "cf-connecting-ip": "203.0.113.9" }), cookies: async () => ({ get: () => undefined, set: () => {} }) }));
vi.mock("next/server", () => ({ connection: async () => {} }));
// Quiet email logs.
vi.spyOn(console, "info").mockImplementation(() => {});
