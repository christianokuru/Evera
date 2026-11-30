import { formatNaira } from "@/lib/money";

/** Progress towards complimentary delivery. */
export function FreeDeliveryBar({ subtotalKobo, freeFromKobo }: { subtotalKobo: number; freeFromKobo: number | null }) {
  if (!freeFromKobo) return null;
  const left = freeFromKobo - subtotalKobo;
  const pct = Math.min(100, Math.round((subtotalKobo / freeFromKobo) * 100));
  return (
    <div className="rounded-[20px] bg-cream p-5" data-testid="free-delivery">
      <p className="text-[14px]">
        {left > 0 ? (
          <>
            You&rsquo;re <strong>{formatNaira(left)}</strong> away from complimentary delivery in Lagos.
          </>
        ) : (
          <>Your delivery in Lagos is on us.</>
        )}
      </p>
      <div className="mt-3 h-[3px] overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Progress to complimentary delivery">
        <div className="h-full rounded-full bg-gold transition-[width] duration-700" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
