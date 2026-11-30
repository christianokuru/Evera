/**
 * Seeds a realistic Evéra catalogue (categories, concerns, products, rituals,
 * delivery zones, welcome code, settings). Safe to re-run: upserts by slug/sku.
 *
 * Runs against the Neon DEV branch only:
 *   npm run seed            (uses DATABASE_URL from .env.local)
 * Refuses to run when DATABASE_URL equals LIVE_DATABASE_URL.
 */
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as s from "../src/db/schema";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
if (process.env.LIVE_DATABASE_URL && url === process.env.LIVE_DATABASE_URL && !process.argv.includes("--live")) {
  throw new Error("Refusing to seed the live database. Pass --live only when the owner asks.");
}

const pool = new Pool({ connectionString: url, max: 2 });
const db = drizzle({ client: pool, schema: s, casing: "snake_case" });
const N = (naira: number) => naira * 100;
const img = (name: string) => `/images/${name}.webp`;

const categories = [
  { slug: "cleansers", name: "Cleansers", description: "Gentle cleansers that respect your barrier, never strip it.", sort: 1 },
  { slug: "serums", name: "Serums", description: "Concentrated treatments for tone, clarity and renewal.", sort: 2 },
  { slug: "moisturisers", name: "Moisturisers", description: "Weightless to rich, for comfort that lasts all day.", sort: 3 },
  { slug: "sun-care", name: "Sun care", description: "Daily protection with no white cast on deeper skin tones.", sort: 4 },
  { slug: "body", name: "Body", description: "Oils and butters for skin that glows from shoulder to ankle.", sort: 5 },
];

const concerns = [
  { slug: "dark-spots", name: "Dark spots & uneven tone", blurb: "Fade hyperpigmentation and post-blemish marks without harshness.", imageUrl: img("portrait-tan-profile"), sort: 1 },
  { slug: "acne", name: "Breakouts", blurb: "Calm active blemishes and keep pores clear, gently.", imageUrl: img("portrait-afro"), sort: 2 },
  { slug: "dullness", name: "Dullness", blurb: "Bring back the lit-from-within glow melanin-rich skin is known for.", imageUrl: img("portrait-glow-profile"), sort: 3 },
  { slug: "dryness", name: "Dryness", blurb: "Deep, lasting comfort for skin that feels tight or ashy.", imageUrl: img("portrait-robe"), sort: 4 },
  { slug: "fine-lines", name: "Fine lines", blurb: "Smooth, firm and renew, with care for sensitive skin.", imageUrl: img("portrait-turban"), sort: 5 },
  { slug: "texture", name: "Texture & pores", blurb: "Refine rough patches and the look of pores.", imageUrl: img("portrait-studio"), sort: 6 },
];

type P = {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  keyIngredients: string;
  ingredients: string;
  howToUse: string;
  skinTypes: string[];
  step: "cleanse" | "treat" | "moisturise" | "protect" | "body";
  category: string;
  concerns: string[];
  featured?: boolean;
  daysSupply: number;
  images: [string, string][];
  variants: { name: string; sku: string; price: number; compareAt?: number; stock: number }[];
  pairs?: string[];
};

const ALL = ["dry", "oily", "combination", "normal", "sensitive"];

