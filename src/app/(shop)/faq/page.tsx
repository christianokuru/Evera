import type { Metadata } from "next";
import { PageHeader } from "@/components/store/page-header";
import { FAQ } from "@/content/faq";
import { JsonLd } from "@/lib/json-ld";
import { aos } from "@/lib/aos";

export const metadata: Metadata = {
  title: "Frequently asked questions",
  description: "Delivery across Nigeria, payment with Paystack, returns, and choosing skincare for melanin-rich skin: your questions, answered.",
  alternates: { canonical: "/faq" },
};

export default function FaqPage() {
  return (
    <div className="container-page">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: FAQ.flatMap((g) => g.items).map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
        }}
      />
      <PageHeader
        crumbs={[
          { name: "Home", path: "/" },
          { name: "FAQ", path: "/faq" },
        ]}
        eyebrow="Help"
        title={
          <>
            Questions, <em>answered.</em>
          </>
        }
      />
      <div className="grid gap-14 md:grid-cols-[220px_1fr]">
        <nav aria-label="FAQ sections" className="hidden md:block">
          <ul className="sticky top-28 space-y-3 text-[13px] tracking-[0.14em] text-taupe uppercase">
            {FAQ.map((g) => (
              <li key={g.group}>
                <a href={`#${g.group.replace(/\W+/g, "-").toLowerCase()}`} className="hover:text-espresso">
                  {g.group}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex flex-col gap-14">
          {FAQ.map((g) => (
            <section key={g.group} id={g.group.replace(/\W+/g, "-").toLowerCase()} className="scroll-mt-28" {...aos()}>
              <h2 className="display-sm mb-4">{g.group}</h2>
              {g.items.map((f) => (
                <details key={f.q} className="group border-b border-line">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 font-serif text-[20px] [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <span className="text-[18px] font-light transition-transform group-open:rotate-45" aria-hidden="true">
                      +
                    </span>
                  </summary>
                  <p className="pb-5 text-[15px] text-taupe">{f.a}</p>
                </details>
              ))}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
