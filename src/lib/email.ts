import "server-only";
import { formatNaira } from "./money";
import { siteConfig } from "./site";

/**
 * Resend REST via fetch. Without RESEND_API_KEY, emails (and their links) are
 * logged to the server console so every flow still works in development.
 */
export async function sendEmail(to: string, subject: string, html: string) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM ?? `${siteConfig.plainName} <onboarding@resend.dev>`;
  const text = stripHtml(html);
  if (!key) {
    console.info(`\n[email:dev] to=${to}\nsubject=${subject}\n${text}\n`);
    return { ok: true, dev: true };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], reply_to: siteConfig.email, subject, html, text }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.warn("[email] Resend error", res.status, await res.text().catch(() => ""));
    return { ok: res.ok, dev: false };
  } catch (err) {
    console.warn("[email] send failed", err);
    return { ok: false, dev: false };
  }
}

function stripHtml(html: string) {
  return html
    .replace(/<head>[\s\S]*?<\/head>/i, "")
    .replace(/<div style="display:none[^"]*">[\s\S]*?<\/div>/i, "")
    .replace(/<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/gi, "$2 ($1)")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/td>/gi, "  ")
    .replace(/<\/(p|h1|h2|tr|div)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&middot;/g, "·")
    .replace(/&rarr;/g, "→")
    .replace(/&times;/g, "×")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL ?? siteConfig.url).replace(/\/$/, "");

// Inline styles only: email clients ignore stylesheets.
const C = { espresso: "#2b2420", ivory: "#f7f3ee", cream: "#fbf8f4", blush: "#ead9cf", taupe: "#6b5e55", gold: "#b08d57", line: "#e6ddd3" };
const SERIF = "font-family:'Cormorant Garamond',Georgia,'Times New Roman',serif";
const SANS = "font-family:Jost,'Helvetica Neue',Helvetica,Arial,sans-serif";
const P = `margin:0 0 14px;${SANS};font-size:14px;line-height:1.7;color:${C.espresso}`;

const p = (html: string) => `<p style="${P}">${html}</p>`;
const box = (html: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px"><tr><td style="background:${C.ivory};border-radius:18px;padding:18px 20px">${html}</td></tr></table>`;
const code = (s: string) =>
  box(`<p style="margin:0;text-align:center;${SERIF};font-size:28px;letter-spacing:.18em;color:${C.espresso}">${esc(s)}</p>`);

export function layout(opts: { title: string; body: string; cta?: { label: string; url: string }; preview?: string; eyebrow?: string }) {
  const site = appUrl();
  const cta = opts.cta
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0 4px"><tr><td style="background:${C.espresso};border-radius:999px"><a href="${opts.cta.url}" style="display:inline-block;padding:14px 30px;${SANS};font-size:11px;letter-spacing:.22em;text-transform:uppercase;color:${C.ivory};text-decoration:none;border-radius:999px">${esc(opts.cta.label)}</a></td></tr></table>`
    : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(opts.title)}</title></head>
<body style="margin:0;padding:0;background:${C.ivory};color:${C.espresso}">
${opts.preview ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(opts.preview)}</div>` : ""}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.ivory}"><tr><td align="center" style="padding:32px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:540px">
<tr><td align="center" style="padding:0 0 22px"><p style="margin:0;${SERIF};font-size:30px;letter-spacing:.38em;color:${C.espresso}">EV&Eacute;RA</p><p style="margin:6px 0 0;${SANS};font-size:10px;letter-spacing:.32em;text-transform:uppercase;color:${C.taupe}">${esc(siteConfig.tagline)}</p></td></tr>
<tr><td style="background:${C.cream};border-radius:28px;padding:34px 30px 32px">
${opts.eyebrow ? `<p style="margin:0 0 10px;${SANS};font-size:10px;letter-spacing:.28em;text-transform:uppercase;color:${C.taupe}">${esc(opts.eyebrow)}</p>` : ""}
<h1 style="margin:0 0 16px;${SERIF};font-size:30px;line-height:1.1;font-weight:400;color:${C.espresso}">${opts.title}</h1>
${opts.body}
${cta}
</td></tr>
<tr><td align="center" style="padding:22px 12px 0;${SANS};font-size:11px;line-height:1.8;color:${C.taupe}">
With care, the ${esc(siteConfig.name)} team<br>
<a href="${site}" style="color:${C.taupe}">${site.replace(/^https?:\/\//, "")}</a> &middot; <a href="mailto:${siteConfig.email}" style="color:${C.taupe}">${siteConfig.email}</a>
</td></tr>
</table></td></tr></table></body></html>`;
}

