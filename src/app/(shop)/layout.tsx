import { connection } from "next/server";
import { Suspense } from "react";
import { AnnouncementBar, AnnouncementFallback } from "@/components/store/announcement-bar";
import { ScrollReveal } from "@/components/shared/scroll-reveal";
import { Footer } from "@/components/store/footer";
import { Header } from "@/components/store/header";
import { WhatsAppButton } from "@/components/store/whatsapp-button";
import { getSettings } from "@/features/catalogue/repository";

async function WhatsApp() {
  await connection();
  const { whatsappNumber } = await getSettings();
  return whatsappNumber ? <WhatsAppButton number={whatsappNumber} /> : null;
}

export default function ShopLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <a href="#main" className="sr-only z-50 rounded-full bg-espresso px-5 py-2 text-ivory focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>
      <Suspense fallback={<AnnouncementFallback />}>
        <AnnouncementBar />
      </Suspense>
      <Header />
      <main id="main" className="flex flex-1 flex-col">
        {children}
      </main>
      <Footer />
      <Suspense fallback={null}>
        <ScrollReveal />
      </Suspense>
      <Suspense fallback={null}>
        <WhatsApp />
      </Suspense>
    </>
  );
}