const products: P[] = [
  {
    slug: "soft-cloud-cleansing-balm",
    name: "Soft Cloud Cleansing Balm",
    tagline: "Melts sunscreen and makeup, leaves skin soft, never tight.",
    description:
      "A silky balm that turns to milk with water. Shea and baobab oils dissolve the day while colloidal oat keeps your barrier calm. Your skin feels clean and cushioned, never squeaky.",
    keyIngredients: "Baobab oil, shea butter, colloidal oat, vitamin E",
    ingredients:
      "Caprylic/Capric Triglyceride, Butyrospermum Parkii (Shea) Butter, Adansonia Digitata (Baobab) Seed Oil, PEG-20 Glyceryl Triisostearate, Avena Sativa (Oat) Kernel Flour, Tocopherol, Polyglyceryl-4 Oleate.",
    howToUse: "Massage a spoonful onto dry skin for 60 seconds. Add warm water to emulsify, then rinse. Use evenings, or morning and night.",
    skinTypes: ["dry", "normal", "combination", "sensitive"],
    step: "cleanse",
    category: "cleansers",
    concerns: ["dryness", "dullness"],
    daysSupply: 60,
    images: [
      ["cream-smear-beige", "Soft Cloud Cleansing Balm texture on a warm beige surface"],
      ["jar-open-rock", "Open jar of Soft Cloud Cleansing Balm on stone"],
    ],
    variants: [
      { name: "100 ml", sku: "EV-SCB-100", price: 18500, stock: 40 },
      { name: "200 ml", sku: "EV-SCB-200", price: 31000, stock: 18 },
    ],
    pairs: ["velvet-barrier-cream", "daylight-veil-spf-50"],
  },
  {
    slug: "clear-water-gel-cleanser",
    name: "Clear Water Gel Cleanser",
    tagline: "A low-foam gel with 1% salicylic acid that clears without stripping.",
    description:
      "A fresh, clear gel for skin that shines by noon. Salicylic acid keeps pores clear while aloe and panthenol stop the tight, dry feel. Gentle enough for every day.",
    keyIngredients: "1% salicylic acid, aloe vera, panthenol, green tea",
    ingredients: "Aqua, Coco-Glucoside, Glycerin, Aloe Barbadensis Leaf Juice, Salicylic Acid, Panthenol, Camellia Sinensis Leaf Extract, Sodium Hydroxide.",
    howToUse: "Lather a pea-sized amount with water, massage for 30 seconds and rinse. Morning and night.",
    skinTypes: ["oily", "combination", "normal"],
    step: "cleanse",
    category: "cleansers",
    concerns: ["acne", "texture"],
    daysSupply: 60,
    images: [
      ["texture-gel-overlap", "Clear Water Gel Cleanser texture"],
      ["pump-hands", "Hands pumping Clear Water Gel Cleanser"],
    ],
    variants: [{ name: "150 ml", sku: "EV-CWG-150", price: 15500, stock: 55 }],
    pairs: ["calm-skin-niacinamide-10", "featherlight-gel-cream"],
  },
  {
    slug: "lumiere-vitamin-c-serum",
    name: "Lumière 15% Vitamin C Serum",
    tagline: "Stable vitamin C for brighter, more even skin in four weeks.",
    description:
      "Our signature serum. A stable form of vitamin C with ferulic acid and vitamin E targets dullness and dark marks, while licorice root helps even your tone. Lightweight, with no sticky finish and no orange stains.",
    keyIngredients: "15% ethyl ascorbic acid, ferulic acid, vitamin E, licorice root",
    ingredients: "Aqua, Propanediol, 3-O-Ethyl Ascorbic Acid, Glycerin, Ferulic Acid, Tocopherol, Glycyrrhiza Glabra Root Extract, Sodium Hyaluronate, Xanthan Gum.",
    howToUse: "Each morning, smooth 3–4 drops over clean, dry skin. Follow with moisturiser and always SPF.",
    skinTypes: ALL,
    step: "treat",
    category: "serums",
    concerns: ["dark-spots", "dullness"],
    featured: true,
    daysSupply: 45,
    images: [
      ["serum-amber-block", "Lumière Vitamin C Serum, amber dropper bottle"],
      ["serum-gold-cap", "Lumière Vitamin C Serum with a gold cap"],
    ],
    variants: [{ name: "30 ml", sku: "EV-LVC-30", price: 32000, compareAt: 36000, stock: 34 }],
    pairs: ["daylight-veil-spf-50", "velvet-barrier-cream"],
  },
  {
    slug: "even-tone-tranexamic-serum",
    name: "Even Tone Tranexamic Serum",
    tagline: "5% tranexamic acid and niacinamide for stubborn dark spots.",
    description:
      "Made for hyperpigmentation on deeper skin tones. Tranexamic acid and niacinamide work on dark marks and patches together, while alpha arbutin brightens. No hydroquinone, no bleaching, just more even skin.",
    keyIngredients: "5% tranexamic acid, 4% niacinamide, 2% alpha arbutin",
    ingredients: "Aqua, Niacinamide, Tranexamic Acid, Alpha-Arbutin, Glycerin, Pentylene Glycol, Allantoin, Sodium Hyaluronate.",
    howToUse: "Apply 3–4 drops morning and evening after cleansing. Pairs beautifully with Lumière in the morning.",
    skinTypes: ALL,
    step: "treat",
    category: "serums",
    concerns: ["dark-spots"],
    featured: true,
    daysSupply: 40,
    images: [
      ["serum-gold-cap", "Even Tone Tranexamic Serum"],
      ["texture-gels-peach", "Even Tone serum texture on peach"],
    ],
    variants: [{ name: "30 ml", sku: "EV-ETT-30", price: 29500, stock: 26 }],
    pairs: ["lumiere-vitamin-c-serum", "daylight-veil-spf-50"],
  },
  {
    slug: "calm-skin-niacinamide-10",
    name: "Calm Skin Niacinamide 10%",
    tagline: "Clarifies breakouts, refines pores and softens post-blemish marks.",
    description:
      "A calming serum with 10% niacinamide and zinc that keeps oil in balance and pores looking refined. Centella soothes, so it works well on reactive skin too.",
    keyIngredients: "10% niacinamide, 1% zinc PCA, centella asiatica",
    ingredients: "Aqua, Niacinamide, Pentylene Glycol, Zinc PCA, Centella Asiatica Extract, Tamarindus Indica Seed Gum, Phenoxyethanol.",
    howToUse: "Apply a few drops morning and evening before moisturiser.",
    skinTypes: ["oily", "combination", "normal", "sensitive"],
    step: "treat",
    category: "serums",
    concerns: ["acne", "texture", "dark-spots"],
    daysSupply: 45,
    images: [
      ["serum-pink", "Calm Skin Niacinamide serum on blush"],
      ["texture-drop", "Niacinamide serum drop"],
    ],
    variants: [{ name: "30 ml", sku: "EV-CSN-30", price: 21000, stock: 48 }],
    pairs: ["clear-water-gel-cleanser", "featherlight-gel-cream"],
  },
  {
    slug: "night-renewal-retinal-serum",
    name: "Night Renewal Retinal Serum",
    tagline: "0.05% retinal, buffered with squalane, for smoother skin by morning.",
    description:
      "Retinal works faster than retinol and is kind to skin that marks easily. Squalane and bakuchiol cushion it so you see smoother texture and softer lines without flaking.",
    keyIngredients: "0.05% retinal, bakuchiol, squalane, ceramides",
    ingredients: "Squalane, Caprylic/Capric Triglyceride, Retinal, Bakuchiol, Ceramide NP, Tocopherol, Rosmarinus Officinalis Leaf Extract.",
    howToUse: "Evenings only. Start twice a week, then build up. Apply 2–3 drops after cleansing. Wear SPF every morning.",
    skinTypes: ["dry", "oily", "combination", "normal"],
    step: "treat",
    category: "serums",
    concerns: ["fine-lines", "texture"],
    daysSupply: 60,
    images: [
      ["serum-black-gold", "Night Renewal Retinal Serum, black bottle with gold collar"],
      ["serum-amber-pedestal", "Retinal serum on a wooden pedestal"],
    ],
    variants: [{ name: "30 ml", sku: "EV-NRR-30", price: 38000, stock: 3 }],
    pairs: ["velvet-barrier-cream", "daylight-veil-spf-50"],
  },
  {
    slug: "glow-tonic-lactic-acid",
    name: "Glow Tonic 5% Lactic Acid",
    tagline: "A gentle exfoliating essence for smooth, luminous skin.",
    description:
      "Lactic acid is the gentlest acid for melanin-rich skin. This tonic lifts dullness and smooths texture, while hyaluronic acid keeps skin plump.",
    keyIngredients: "5% lactic acid, hyaluronic acid, rose water",
    ingredients: "Rosa Damascena Flower Water, Lactic Acid, Glycerin, Sodium Hyaluronate, Sodium Lactate, Allantoin.",
    howToUse: "Evenings, 3 times a week. Sweep over clean skin with a cotton pad or press in with hands. Skip on retinal nights.",
    skinTypes: ["oily", "combination", "normal", "dry"],
    step: "treat",
    category: "serums",
    concerns: ["dullness", "texture", "dark-spots"],
    daysSupply: 60,
    images: [
      ["texture-gels-leaves", "Glow Tonic texture with leaves"],
      ["texture-gels-plates", "Glow Tonic on glass"],
    ],
    variants: [{ name: "120 ml", sku: "EV-GTL-120", price: 17500, stock: 30 }],
    pairs: ["velvet-barrier-cream"],
  },
  {
    slug: "velvet-barrier-cream",
    name: "Velvet Barrier Cream",
    tagline: "Ceramides and shea for skin that feels comfortable all day.",
    description:
      "A rich, velvet cream with three ceramides, shea and squalane that repairs the barrier and ends the ashy, tight feeling. It sinks in quickly with no greasy shine.",
    keyIngredients: "Ceramide complex, shea butter, squalane, peptides",
    ingredients: "Aqua, Butyrospermum Parkii Butter, Squalane, Glycerin, Ceramide NP, Ceramide AP, Ceramide EOP, Palmitoyl Tripeptide-1, Cholesterol, Phytosphingosine.",
    howToUse: "Smooth over face and neck morning and night as the last step before SPF.",
    skinTypes: ["dry", "normal", "sensitive", "combination"],
    step: "moisturise",
    category: "moisturisers",
    concerns: ["dryness", "fine-lines"],
    featured: true,
    daysSupply: 50,
    images: [
      ["jar-float", "Velvet Barrier Cream, open jar"],
      ["cream-smear-white", "Velvet Barrier Cream texture"],
    ],
    variants: [{ name: "50 ml", sku: "EV-VBC-50", price: 27500, stock: 38 }],
    pairs: ["lumiere-vitamin-c-serum", "daylight-veil-spf-50"],
  },
  {
    slug: "featherlight-gel-cream",
    name: "Featherlight Gel Cream",
    tagline: "Oil-free hydration that keeps shine away for hours.",
    description:
      "A cooling water-gel for oily and combination skin. Hyaluronic acid and squalane hydrate deeply while silica keeps a soft-matte finish under makeup.",
    keyIngredients: "Hyaluronic acid, squalane, niacinamide, silica",
    ingredients: "Aqua, Glycerin, Squalane, Niacinamide, Sodium Hyaluronate, Silica, Carbomer, Sodium Hydroxide.",
    howToUse: "Apply a small amount morning and night after serums.",
    skinTypes: ["oily", "combination", "normal"],
    step: "moisturise",
    category: "moisturisers",
    concerns: ["acne", "texture"],
    daysSupply: 50,
    images: [
      ["texture-gels-plates", "Featherlight Gel Cream texture"],
      ["jar-open-rock", "Featherlight Gel Cream jar"],
    ],
    variants: [{ name: "50 ml", sku: "EV-FGC-50", price: 24000, stock: 32 }],
    pairs: ["calm-skin-niacinamide-10", "daylight-veil-spf-50"],
  },
  {
    slug: "daylight-veil-spf-50",
    name: "Daylight Veil SPF 50",
    tagline: "Invisible SPF 50 with no white cast on deep skin.",
    description:
      "The sunscreen we wished existed. Broad-spectrum SPF 50 PA++++ in a sheer, glowy fluid that disappears on every shade of brown. It prevents the dark spots your serums are working to fade.",
    keyIngredients: "Broad-spectrum UVA/UVB filters, niacinamide, vitamin E",
    ingredients: "Aqua, Homosalate, Ethylhexyl Salicylate, Butyl Methoxydibenzoylmethane, Bis-Ethylhexyloxyphenol Methoxyphenyl Triazine, Niacinamide, Glycerin, Tocopherol.",
    howToUse: "Every morning as the last step, two finger-lengths for face and neck. Reapply every two hours outdoors.",
    skinTypes: ALL,
    step: "protect",
    category: "sun-care",
    concerns: ["dark-spots", "fine-lines"],
    featured: true,
    daysSupply: 40,
    images: [
      ["tube-water", "Daylight Veil SPF 50 tube with water drops"],
      ["texture-gels-leaf", "Daylight Veil texture"],
    ],
    variants: [{ name: "50 ml", sku: "EV-DV-50", price: 23500, stock: 60 }],
    pairs: ["lumiere-vitamin-c-serum", "velvet-barrier-cream"],
  },
  {
    slug: "golden-hour-body-oil",
    name: "Golden Hour Body Oil",
    tagline: "A dry oil with a soft gold shimmer for skin that catches the light.",
    description:
      "Marula, baobab and jojoba oils sink in fast for a silky, non-greasy glow. A whisper of gold mica gives deep skin tones a lit-from-within sheen.",
    keyIngredients: "Marula oil, baobab oil, jojoba oil, vitamin E",
    ingredients: "Sclerocarya Birrea Seed Oil, Adansonia Digitata Seed Oil, Simmondsia Chinensis Seed Oil, Tocopherol, Mica, CI 77891, CI 77491.",
    howToUse: "Massage into damp skin after bathing. Layer over body butter for more glow.",
    skinTypes: ALL,
    step: "body",
    category: "body",
    concerns: ["dryness", "dullness"],
    daysSupply: 45,
    images: [
      ["serum-amber-linen", "Golden Hour Body Oil on linen"],
      ["serum-amber-grass", "Golden Hour Body Oil with dried grass"],
    ],
    variants: [{ name: "100 ml", sku: "EV-GHO-100", price: 26000, stock: 22 }],
    pairs: ["shea-silk-body-butter"],
  },
  {
    slug: "shea-silk-body-butter",
    name: "Shea Silk Body Butter",
    tagline: "Whipped Ghanaian shea for 48 hours of softness.",
    description: "Ethically sourced unrefined shea, whipped with cocoa butter and oat, ends dry, ashy skin from elbows to heels. Lightly scented with neroli.",
    keyIngredients: "Unrefined shea butter, cocoa butter, colloidal oat",
    ingredients: "Butyrospermum Parkii Butter, Theobroma Cacao Seed Butter, Caprylic/Capric Triglyceride, Avena Sativa Kernel Flour, Citrus Aurantium Flower Oil.",
    howToUse: "Warm between palms and smooth over skin after showering.",
    skinTypes: ALL,
    step: "body",
    category: "body",
    concerns: ["dryness"],
    daysSupply: 60,
    images: [
      ["marble-jar", "Shea Silk Body Butter on marble"],
      ["cream-smear-beige", "Shea Silk Body Butter texture"],
    ],
    variants: [
      { name: "200 ml", sku: "EV-SSB-200", price: 19500, stock: 45 },
      { name: "400 ml", sku: "EV-SSB-400", price: 33500, stock: 12 },
    ],
    pairs: ["golden-hour-body-oil"],
  },
  {
    slug: "bright-eyes-caffeine-cream",
    name: "Bright Eyes Caffeine Cream",
    tagline: "Caffeine and peptides for darker under-eyes and puffiness.",
    description: "A cooling eye cream with caffeine, peptides and vitamin K that wakes up tired eyes and softens the look of dark circles.",
    keyIngredients: "Caffeine, peptides, vitamin K, niacinamide",
    ingredients: "Aqua, Glycerin, Caffeine, Niacinamide, Palmitoyl Tripeptide-5, Phytonadione, Sodium Hyaluronate.",
    howToUse: "Pat a rice-grain amount around the eye bone morning and night.",
    skinTypes: ALL,
    step: "treat",
    category: "moisturisers",
    concerns: ["fine-lines", "dark-spots"],
    daysSupply: 60,
    images: [
      ["bottle-hand", "Bright Eyes Caffeine Cream held in hand"],
      ["cream-smear-white", "Bright Eyes texture"],
    ],
    variants: [{ name: "15 ml", sku: "EV-BEC-15", price: 18000, stock: 0 }],
  },
];

