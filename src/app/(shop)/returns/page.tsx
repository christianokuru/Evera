import type { Metadata } from "next";
import { InfoPage } from "@/components/store/info-page";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = { title: "Returns & refunds", description: "Return unopened Evéra products within 14 days. Damaged items replaced quickly.", alternates: { canonical: "/returns" } };

export default function ReturnsPage() {
  return (
    <InfoPage slug="returns" name="Returns" eyebrow="Order care" title={<>Returns, <em>simply.</em></>}>
      <h2>Unopened items</h2>
      <p>You can return unopened, unused products in their original packaging within 14 days of delivery. Email us with your order number and we&rsquo;ll arrange it. Refunds go back to your original payment method within 5–10 working days of receiving the return.</p>
      <h2>Opened items</h2>
      <p>For hygiene reasons we can&rsquo;t accept opened products. If something doesn&rsquo;t suit your skin, tell us: we&rsquo;d love to help you find what does.</p>
      <h2>Damaged or incorrect items</h2>
      <p>If anything arrives damaged or isn&rsquo;t what you ordered, email a photo within 48 hours of delivery and we&rsquo;ll send a replacement at no cost.</p>
      <h2>Get in touch</h2>
      <p>
        Email <a href={`mailto:${siteConfig.email}`}>{siteConfig.email}</a> with your order number.
      </p>
    </InfoPage>
  );
}
