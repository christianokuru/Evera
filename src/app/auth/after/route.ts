import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { getAuth } from "@/features/auth/auth";
import { isAdminSession } from "@/features/auth/session";
import { safeNext } from "@/lib/validation";

/** After sign-in / email verification: the admin lands on /admin, customers on their safe `next` or /account. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const h = await headers();
  const session = await getAuth().api.getSession({ headers: h });
  const base = process.env.NEXT_PUBLIC_APP_URL ?? url.origin;
  if (!session) return NextResponse.redirect(new URL("/sign-in", base));
  const dest = isAdminSession(session) ? "/admin" : safeNext(url.searchParams.get("next"), "/account");
  return NextResponse.redirect(new URL(dest, base));
}
