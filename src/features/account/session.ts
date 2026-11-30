import "server-only";
import { getSession, isAdminSession } from "@/features/auth/session";

/** The signed-in, verified customer, or null (pages render a sign-in prompt instead of redirecting mid-stream). */
export async function getCustomer() {
  const session = await getSession();
  if (!session?.user.emailVerified) return null;
  return { ...session.user, isAdmin: isAdminSession(session) };
}
