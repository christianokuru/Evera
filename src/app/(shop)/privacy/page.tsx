import type { Metadata } from "next";
import Link from "next/link";
import { InfoPage } from "@/components/store/info-page";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy policy", description: "How Evéra collects, uses and protects your personal data, and your rights under the Nigeria Data Protection Act.", alternates: { canonical: "/privacy" } };

export default function PrivacyPage() {
  return (
    <InfoPage slug="privacy" name="Privacy" eyebrow="Last updated 30 November 2026" title="Privacy policy">
      <p>Your privacy matters to us. This policy explains what we collect, why, and the choices you have. We follow the Nigeria Data Protection Act 2023 (NDPA) and, where it applies, the GDPR.</p>
      <h2>What we collect</h2>
      <ul>
        <li>Order details: name, email, phone number, delivery address and what you bought.</li>
        <li>Account details if you create one: name, email, password (stored only as a secure hash), saved addresses and favourites.</li>
        <li>Skin quiz answers, if you take the quiz, to recommend products.</li>
        <li>Reviews you write, and your email if you join our newsletter or ask for a back-in-stock alert.</li>
      </ul>
      <h2>Payments</h2>
      <p>Payments are processed by Paystack. We never see or store your card details. Paystack shares only the payment result with us.</p>
      <h2>Cookies and analytics</h2>
      <p>
        We use essential cookies to keep your bag and sign-in working. With your consent, we use Google Analytics 4 and Microsoft Clarity (and, if enabled, Meta Pixel) to understand how the site is used. We also use Cloudflare Web
        Analytics, which does not use cookies or track you across sites. You can change your choice at any time from &ldquo;Cookie settings&rdquo; in the footer.
      </p>
      <h2>Who we share data with</h2>
      <p>Only the services that help us run the shop: Paystack (payments), our delivery couriers (name, phone and address), Resend (emails), Cloudflare (hosting) and Neon (database). We never sell your data.</p>
      <h2>How long we keep it</h2>
      <p>Order records are kept for as long as the law requires for accounting. Everything else is kept only while you have an account or until you ask us to delete it.</p>
      <h2>Your rights</h2>
      <ul>
        <li>Download a copy of your data from your account settings.</li>
        <li>Turn marketing emails on or off at any time.</li>
        <li>Delete your account from your account settings. Orders are kept anonymously for accounting.</li>
        <li>Ask us to correct anything, or complain to the Nigeria Data Protection Commission.</li>
      </ul>
      <p>
        Questions? Email <a href={`mailto:${siteConfig.email}`}>{siteConfig.email}</a> or manage your data in <Link href="/account/settings#privacy">your account</Link>.
      </p>
    </InfoPage>
  );
}
