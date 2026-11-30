/** Order status state machine shared by server and UI. Client-safe. */

export const ORDER_STATUSES = [
  "pending_payment",
  "confirmed",
  "preparing",
  "shipped",
  "delivered",
  "cancelled",
  "expired",
  "refunded",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: "Awaiting payment",
  confirmed: "Confirmed",
  preparing: "Preparing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  expired: "Expired",
  refunded: "Refunded",
};

export const PAID_STATUSES: readonly OrderStatus[] = ["confirmed", "preparing", "shipped", "delivered", "refunded"];

/** Statuses that count towards revenue. */
export const REVENUE_STATUSES: readonly OrderStatus[] = ["confirmed", "preparing", "shipped", "delivered"];

/** Orders the admin still has to send out. */
export const TO_SHIP_STATUSES: readonly OrderStatus[] = ["confirmed", "preparing"];

/** Allowed admin transitions. */
export const ALLOWED_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending_payment: ["cancelled"],
  confirmed: ["preparing", "shipped", "cancelled", "refunded"],
  preparing: ["shipped", "cancelled", "refunded"],
  shipped: ["delivered", "refunded"],
  delivered: ["refunded"],
  cancelled: [],
  expired: [],
  refunded: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus) {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

/** Customer-facing tracker steps. */
export const TRACKER_STEPS = ["confirmed", "preparing", "shipped", "delivered"] as const;

export function trackerIndex(status: OrderStatus) {
  return (TRACKER_STEPS as readonly string[]).indexOf(status);
}

export function isOrderStatus(v: string): v is OrderStatus {
  return (ORDER_STATUSES as readonly string[]).includes(v);
}

export type Tone = "neutral" | "warn" | "good" | "bad" | "info";

export function statusTone(status: OrderStatus): Tone {
  switch (status) {
    case "pending_payment":
      return "warn";
    case "confirmed":
    case "preparing":
    case "shipped":
      return "info";
    case "delivered":
      return "good";
    case "cancelled":
    case "expired":
    case "refunded":
      return "bad";
  }
}
