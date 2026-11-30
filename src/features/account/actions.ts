"use server";

import { verifyPassword } from "better-auth/crypto";
import { refresh } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { getAuth } from "@/features/auth/auth";
import { getSession, isAdminEmail } from "@/features/auth/session";
import { addItems, CartError } from "@/features/cart/service";
import { NG_STATES } from "@/lib/ng-states";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";
import { nameSchema, phoneSchema } from "@/lib/validation";
import * as repo from "./repository";

export type AccountResult = { ok: true; message?: string; on?: boolean } | { ok: false; error: string };

async function me() {
  const session = await getSession();
  return session?.user.emailVerified ? session : null;
}

const SIGNED_OUT: AccountResult = { ok: false, error: "Please sign in again." };

function fail(err: unknown): AccountResult {
  if (err instanceof RateLimitError || err instanceof CartError) return { ok: false, error: err.message };
  if (err instanceof z.ZodError) return { ok: false, error: err.issues[0]?.message ?? "Check your details." };
  console.warn("[account]", err);
  return { ok: false, error: "Something went wrong. Please try again." };
}

/** Re-add a past order's items (each capped to today's stock). */
export async function buyAgain(orderNumber: string): Promise<AccountResult> {
  const session = await me();
  if (!session) return SIGNED_OUT;
  try {
    await enforceRateLimit("cart", 60, 60);
    const o = await repo.getMyOrder(session.user.id, session.user.email, String(orderNumber).slice(0, 24));
    if (!o) return { ok: false, error: "Order not found." };
    const items = await repo.buyAgainItems(o.id);
    let added = 0;
    for (const it of items) {
      try {
        await addItems([it], { userId: session.user.id, email: session.user.email });
        added++;
      } catch {
        /* sold out or retired: skip */
      }
    }
    refresh();
    if (!added) return { ok: false, error: "Those items are sold out right now." };
    return { ok: true, message: added === items.length ? "Added to your bag" : "Some items are sold out; the rest are in your bag" };
  } catch (err) {
    return fail(err);
  }
}

export async function quickReorder(variantId: number): Promise<AccountResult> {
  const session = await me();
  if (!session) return SIGNED_OUT;
  try {
    await enforceRateLimit("cart", 60, 60);
    await addItems([{ variantId: z.coerce.number().int().positive().parse(variantId), qty: 1 }], { userId: session.user.id, email: session.user.email });
    refresh();
    return { ok: true, message: "Added to your bag" };
  } catch (err) {
    return fail(err);
  }
}

export async function toggleFavourite(productId: number): Promise<AccountResult> {
  const session = await me();
  if (!session) return { ok: false, error: "Sign in to save favourites." };
  try {
    await enforceRateLimit("favourite", 60, 60);
    const on = await repo.toggleFavourite(session.user.id, z.coerce.number().int().positive().parse(productId));
    refresh();
    return { ok: true, on, message: on ? "Saved to favourites" : "Removed from favourites" };
  } catch (err) {
    return fail(err);
  }
}

const profileSchema = z.object({ name: nameSchema, phone: z.union([z.literal(""), phoneSchema]) });

export async function updateProfile(input: z.input<typeof profileSchema>): Promise<AccountResult> {
  const session = await me();
  if (!session) return SIGNED_OUT;
  try {
    await enforceRateLimit("profile", 20, 600);
    const d = profileSchema.parse(input);
    await getAuth().api.updateUser({ headers: await headers(), body: { name: d.name } });
    await repo.upsertProfile(session.user.id, { phone: d.phone || null });
    refresh();
    return { ok: true, message: "Profile saved" };
  } catch (err) {
    return fail(err);
  }
}

export async function setMarketingOptIn(optIn: boolean): Promise<AccountResult> {
  const session = await me();
  if (!session) return SIGNED_OUT;
  try {
    const value = z.boolean().parse(optIn);
    await repo.upsertProfile(session.user.id, { marketingOptIn: value });
    await repo.setSubscribed(session.user.email.toLowerCase(), value);
    refresh();
    return { ok: true, message: value ? "You'll hear about new launches and offers" : "You won't get marketing emails" };
  } catch (err) {
    return fail(err);
  }
}

const addressSchema = z.object({
  label: z.string().trim().min(1, "Give it a name, like Home.").max(30),
  recipient: nameSchema,
  phone: phoneSchema,
  line1: z.string().trim().min(5, "Enter your street address.").max(200),
  city: z.string().trim().min(2, "Enter your city or area.").max(80),
  state: z.enum(NG_STATES, { message: "Choose your state." }),
  zoneId: z.coerce.number({ message: "Choose your delivery area." }).int().positive("Choose your delivery area."),
});

export async function addAddress(input: z.input<typeof addressSchema>): Promise<AccountResult> {
  const session = await me();
  if (!session) return SIGNED_OUT;
  try {
    await enforceRateLimit("address", 20, 600);
    const d = addressSchema.parse(input);
    if (!(await repo.zoneExists(d.zoneId))) return { ok: false, error: "Choose your delivery area." };
    const count = await repo.countAddresses(session.user.id);
    if (count >= 10) return { ok: false, error: "You can save up to 10 addresses." };
    await repo.insertAddress(session.user.id, d, count === 0);
    refresh();
    return { ok: true, message: "Address saved" };
  } catch (err) {
    return fail(err);
  }
}

export async function deleteAddress(id: number): Promise<AccountResult> {
  const session = await me();
  if (!session) return SIGNED_OUT;
  await repo.deleteAddress(session.user.id, z.coerce.number().int().positive().parse(id));
  refresh();
  return { ok: true, message: "Address removed" };
}

export async function setDefaultAddress(id: number): Promise<AccountResult> {
  const session = await me();
  if (!session) return SIGNED_OUT;
  await repo.setDefaultAddress(session.user.id, z.coerce.number().int().positive().parse(id));
  refresh();
  return { ok: true, message: "Default address updated" };
}

/** NDPA/GDPR account deletion. Password required; the admin can't be deleted here. */
export async function deleteMyAccount(password: string): Promise<AccountResult> {
  const session = await me();
  if (!session) return SIGNED_OUT;
  try {
    await enforceRateLimit("delete-account", 5, 3600);
  } catch (err) {
    return fail(err);
  }
  if (isAdminEmail(session.user.email)) return { ok: false, error: "The store admin account can't be deleted here." };
  const hash = await repo.credentialHash(session.user.id);
  if (!hash || !(await verifyPassword({ hash, password: String(password ?? "").slice(0, 200) }))) return { ok: false, error: "That password isn't right." };
  await repo.deleteCustomer(session.user.id, session.user.email);
  return { ok: true, message: "Your account has been deleted." };
}
