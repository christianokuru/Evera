import { Badge } from "@/components/store/bits";
import { STATUS_LABEL, statusTone, type OrderStatus } from "@/lib/order-status";

const TONE = { neutral: "light", warn: "blush", good: "dark", bad: "light", info: "blush" } as const;

export function StatusBadge({ status }: { status: string }) {
  const s = status as OrderStatus;
  return <Badge tone={TONE[statusTone(s)]}>{STATUS_LABEL[s] ?? status}</Badge>;
}

