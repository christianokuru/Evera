"use client";

import { usePathname } from "next/navigation";

/** Free wa.me chat link. On product pages it pre-fills the product name. */
export function WhatsAppButton({ number }: { number: string }) {
  const pathname = usePathname();
  const onAccount = pathname.startsWith("/account");
  const link = (text: string) => `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
  return (
    <a
      href={link("Hello Evéra, I'd love some help choosing for my skin.")}
      onClick={(e) => {
        // Product pages pre-fill the product name.
        const product = document.querySelector<HTMLElement>("[data-wa-product]")?.dataset.waProduct;
        if (product) e.currentTarget.href = link(`Hello Evéra, I have a question about ${product}.`);
      }}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      data-testid="whatsapp-button"
      className={`fixed right-4 z-40 grid size-13 place-items-center rounded-full bg-espresso text-ivory shadow-[var(--shadow-lift)] transition-transform hover:scale-105 ${
        onAccount ? "bottom-[calc(var(--safe-bottom)+5.25rem)] md:bottom-6" : "bottom-[calc(var(--safe-bottom)+1.25rem+var(--bottom-bar,0px))]"
      }`}
    >
      <svg viewBox="0 0 24 24" className="size-6" fill="currentColor" aria-hidden="true">
        <path d="M17.5 14.4c-.3-.1-1.8-.9-2-1-.3-.1-.5-.1-.7.1-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.4-1.5-.9-.8-1.5-1.8-1.6-2.1-.2-.3 0-.5.1-.6l.4-.5c.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.8-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.3zM12 21.8c-1.8 0-3.5-.5-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4c-1-1.6-1.5-3.4-1.5-5.2C2.2 6.6 6.6 2.2 12 2.2c2.6 0 5.1 1 6.9 2.9 1.8 1.8 2.9 4.3 2.9 6.9 0 5.4-4.4 9.8-9.8 9.8z" />
      </svg>
    </a>
  );
}
