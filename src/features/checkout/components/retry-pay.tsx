"use client";

import { useTransition } from "react";
import { toast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { retryPayment } from "../actions";

export function RetryPay({ number, email, label = "Try payment again" }: { number: string; email: string; label?: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await retryPayment(number, email);
          if (r.ok) window.location.assign(r.redirectUrl);
          else toast(r.error, "error");
        })
      }
    >
      {pending ? "Opening Paystack…" : label}
    </Button>
  );
}
