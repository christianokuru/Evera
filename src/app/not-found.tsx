import Link from "next/link";
import { Monogram, Wordmark } from "@/components/brand/logo";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-6 py-16 text-center">
      <div>
        <Link href="/" aria-label="Evéra home">
          <Wordmark className="text-[22px]" />
        </Link>
        <Monogram className="mx-auto mt-14 block w-12" />
        <p className="eyebrow mt-8">404</p>
        <h1 className="display-lg mt-4">
          This page has <em>slipped away.</em>
        </h1>
        <p className="lede mx-auto mt-5 max-w-md">It may have moved, or the link may be mistyped. Let&rsquo;s get you back to something beautiful.</p>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <Link href="/shop" className={buttonVariants({ size: "lg" })}>
            Shop the collection
          </Link>
          <Link href="/" className={buttonVariants({ size: "lg", variant: "outline" })}>
            Home
          </Link>
        </div>
      </div>
    </main>
  );
}