const bundles = [
  {
    slug: "even-tone-ritual",
    name: "The Even Tone Ritual",
    tagline: "Four steps to fade dark spots and keep them gone.",
    description: "Cleanse, treat twice and protect. Our most-loved routine for hyperpigmentation on melanin-rich skin.",
    imageUrl: img("serum-gold-cap"),
    price: 85000,
    items: ["EV-CWG-150", "EV-ETT-30", "EV-LVC-30", "EV-DV-50"],
    sort: 1,
  },
  {
    slug: "barrier-ritual",
    name: "The Barrier Ritual",
    tagline: "Comfort for dry, tight or sensitive skin.",
    description: "A cushioning balm cleanse, a ceramide-rich cream and invisible SPF. Skin that feels calm, soft and protected.",
    imageUrl: img("jar-float"),
    price: 59000,
    items: ["EV-SCB-100", "EV-VBC-50", "EV-DV-50"],
    sort: 2,
  },
  {
    slug: "clear-skin-ritual",
    name: "The Clear Skin Ritual",
    tagline: "Calm breakouts, refine pores, stay matte.",
    description: "A clarifying gel cleanser, niacinamide, an oil-free gel cream and SPF that won't clog pores.",
    imageUrl: img("texture-gels-leaf"),
    price: 71000,
    items: ["EV-CWG-150", "EV-CSN-30", "EV-FGC-50", "EV-DV-50"],
    sort: 3,
  },
];

