import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { InfoPage } from "@/components/store/info-page";
import { getSettings } from "@/features/catalogue/repository";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = { title: "Contact us", description: "Questions about your skin or an order? Reach the Evéra team by email or WhatsApp.", alternates: { canonical: "/contact" } };

async function WhatsApp() {
  await connection();
  const { whatsappNumber } = await getSettings();
  if (!whatsappNumber) return null;
  return (
    <li>
      WhatsApp: <a href={`https://wa.me/${whatsappNumber}`} target="_blank" rel="noopener noreferrer">+{whatsappNumber}</a> (Monday to Saturday, 9am to 6pm)
    </li>
  );
}

export default function ContactPage() {
  return (
    <InfoPage slug="contact" name="Contact" eyebrow="We're here" title={<>Let&rsquo;s <em>talk skin.</em></>} lede="Questions about your routine or an order? We usually reply within a working day.">
      <ul>
        <li>
          Email: <a href={`mailto:${siteConfig.email}`}>{siteConfig.email}</a>
        </li>
        <Suspense fallback={null}>
          <WhatsApp />
        </Suspense>
        <li>
          Instagram: <a href={siteConfig.instagram} target="_blank" rel="noopener noreferrer">@evera.skin</a>
        </li>
      </ul>
      <p>
        Following an order? <Link href="/track">Track it here</Link>. Not sure where to start? <Link href="/quiz">Take the skin quiz</Link>.
      </p>
    </InfoPage>
  );
}
