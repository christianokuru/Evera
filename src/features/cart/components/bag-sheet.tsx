import "server-only";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { ShoppingBag } from "lucide-react";
import { Sheet } from "@/components/shared/sheet";
import { buttonVariants } from "@/components/ui/button";
import { getFreeDeliveryFrom } from "@/features/catalogue/service";
import { formatNaira } from "@/lib/money";
import { cartCount, cartSubtotal, getCurrentCartLines } from "../service";
import { CartLineControls } from "./cart-line-controls";
import { FreeDeliveryBar } from "./free-delivery-bar";

/** The bag icon in the header; opens the bag as a sheet (the /cart page still exists). */
export async function BagSheet({ className }: { className: string }) {
  await connection(); // request time only: no database during the build
  const [lines, freeFrom] = await Promise.all([getCurrentCartLines(), getFreeDeliveryFrom()]);
  const count = cartCount(lines);
  const subtotal = cartSubtotal(lines);
  const blocked = lines.some((l) => !l.available);

  return (
    <Sheet
      name="bag"
      href="/cart"
      title="Your bag"
      testId="bag"
      triggerLabel={`Bag, ${count} ${count === 1 ? "item" : "items"}`}
      triggerClassName={className}
      trigger={
        <>
          <ShoppingBag className="size-[19px]" strokeWidth={1.4} />
          {count > 0 ? (
            <span data-testid="bag-count" className="absolute top-1.5 right-1 grid min-w-[18px] place-items-center rounded-full bg-espresso px-1 text-[10px] leading-[18px] text-ivory">
              {count > 99 ? "99+" : count}
            </span>
          ) : null}
        </>
      }
      footer={
        lines.length ? (
          <div className="flex flex-col gap-4">
            <FreeDeliveryBar subtotalKobo={subtotal} freeFromKobo={freeFrom} />
            <div className="flex items-baseline justify-between text-[15px]">
              <span>Subtotal</span>
              <span data-testid="sheet-subtotal">{formatNaira(subtotal)}</span>
            </div>
            {blocked ? (
              <p className="rounded-[16px] bg-blush p-3 text-[13px]">Please update the items marked above before checking out.</p>
            ) : (
              <Link href="/checkout" className={`${buttonVariants({ size: "lg" })} w-full`} data-testid="sheet-checkout">
                Checkout · {formatNaira(subtotal)}
              </Link>
            )}
            <p className="text-center text-[12px] text-taupe">
              Delivery and codes at checkout ·{" "}
              <Link href="/cart" className="underline decoration-gold underline-offset-4">
                View full bag
              </Link>
            </p>
          </div>
        ) : null
      }
    >
      {lines.length ? (
        <ul className="border-t border-line">
          {lines.map((l) => {
            const href = l.kind === "variant" ? `/product/${l.productSlug}` : `/rituals/${l.bundleSlug}`;
            return (
              <li key={l.itemId} className="flex gap-4 border-b border-line py-5">
                <Link href={href} className="relative aspect-[4/5] w-20 shrink-0 overflow-hidden rounded-[16px] bg-mist">
                  {l.imageUrl ? <Image src={l.imageUrl} alt={l.name} fill sizes="80px" className="object-cover" /> : null}
                </Link>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex items-start justify-between gap-3">
                    <Link href={href} className="font-serif text-[19px] leading-tight hover:text-taupe">
                      {l.name}
                    </Link>
                    <span className="shrink-0 text-[14px]">{formatNaira(l.unitKobo * l.qty)}</span>
                  </div>
                  <p className="text-[12px] text-taupe">{l.size}</p>
                  {!l.available ? (
                    <p className="text-[12px] text-sale" role="alert">
                      {l.stock > 0 ? `Only ${l.stock} available. Please lower the quantity.` : "Sold out. Please remove it."}
                    </p>
                  ) : l.stock <= 5 ? (
                    <p className="text-[12px] text-sale">Only {l.stock} left</p>
                  ) : null}
                  <div className="mt-auto pt-2">
                    <CartLineControls itemId={l.itemId} qty={l.qty} max={l.stock} name={l.name} />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="flex h-full flex-col items-center justify-center gap-4 pb-10 text-center">
          <p className="font-serif text-[26px] leading-tight font-light">
            Your bag is <em>empty</em>
          </p>
          <p className="max-w-[28ch] text-[14px] text-taupe">Begin with our most-loved essentials, or let the skin quiz choose for you.</p>
          <div className="mt-2 flex flex-wrap justify-center gap-3">
            <Link href="/shop" className={buttonVariants({ size: "sm" })}>
              Shop the collection
            </Link>
            <Link href="/quiz" className={buttonVariants({ size: "sm", variant: "outline" })}>
              Skin quiz
            </Link>
          </div>
        </div>
      )}
    </Sheet>
  );
}
