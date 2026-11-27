/**
 * art.prof — Monetization, Affiliate & Site Configuration
 * -------------------------------------------------------
 * Edit ONLY this file to wire your affiliate IDs, Stripe/Lemon Squeezy
 * checkout link, tip jar, or optional studio sponsor banner.
 * No build step required.
 */
window.ART_PROF_CONFIG = {
  siteName: "art.prof",
  tagline: "Reference Study, Value & Pigment Analyzer",
  domain: "https://art.prof",

  // -------------------------------------------------------
  // 1. Art-Supply Affiliate Links
  // -------------------------------------------------------
  // Sign up for:
  // - Blick Art Materials (via CJ Affiliate / Impact)
  // - Amazon Associates (https://affiliate-program.amazon.com/)
  affiliates: {
    enabled: true,
    disclosureText:
      "Studio links may earn a small commission at no extra cost to you, keeping art.prof free.",
    // Replace with your Amazon Associates tracking ID (e.g., "artprof-20")
    amazonTag: "",
    // Optional Blick affiliate redirect wrapper (leave empty to use clean direct Blick search links)
    // Example: "https://www.anrdoezrs.net/click-YOURID-12345678?url="
    blickRedirectPrefix: "",
  },

  // -------------------------------------------------------
  // 2. Optional Studio Pro (One-Time Unlock) & Tip Jar
  // -------------------------------------------------------
  // Create a one-time payment link on Lemon Squeezy, Gumroad, or Stripe
  // and paste it below.
  monetization: {
    proEnabled: true,
    proName: "Atelier Pro",
    proPriceLabel: "$14 one-time",
    // Paste your Lemon Squeezy / Stripe / Gumroad checkout URL here:
    proCheckoutUrl: "",
    // Optional Ko-fi / Buy Me a Coffee link:
    tipJarUrl: "",
    // Keep true while testing or before wiring checkout so visitors can preview Pro features
    allowLocalPreviewUnlock: true,
  },

  // -------------------------------------------------------
  // 3. Optional Subtle Studio Sponsor Slot
  // -------------------------------------------------------
  sponsor: {
    enabled: false,
    badge: "Studio Partner",
    text: "Archival linen panels & artist pigments — 10% off with code ARTPROF",
    url: "https://art.prof",
  },
};
