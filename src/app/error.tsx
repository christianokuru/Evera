"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Monogram } from "@/components/brand/logo";
import { Button, buttonVariants } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="grid min-h-[70dvh] place-items-center px-6 py-16 text-center">
      <div>
        <Monogram className="mx-auto w-12" />
        <h1 className="display-md mt-8">Something went quietly wrong.</h1>
        <p className="lede mx-auto mt-4 max-w-md">Please try again. If it keeps happening, your bag is saved and our team is here to help.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button onClick={reset}>Try again</Button>
          <Link href="/" className={buttonVariants({ variant: "outline" })}>
            Home
          </Link>
        </div>
        {error.digest ? <p className="mt-6 text-[12px] text-taupe">Reference: {error.digest}</p> : null}
      </div>
    </main>
  );
}