export type OrderEmailData = {
  number: string;
  name: string;
  email: string;
  totalKobo: number;
  subtotalKobo: number;
  discountKobo: number;
  deliveryKobo: number;
  addressLine: string;
  city: string;
  state: string;
  phone: string;
  etaText: string | null;
  tracking: string | null;
  couponCode: string | null;
  giftNote: string | null;
  userId: string | null;
  items: { name: string; size: string; qty: number; unitKobo: number }[];
};

function itemsTable(o: OrderEmailData) {
  const row = (l: string, r: string, strong = false) =>
    `<tr><td style="padding:6px 0;${SANS};font-size:13px;color:${C.espresso}${strong ? ";font-weight:500" : ""}">${l}</td><td align="right" style="padding:6px 0;${SANS};font-size:13px;color:${C.espresso}${strong ? ";font-weight:500" : ""}">${r}</td></tr>`;
  const lines = o.items.map((i) => row(`${esc(i.name)} <span style="color:${C.taupe}">${esc(i.size)} &times; ${i.qty}</span>`, formatNaira(i.unitKobo * i.qty))).join("");
  return box(
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${lines}
<tr><td colspan="2" style="border-top:1px solid ${C.line};padding-top:6px"></td></tr>
${row("Subtotal", formatNaira(o.subtotalKobo))}
${o.discountKobo ? row(`Discount${o.couponCode ? ` (${esc(o.couponCode)})` : ""}`, `&minus;${formatNaira(o.discountKobo)}`) : ""}
${row("Delivery", o.deliveryKobo ? formatNaira(o.deliveryKobo) : "Complimentary")}
${row("Total", formatNaira(o.totalKobo), true)}</table>`,
  );
}

const orderLink = (o: { number: string; email: string; userId: string | null }) =>
  o.userId
    ? `${appUrl()}/account/orders/${encodeURIComponent(o.number)}`
    : `${appUrl()}/track?number=${encodeURIComponent(o.number)}&email=${encodeURIComponent(o.email)}`;

const first = (name: string) => esc(name.trim().split(/\s+/)[0] ?? "");

export const emails = {
  verify: (to: string, url: string) =>
    sendEmail(
      to,
      `Confirm your email · ${siteConfig.plainName}`,
      layout({
        title: "Confirm your email",
        preview: "One tap to finish creating your account.",
        body: p("Welcome to Evéra. Confirm your email to finish creating your account. This link is valid for 24 hours."),
        cta: { label: "Confirm email", url },
      }),
    ),

  resetPassword: (to: string, url: string) =>
    sendEmail(
      to,
      `Reset your password · ${siteConfig.plainName}`,
      layout({
        title: "Reset your password",
        body: p("Someone asked to reset the password for this email. If it was you, choose a new one below. The link is valid for one hour.") + p(`<span style="color:${C.taupe}">If it wasn't you, you can ignore this email.</span>`),
        cta: { label: "Choose a new password", url },
      }),
    ),

  orderConfirmed: (o: OrderEmailData) =>
    sendEmail(
      o.email,
      `Order ${o.number} confirmed · ${siteConfig.plainName}`,
      layout({
        eyebrow: `Order ${o.number}`,
        title: `Thank you, ${first(o.name)}.`,
        preview: "Your payment is in and your order is being prepared.",
        body:
          p(`Your payment is in. We're preparing your order with care${o.etaText ? ` and it should reach you <strong>${esc(o.etaText)}</strong>` : ""}.`) +
          itemsTable(o) +
          p(`<span style="color:${C.taupe}">Delivering to</span><br>${esc(o.name)}, ${esc(o.phone)}<br>${esc(o.addressLine)}, ${esc(o.city)}, ${esc(o.state)}`),
        cta: { label: "Track your order", url: orderLink(o) },
      }),
    ),

  adminNewOrder: (to: string, o: OrderEmailData, url: string) =>
    sendEmail(
      to,
      `New order ${o.number} · ${formatNaira(o.totalKobo)}`,
      layout({
        eyebrow: "New order",
        title: `${o.number} · ${formatNaira(o.totalKobo)}`,
        body:
          p(`${esc(o.name)} · ${esc(o.phone)} · ${esc(o.email)}<br>${esc(o.addressLine)}, ${esc(o.city)}, ${esc(o.state)}`) +
          (o.giftNote ? p(`<strong>Gift note:</strong> ${esc(o.giftNote)}`) : "") +
          itemsTable(o),
        cta: { label: "Open order", url },
      }),
    ),

  statusUpdate: (o: OrderEmailData, status: "preparing" | "shipped" | "delivered" | "cancelled" | "refunded") => {
    const copy = {
      preparing: ["Your order is being prepared", "We're wrapping your order by hand. We'll let you know the moment it ships."],
      shipped: ["Your order is on its way", `Your parcel has left our studio${o.tracking ? `. Courier and tracking: <strong>${esc(o.tracking)}</strong>` : ""}.`],
      delivered: ["Delivered. Enjoy the ritual", "Your order has arrived. We'd love to hear how your skin feels in a few weeks."],
      cancelled: ["Your order was cancelled", "If you paid, your refund is on its way. Reply to this email if anything looks wrong."],
      refunded: ["Your refund is on its way", "It can take a few working days to appear in your account."],
    }[status];
    return sendEmail(
      o.email,
      `${copy[0]} · ${o.number}`,
      layout({ eyebrow: `Order ${o.number}`, title: copy[0], body: p(copy[1]) + itemsTable(o), cta: { label: "View order", url: orderLink(o) } }),
    );
  },

  paymentProblem: (to: string, orderNumber: string, reason: string, url: string) =>
    sendEmail(
      to,
      `Payment problem on ${orderNumber}`,
      layout({ eyebrow: "Needs attention", title: `Payment problem on ${esc(orderNumber)}`, body: p(esc(reason)), cta: { label: "Open order", url } }),
    ),

  referralReward: (to: string, couponCode: string, amountLabel: string) =>
    sendEmail(
      to,
      `A thank-you from ${siteConfig.plainName}: ${amountLabel} off`,
      layout({
        eyebrow: "Rewards",
        title: "A friend just placed their first order",
        body: p(`Thank you for sharing Evéra. Here is ${amountLabel} off your next order. It's yours alone and works once.`) + code(couponCode),
        cta: { label: "Shop now", url: `${appUrl()}/shop` },
      }),
    ),

  welcome: (to: string, couponCode: string) =>
    sendEmail(
      to,
      `Welcome to ${siteConfig.plainName}: 10% off your first order`,
      layout({
        eyebrow: "Welcome",
        title: "Your skin's quiet luxury begins here",
        preview: "Your 10% welcome code is inside.",
        body: p("Thank you for joining us. Enjoy 10% off your first order with this code:") + code(couponCode),
        cta: { label: "Discover the collection", url: `${appUrl()}/shop` },
      }),
    ),

  backInStock: (to: string, productName: string, url: string) =>
    sendEmail(
      to,
      `${productName} is back`,
      layout({ eyebrow: "Back in stock", title: `${esc(productName)} is back`, body: p("You asked us to tell you. It's back on the shelf now, but quantities are small."), cta: { label: "Shop it now", url } }),
    ),

  abandonedBag: (to: string, items: { name: string; size: string }[], reminder: 1 | 2) =>
    sendEmail(
      to,
      reminder === 1 ? "You left something beautiful behind" : "Your bag is still waiting",
      layout({
        eyebrow: "Your bag",
        title: reminder === 1 ? "You left something beautiful behind" : "Still thinking it over?",
        body:
          p(reminder === 1 ? "We saved your bag for you:" : "Your bag is still here. Small batches sell out, so we didn't want you to miss these:") +
          box(items.map((i) => `${esc(i.name)} <span style="color:${C.taupe}">${esc(i.size)}</span>`).join("<br>")),
        cta: { label: "Return to your bag", url: `${appUrl()}/cart` },
      }),
    ),

  runningLow: (to: string, name: string, productName: string, url: string) =>
    sendEmail(
      to,
      `Running low on ${productName}?`,
      layout({
        eyebrow: "Reorder",
        title: `Running low on ${esc(productName)}?`,
        body: p(`Hi ${first(name)}, by now your ${esc(productName)} is probably nearly finished. Keep your ritual going without a gap.`),
        cta: { label: "Reorder", url },
      }),
    ),

  reviewPrompt: (to: string, name: string, productName: string, url: string) =>
    sendEmail(
      to,
      `How is ${productName} treating your skin?`,
      layout({
        eyebrow: "Your thoughts",
        title: `How is ${esc(productName)} treating your skin?`,
        body: p(`Hi ${first(name)}, a short review helps other women with skin like yours choose well. It takes a minute.`),
        cta: { label: "Write a review", url },
      }),
    ),

  quizResults: (to: string, url: string) =>
    sendEmail(
      to,
      "Your Evéra skin ritual",
      layout({ eyebrow: "Skin quiz", title: "Your ritual, saved", body: p("Here is the routine we chose for your skin. Come back to it any time."), cta: { label: "See my ritual", url } }),
    ),
};
