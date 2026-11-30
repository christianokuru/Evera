import type { Metadata } from "next";
import { Monogram } from "@/components/brand/logo";

export const metadata: Metadata = { title: "You're offline", robots: { index: false } };

export default function OfflinePage() {
  return (
    <main className="grid min-h-dvh place-items-center px-6 text-center">
      <div>
        <Monogram className="mx-auto w-12" />
        <h1 className="display-md mt-8">You&rsquo;re offline</h1>
        <p className="lede mx-auto mt-4 max-w-sm">Check your connection and try again. Your bag is safe.</p>
      </div>
    </main>
  );
}
