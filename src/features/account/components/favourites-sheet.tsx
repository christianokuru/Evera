import "server-only";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Heart } from "lucide-react";
import { Sheet } from "@/components/shared/sheet";
import { Price } from "@/components/store/bits";
import { buttonVariants } from "@/components/ui/button";
import { getProductCardsByIds } from "@/features/catalogue/repository";
import { favouriteIds } from "../repository";
import { getCustomer } from "../session";
import { FavouriteButton } from "./favourite-button";

/** The heart in the header; opens saved products as a sheet (the /account/favourites page still exists). */
export async function FavouritesSheet({ className }: { className: string }) {
  await connection(); // request time only: no database during the build
  const me = await getCustomer();
  const products = me ? await getProductCardsByIds(await favouriteIds(me.id)) : [];

  return (
    <Sheet
      name="favourites"
      href="/account/favourites"
      title="Favourites"
      testId="favourites"
      triggerLabel="Favourites"
      triggerClassName={className}
      trigger={<Heart className="size-[19px]" strokeWidth={1.4} />}
      footer={
        products.length ? (
          <Link href="/account/favourites" className={`${buttonVariants({ variant: "outline" })} w-full`}>
            View all favourites
          </Link>
        ) : null
      }
    >
      {!me ? (
        <Empty title={<>Keep what you <em>love</em></>} body="Sign in to save products and find them here on any device.">
          <Link href="/sign-in?next=/account/favourites" className={buttonVariants({ size: "sm" })}>
            Sign in
          </Link>
          <Link href="/sign-up" className={buttonVariants({ size: "sm", variant: "outline" })}>
            Create account
          </Link>
        </Empty>
      ) : !products.length ? (
        <Empty title={<>Nothing saved <em>yet</em></>} body="Tap the heart on any product to keep it here.">
          <Link href="/shop" className={buttonVariants({ size: "sm" })}>
            Discover the collection
          </Link>
        </Empty>
      ) : (
        <ul className="border-t border-line">
          {products.map((p) => (
            <li key={p.id} className="flex items-center gap-4 border-b border-line py-4">
              <Link href={`/product/${p.slug}`} className="relative aspect-[4/5] w-20 shrink-0 overflow-hidden rounded-[16px] bg-mist">
                {p.image ? <Image src={p.image.url} alt={p.image.alt} fill sizes="80px" className="object-cover" /> : null}
              </Link>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <Link href={`/product/${p.slug}`} className="font-serif text-[19px] leading-tight hover:text-taupe">
                  {p.name}
                </Link>
                {p.tagline ? <p className="line-clamp-1 text-[12px] text-taupe">{p.tagline}</p> : null}
                <Price kobo={p.fromKobo} compareAtKobo={p.compareAtKobo} from={p.variantCount > 1} className="text-[14px]" />
                {p.totalStock <= 0 ? <p className="text-[12px] text-sale">Sold out</p> : null}
              </div>
              <FavouriteButton productId={p.id} initial signedIn />
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}

function Empty({ title, body, children }: { title: React.ReactNode; body: string; children: React.ReactNode }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 pb-10 text-center">
      <p className="font-serif text-[26px] leading-tight font-light">{title}</p>
      <p className="max-w-[30ch] text-[14px] text-taupe">{body}</p>
      <div className="mt-2 flex flex-wrap justify-center gap-3">{children}</div>
    </div>
  );
}
