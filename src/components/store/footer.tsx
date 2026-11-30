import Link from "next/link";
import { Monogram, Wordmark } from "@/components/brand/logo";
import { CookieSettingsLink } from "@/components/shared/consent";
import { siteConfig } from "@/lib/site";
import { NewsletterForm } from "@/features/growth/components/newsletter-form";

const COLUMNS = [
  {
    title: "Shop",
    links: [
      ["/shop", "Shop all"],
      ["/shop?sort=bestsellers", "Bestsellers"],
      ["/concerns", "Shop by concern"],
      ["/rituals", "Rituals"],
      ["/quiz", "Find your ritual"],
    ],
  },
  {
    title: "Care",
    links: [
      ["/track", "Track an order"],
      ["/shipping", "Delivery"],
      ["/returns", "Returns"],
      ["/faq", "FAQ"],
      ["/contact", "Contact us"],
    ],
  },
  {
    title: "House",
    links: [
      ["/about", "Our story"],
      ["/journal", "Journal"],
      ["/account", "My account"],
      ["/privacy", "Privacy"],
      ["/terms", "Terms"],
    ],
  },
] as const;

export function Footer() {
  return (
    <footer className="mt-24 bg-espresso pb-safe text-ivory md:mt-32">
      <div className="container-page grid gap-14 py-16 md:grid-cols-[1.3fr_2fr] md:py-20">
        <div>
          <Monogram className="w-12 text-ivory" />
          <p className="mt-8 max-w-sm font-serif text-[34px] leading-[1.05] font-light">Letters on skin, light and the quiet rituals in between.</p>
          <p className="mt-4 max-w-sm text-[14px] text-ivory/70">Join for launches, skin notes and 10% off your first order.</p>
          <NewsletterForm tone="dark" className="mt-6 max-w-sm" />
        </div>
        <div className="grid grid-cols-2 gap-10 sm:grid-cols-3">
          {COLUMNS.map((c) => (
            <div key={c.title}>
              <p className="text-[11px] tracking-[0.28em] text-ivory/60 uppercase">{c.title}</p>
              <ul className="mt-5 space-y-3 text-[15px]">
                {c.links.map(([href, label]) => (
                  <li key={href}>
                    <Link href={href} className="link-underline text-ivory/90 hover:text-ivory">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="container-page">
        <Wordmark drop={false} className="flex w-full justify-center overflow-hidden text-center text-[clamp(3rem,15vw,12rem)] text-ivory opacity-[0.08]" />
      </div>
      <div className="container-page flex flex-col gap-4 border-t border-ivory/10 py-6 text-[12px] text-ivory/60 md:flex-row md:items-center md:justify-between">
        <p>
          © {siteConfig.name} · Lagos, Nigeria · Payments secured by Paystack
        </p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <a href={siteConfig.instagram} target="_blank" rel="noopener noreferrer" className="hover:text-ivory">
            Instagram
          </a>
          <CookieSettingsLink className="hover:text-ivory" />
          <span>
            Made with love by{" "}
            <a href="https://kylva.com" target="_blank" rel="noopener noreferrer" className="text-ivory underline decoration-gold underline-offset-4">
              Kylva
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
