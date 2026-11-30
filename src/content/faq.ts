/** Store FAQ (also used for the FAQPage JSON-LD). */
export const FAQ: { group: string; items: { q: string; a: string }[] }[] = [
  {
    group: "Orders & delivery",
    items: [
      { q: "Where do you deliver?", a: "Everywhere in Nigeria. Lagos orders arrive in 1–2 working days; Abuja and the South-West in 2–4; other states in 3–6." },
      { q: "How much is delivery?", a: "Lagos delivery is ₦3,000–₦3,500 and complimentary on orders over ₦50,000. Fees for other areas are shown at checkout before you pay." },
      { q: "How do I track my order?", a: "Use the link in your confirmation email, visit Track an order with your order number and email, or sign in to your account." },
      { q: "Can I send a gift?", a: "Yes. Add a handwritten note at checkout and we'll include it. Prices are never shown in the parcel." },
    ],
  },
  {
    group: "Payment",
    items: [
      { q: "How can I pay?", a: "Securely through Paystack by card, bank transfer or USSD, in Naira. We never see or store your card details." },
      { q: "My payment failed. What now?", a: "Your items are held for 60 minutes. Open your order from the confirmation page, your account or Track an order and choose Complete payment." },
      { q: "Do you offer cash on delivery?", a: "Not at the moment. Paying online lets us hold your items and send them the same or next working day." },
    ],
  },
  {
    group: "Products & skin",
    items: [
      { q: "Are your products safe for dark skin?", a: "They're made for it. Every formula is chosen for melanin-rich skin first, with no hydroquinone, mercury or steroids." },
      { q: "Which products should I start with?", a: "Take our two-minute skin quiz. It builds a simple routine around your skin type and what you'd like to change." },
      { q: "Can I use these during pregnancy?", a: "Please check with your doctor first, especially for retinal and other retinoids. Our team can share full ingredient lists on request." },
      { q: "How soon will I see results?", a: "Most people notice softer, more comfortable skin within days and a more even tone in 4–8 weeks of daily use with sunscreen." },
    ],
  },
  {
    group: "Returns",
    items: [
      { q: "What is your returns policy?", a: "Unopened items can be returned within 14 days of delivery. If anything arrives damaged, tell us within 48 hours and we'll replace it." },
    ],
  },
];