const zones = [
  { name: "Lagos Island", areas: "Ikoyi, Victoria Island, Lekki, Ajah, Banana Island", fee: 3500, freeOver: 50000, eta: "in 1–2 working days", sort: 1 },
  { name: "Lagos Mainland", areas: "Ikeja, Yaba, Surulere, Gbagada, Magodo, Festac", fee: 3000, freeOver: 50000, eta: "in 1–2 working days", sort: 2 },
  { name: "Abuja (FCT)", areas: "All FCT areas", fee: 5500, freeOver: 80000, eta: "in 2–4 working days", sort: 3 },
  { name: "South-West", areas: "Ogun, Oyo, Osun, Ondo, Ekiti", fee: 5000, freeOver: 80000, eta: "in 2–4 working days", sort: 4 },
  { name: "Rest of Nigeria", areas: "All other states", fee: 6500, freeOver: 100000, eta: "in 3–6 working days", sort: 5 },
];

async function main() {
  console.log(`Seeding ${new URL(url!).hostname} …`);

  for (const c of categories) {
    await db.insert(s.category).values(c).onConflictDoUpdate({ target: s.category.slug, set: c });
  }
  for (const c of concerns) {
    await db.insert(s.concern).values(c).onConflictDoUpdate({ target: s.concern.slug, set: c });
  }
  const cats = await db.select().from(s.category);
  const cons = await db.select().from(s.concern);

  const ids = new Map<string, number>();
  for (const p of products) {
    const values = {
      slug: p.slug,
      name: p.name,
      tagline: p.tagline,
      description: p.description,
      keyIngredients: p.keyIngredients,
      ingredients: p.ingredients,
      howToUse: p.howToUse,
      skinTypes: p.skinTypes,
      step: p.step,
      categoryId: cats.find((c) => c.slug === p.category)!.id,
      status: "active",
      featured: !!p.featured,
      daysSupply: p.daysSupply,
    };
    const [row] = await db.insert(s.product).values(values).onConflictDoUpdate({ target: s.product.slug, set: values }).returning({ id: s.product.id });
    ids.set(p.slug, row.id);
    for (const [i, v] of p.variants.entries()) {
      const vv = { productId: row.id, name: v.name, sku: v.sku, priceKobo: N(v.price), compareAtKobo: v.compareAt ? N(v.compareAt) : null, sort: i, active: true };
      await db
        .insert(s.productVariant)
        .values({ ...vv, stock: v.stock })
        .onConflictDoUpdate({ target: s.productVariant.sku, set: vv });
    }
    await db.delete(s.productImage).where(eq(s.productImage.productId, row.id));
    await db.insert(s.productImage).values(p.images.map(([file, alt], i) => ({ productId: row.id, url: img(file), alt, sort: i })));
    await db.delete(s.productConcern).where(eq(s.productConcern.productId, row.id));
    await db.insert(s.productConcern).values(p.concerns.map((slug) => ({ productId: row.id, concernId: cons.find((c) => c.slug === slug)!.id })));
  }
  for (const p of products) {
    const id = ids.get(p.slug)!;
    await db.delete(s.productPairing).where(eq(s.productPairing.productId, id));
    const pairs = (p.pairs ?? []).map((slug) => ids.get(slug)).filter((x): x is number => !!x);
    if (pairs.length) await db.insert(s.productPairing).values(pairs.map((pairedProductId) => ({ productId: id, pairedProductId })));
  }

  const variants = await db.select({ id: s.productVariant.id, sku: s.productVariant.sku }).from(s.productVariant);
  for (const b of bundles) {
    const values = { slug: b.slug, name: b.name, tagline: b.tagline, description: b.description, imageUrl: b.imageUrl, priceKobo: N(b.price), active: true, sort: b.sort };
    const [row] = await db.insert(s.bundle).values(values).onConflictDoUpdate({ target: s.bundle.slug, set: values }).returning({ id: s.bundle.id });
    await db.delete(s.bundleItem).where(eq(s.bundleItem.bundleId, row.id));
    await db.insert(s.bundleItem).values(b.items.map((sku) => ({ bundleId: row.id, variantId: variants.find((v) => v.sku === sku)!.id, qty: 1 })));
  }

  const existingZones = await db.select().from(s.shippingZone);
  for (const z of zones) {
    const values = { name: z.name, areas: z.areas, feeKobo: N(z.fee), freeOverKobo: N(z.freeOver), etaText: z.eta, active: true, sort: z.sort };
    const found = existingZones.find((x) => x.name === z.name);
    if (found) await db.update(s.shippingZone).set(values).where(eq(s.shippingZone.id, found.id));
    else await db.insert(s.shippingZone).values(values);
  }

  await db
    .insert(s.coupon)
    .values({ code: "WELCOME10", kind: "percent", value: 10, source: "welcome", minSubtotalKobo: 0 })
    .onConflictDoNothing();
  await db.insert(s.storeSettings).values({ id: 1 }).onConflictDoNothing();

  console.log(`Done: ${products.length} products, ${bundles.length} rituals, ${zones.length} zones.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
