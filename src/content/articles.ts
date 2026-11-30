/** Journal articles: genuinely useful guides that target what Nigerian shoppers search. */

export type Block = { h2: string } | { h3: string } | { p: string } | { ul: string[] } | { ol: string[] } | { tip: string };

export type Article = {
  slug: string;
  title: string;
  description: string;
  excerpt: string;
  image: string;
  imageAlt: string;
  published: string; // ISO date
  readMinutes: number;
  keywords: string[];
  related: string[]; // product slugs
  body: Block[];
  faq: { q: string; a: string }[];
};

export const articles: Article[] = [
  {
    slug: "fade-dark-spots-melanin-rich-skin",
    title: "How to fade dark spots on melanin-rich skin, safely",
    description:
      "A clear guide to hyperpigmentation on dark skin: why marks linger, which ingredients actually work, and a simple routine you can start in Lagos today.",
    excerpt: "Why marks linger on deeper skin, which ingredients really work, and the routine that keeps them from coming back.",
    image: "/images/portrait-tan-profile.webp",
    imageAlt: "Profile of a woman with glowing deep brown skin against a warm tan background",
    published: "2026-10-14",
    readMinutes: 6,
    keywords: ["dark spots on dark skin", "hyperpigmentation Nigeria", "how to remove dark spots", "post-inflammatory hyperpigmentation"],
    related: ["even-tone-tranexamic-serum", "lumiere-vitamin-c-serum", "daylight-veil-spf-50"],
    body: [
      {
        p: "If a single pimple leaves a mark that stays for months, you're not imagining it. Melanin-rich skin has more active pigment cells, and they respond to any irritation, from a breakout to a scratch to strong sun, by making extra pigment. Dermatologists call this post-inflammatory hyperpigmentation (PIH). The good news: it fades, and the right routine makes it fade faster.",
      },
      { h2: "Why dark spots linger on deeper skin tones" },
      {
        p: "Pigment cells (melanocytes) in darker skin are not more numerous, they are more active. Heat, UV light, friction and inflammation all tell them to produce more melanin. That is why picking spots, harsh scrubs and skipping sunscreen in Lagos sun can turn a small mark into a stubborn patch.",
      },
      { h2: "The ingredients that actually work" },
      {
        ul: [
          "Tranexamic acid (3–5%): calms the signals that trigger excess pigment. Excellent for stubborn marks and melasma-prone skin.",
          "Niacinamide (4–10%): slows pigment moving to the skin surface and strengthens your barrier.",
          "Vitamin C (10–20%): brightens, evens tone and protects against free-radical damage from sun and pollution.",
          "Alpha arbutin and licorice root: gentle brighteners that work well alongside the above.",
          "Lactic or azelaic acid: lift away discoloured surface cells without the irritation stronger acids can cause.",
        ],
      },
      { tip: "Avoid hydroquinone without a doctor's supervision, and never use products with mercury or high-strength steroids. They can cause permanent damage and darker patches (ochronosis)." },
      { h2: "A simple routine to start today" },
      {
        ol: [
          "Morning: gentle cleanser, vitamin C serum, moisturiser, then SPF 50, every single day.",
          "Evening: cleanse, then a tranexamic acid or niacinamide serum, then moisturiser.",
          "Two or three evenings a week: a gentle exfoliant such as 5% lactic acid (not on the same night as retinoids).",
        ],
      },
      { h2: "How long until I see a difference?" },
      {
        p: "Expect to notice a softer, more even tone in four to six weeks, and real fading of older marks in eight to twelve. Pigment fades slowly because new skin has to grow up to the surface. Consistency matters far more than strength.",
      },
      { h2: "The step you can't skip" },
      {
        p: "Sunscreen. UV light darkens existing marks and creates new ones, even on cloudy days and through car windows. A sunscreen that leaves no white cast makes daily use easy, which is the only way it works.",
      },
    ],
    faq: [
      { q: "Can dark spots on black skin be removed completely?", a: "Most post-blemish marks fade completely with consistent use of brightening ingredients and daily sunscreen. Deeper or older patches can take several months." },
      { q: "Is tranexamic acid safe for dark skin?", a: "Yes. Topical tranexamic acid at 2–5% is well tolerated by melanin-rich skin and is one of the gentlest effective options for hyperpigmentation." },
      { q: "Should I use vitamin C in the morning or at night?", a: "Morning is ideal. Vitamin C helps defend skin against sun and pollution during the day, and it pairs well with sunscreen." },
    ],
  },
  {
    slug: "best-sunscreen-for-dark-skin-nigeria",
    title: "Sunscreen for dark skin in Nigeria: why you need it and how to choose",
    description:
      "Do Black people need sunscreen? Yes, and here's why. How to choose an SPF with no white cast, how much to apply, and how to wear it every day in Nigerian heat.",
    excerpt: "Yes, you need it. Here's how to choose one with no white cast and actually enjoy wearing it every day.",
    image: "/images/portrait-glow-profile.webp",
    imageAlt: "Close-up of a woman with luminous dark skin glowing in warm evening light",
    published: "2026-10-28",
    readMinutes: 5,
    keywords: ["sunscreen for dark skin Nigeria", "do black people need sunscreen", "sunscreen no white cast", "best SPF Lagos"],
    related: ["daylight-veil-spf-50", "lumiere-vitamin-c-serum"],
    body: [
      {
        p: "Melanin offers some natural protection, roughly equivalent to SPF 13 at best. That is not enough to prevent the main sun problem for deeper skin: uneven tone and dark spots. In a city with sunshine as strong as Lagos, daily sunscreen is the single most effective step in any routine.",
      },
      { h2: "What sunscreen actually does for melanin-rich skin" },
      {
        ul: [
          "Stops dark marks and patches getting darker.",
          "Protects the results of your brightening serums, so you don't undo them every afternoon.",
          "Slows the early signs of ageing such as uneven texture and fine lines.",
          "Reduces skin cancer risk, which is lower in darker skin but not zero.",
        ],
      },
      { h2: "How to choose one you'll wear" },
      {
        ol: [
          "Look for SPF 30 or higher and 'broad spectrum' or a PA+++ rating for UVA protection.",
          "Choose a formula with no white or grey cast on brown skin. Modern chemical and hybrid filters usually disappear completely.",
          "Pick a texture for your skin: fluids and gels for oily skin, creamier lotions for dry skin.",
          "If you break out easily, look for 'non-comedogenic' on the label.",
        ],
      },
      { h2: "How much, and how often" },
      {
        p: "Use two finger-lengths for face and neck. Apply it as the last step of your morning routine, before makeup. If you're outdoors, reapply every two hours and after sweating. A sunscreen stick or SPF powder makes top-ups easy over makeup.",
      },
      { tip: "Indoors by a window or driving through traffic? UVA passes through glass. Wear sunscreen anyway." },
    ],
    faq: [
      { q: "Do Black people need sunscreen?", a: "Yes. Melanin gives limited protection, and sun exposure is the main cause of dark spots and uneven tone on deeper skin." },
      { q: "Which SPF is best for dark skin?", a: "A broad-spectrum SPF 30–50 that leaves no white cast. The best sunscreen is the one you'll happily wear every day." },
      { q: "Can I skip sunscreen on cloudy days?", a: "No. Most UV light passes through clouds, so daily use is what protects your tone." },
    ],
  },
  {
    slug: "simple-skincare-routine-lagos-weather",
    title: "A simple skincare routine for Lagos weather",
    description: "Heat, humidity, harmattan and air conditioning: how to build a four-step routine that keeps skin clear, comfortable and glowing through every Nigerian season.",
    excerpt: "Heat, humidity, harmattan and office air conditioning. One four-step routine that works through all of it.",
    image: "/images/portrait-robe.webp",
    imageAlt: "Smiling woman in a white robe enjoying a morning skincare moment",
    published: "2026-11-10",
    readMinutes: 5,
    keywords: ["skincare routine Nigeria", "skincare routine for oily skin in hot weather", "harmattan skincare", "simple skincare routine"],
    related: ["clear-water-gel-cleanser", "calm-skin-niacinamide-10", "featherlight-gel-cream", "velvet-barrier-cream"],
    body: [
      {
        p: "Nigerian weather asks a lot of your skin: humid heat that makes you shine by midday, dusty harmattan months that leave you tight and ashy, and hours in air-conditioned offices in between. The answer isn't twelve products. It's four, chosen well, and adjusted with the season.",
      },
      { h2: "The four steps" },
      {
        ol: [
          "Cleanse: a gentle, low-foam cleanser that removes sweat and sunscreen without stripping.",
          "Treat: one serum for your main concern, such as niacinamide for breakouts or tranexamic acid for dark spots.",
          "Moisturise: yes, even oily skin. A light gel cream keeps shine in check by stopping your skin over-producing oil.",
          "Protect: SPF every morning.",
        ],
      },
      { h2: "In the rainy and hot months" },
      { p: "Swap richer creams for a gel moisturiser, and use a salicylic acid cleanser if you get breakouts. Blotting papers beat powder top-ups for keeping pores clear." },
      { h2: "During harmattan" },
      {
        p: "The dry, dusty air pulls water out of your skin. Switch to a cleansing balm in the evening, add a ceramide-rich cream, and seal it in with a body oil on damp skin after bathing. Lips and heels need attention too.",
      },
      { tip: "Introduce one new product at a time and give it two weeks. That's the easiest way to know what works for you." },
    ],
    faq: [
      { q: "How many skincare products do I really need?", a: "Four is enough for most people: a cleanser, one targeted serum, a moisturiser and sunscreen." },
      { q: "Should oily skin use moisturiser?", a: "Yes. A light, oil-free moisturiser keeps skin balanced and can reduce excess oil." },
    ],
  },
  {
    slug: "vitamin-c-niacinamide-tranexamic-acid",
    title: "Vitamin C, niacinamide or tranexamic acid? Choosing your brightening serum",
    description: "Three of the most effective brightening ingredients for melanin-rich skin, compared: what each does, who it suits, and how to layer them without irritation.",
    excerpt: "Three proven brighteners, compared: what each does, who it suits, and how to layer them.",
    image: "/images/serum-gold-cap.webp",
    imageAlt: "Clear glass serum bottle with a gold cap on a neutral background",
    published: "2026-11-24",
    readMinutes: 4,
    keywords: ["vitamin C or niacinamide", "tranexamic acid vs niacinamide", "best serum for dark spots", "brightening serum Nigeria"],
    related: ["lumiere-vitamin-c-serum", "calm-skin-niacinamide-10", "even-tone-tranexamic-serum"],
    body: [
      { p: "All three brighten. They just do it differently, which is why the best choice depends on what your skin is dealing with." },
      { h2: "Vitamin C: for glow and protection" },
      { p: "Best for dullness and early, light marks. It also boosts your sunscreen's protection against environmental damage. Use it in the morning." },
      { h2: "Niacinamide: for breakouts and balance" },
      { p: "Best if you get breakouts, enlarged pores or oiliness along with marks. It's gentle, works morning or night and suits sensitive skin." },
      { h2: "Tranexamic acid: for stubborn spots" },
      { p: "Best for marks that won't budge and patches that darken in the sun. It's one of the gentlest effective options for deeper skin." },
      { h2: "Can I use them together?" },
      {
        p: "Yes. A popular pairing is vitamin C in the morning and tranexamic acid or niacinamide at night. Tranexamic acid and niacinamide also layer beautifully in the same routine.",
      },
      { tip: "Whatever you choose, pair it with daily SPF. Without sunscreen, no brightening serum can keep up." },
    ],
    faq: [
      { q: "Can I use vitamin C and niacinamide together?", a: "Yes. Modern formulas are stable together. Many people use vitamin C in the morning and niacinamide at night." },
      { q: "Which is best for hyperpigmentation on dark skin?", a: "Tranexamic acid is especially effective for stubborn hyperpigmentation, with niacinamide and vitamin C as excellent partners." },
    ],
  },
];

export const getArticle = (slug: string) => articles.find((a) => a.slug === slug) ?? null;
