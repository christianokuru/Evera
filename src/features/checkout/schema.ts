import { z } from "zod";
import { NG_STATES } from "@/lib/ng-states";
import { emailSchema, nameSchema, phoneSchema } from "@/lib/validation";

/** Checkout inputs (shared by the server action and the form). */

export const quoteInputSchema = z.object({
  zoneId: z.coerce.number().int().positive().nullable().optional(),
  code: z.string().trim().max(40).optional().nullable(),
  email: z.string().trim().max(254).optional().nullable(),
});

export const placeOrderSchema = z.object({
  email: emailSchema,
  phone: phoneSchema,
  name: nameSchema,
  zoneId: z.coerce.number({ message: "Choose your delivery area." }).int().positive("Choose your delivery area."),
  addressLine: z.string().trim().min(5, "Enter your street address.").max(200),
  city: z.string().trim().min(2, "Enter your city or area.").max(80),
  state: z.enum(NG_STATES, { message: "Choose your state." }),
  notes: z.string().trim().max(300).optional().nullable(),
  giftNote: z.string().trim().max(240).optional().nullable(),
  code: z.string().trim().max(40).optional().nullable(),
  saveAddress: z.boolean().optional(),
});

export type PlaceOrderInput = z.input<typeof placeOrderSchema>;
