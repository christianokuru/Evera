import type { Metadata } from "next";
import { InfoPage } from "@/components/store/info-page";

export const metadata: Metadata = { title: "Terms of sale", description: "The terms that apply when you shop with Evéra.", alternates: { canonical: "/terms" } };

export default function TermsPage() {
  return (
    <InfoPage slug="terms" name="Terms" eyebrow="Last updated 30 November 2026" title="Terms of sale">
      <h2>Orders</h2>
      <p>When you place an order, we hold your items for 60 minutes while you pay. Your order is confirmed once Paystack confirms the payment. If an item becomes unavailable after you pay, we&rsquo;ll refund it in full.</p>
      <h2>Prices</h2>
      <p>Prices are in Nigerian Naira and include VAT where applicable. Delivery fees are shown at checkout before you pay. Codes can&rsquo;t be combined; one discount applies per order.</p>
      <h2>Referral and welcome codes</h2>
      <p>Welcome and referral codes apply to a first order only, once per person. You can&rsquo;t use your own referral code. We may cancel codes used in breach of these terms.</p>
      <h2>Using our products</h2>
      <p>Always read the directions and patch test before first use. Stop using a product if irritation occurs. Our products are cosmetics and are not intended to diagnose or treat medical conditions.</p>
      <h2>Liability</h2>
      <p>Nothing in these terms limits your rights under Nigerian consumer protection law.</p>
    </InfoPage>
  );
}
