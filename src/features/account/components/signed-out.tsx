import Link from "next/link";
import { EmptyState } from "@/components/store/bits";
import { buttonVariants } from "@/components/ui/button";

export function SignedOut({ next = "/account" }: { next?: string }) {
  return (
    <EmptyState
      title="Please sign in"
      body="Sign in to see your orders, rewards and saved favourites."
      action={
        <div className="flex flex-wrap justify-center gap-3">
          <Link href={`/sign-in?next=${encodeURIComponent(next)}`} className={buttonVariants()}>
            Sign in
          </Link>
          <Link href="/sign-up" className={buttonVariants({ variant: "outline" })}>
            Create account
          </Link>
        </div>
      }
    />
  );
}
