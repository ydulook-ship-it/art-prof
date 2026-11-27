# art.prof — Reference Study, Value & Pigment Analyzer

A 100% static, zero-dependency browser utility for painters, illustrators, and art students. Every image is processed locally via HTML5 Canvas—no backend, no database, and **$0/month hosting**.

## What's Included

- **Value & Notan Analysis**: Rec. 709 Grayscale, 2–9 Step Value Posterize, 2- & 3-Tone Notan with adjustable threshold, Sobel Contours, **Squint Blur** simplifier, and a draggable **Split Compare** slider.
- **Munsell Value Histogram**: Live 10-band tonal breakdown (`V1–V10`) with Dark/Mid/Light percentages and tonal key readout.
- **Composition & Sighting Grids**: Rule of Thirds, Golden Phi, 4×4 / 6×6 / 8×8 transfer grids, Baroque Dynamic Symmetry Armature, and Plumb Lines + Horizontal/Vertical flip.
- **Kubelka-Munk Pigment Mixing Engine** (`pigments.js`): Subtractive reflectance mixing in CIELAB space across a classic 12-tube palette (supports both **Oil/Acrylic** and **Watercolor** dilution), plus automatic 5-color palette extraction.
- **Timed Practice Studio**: Preset gesture/value timers (`30s–20m`), multi-image drop queue, Web Audio studio chime, and auto-flip mode.
- **Printable Study Sheet PNG Export**: Exports a 3-panel study sheet (Reference + Grid, Value Map, Notan) with palette swatches and sampled paint recipe.

---

## Deploy to `art.prof` for $0/month (Cloudflare Pages)

> **Important for `.prof` domains:** Google Registry preloads `.prof` on HSTS, meaning browsers **require HTTPS**. Cloudflare Pages provides free automatic SSL certificates out of the box.

1. Push this `/art-prof` directory to a new GitHub repository (or upload directly via **Cloudflare Dashboard → Workers & Pages → Create → Pages → Upload Assets**).
2. If connecting via GitHub:
   - **Build command:** *(leave empty)*
   - **Build output directory:** `/`
3. Go to **Custom Domains** in your Cloudflare Pages project and add `art.prof` and `www.art.prof`.
4. Point your registrar's DNS to Cloudflare (or add the `CNAME` records Cloudflare provides). HTTPS will activate automatically within minutes.

---

## Wiring Monetization (`config.js`)

All monetization hooks live in a single file: `config.js`.

1. **Art-Supply Affiliates** (`affiliates`):
   - **Amazon Associates**: Paste your tracking tag into `amazonTag` (e.g., `"artprof-20"`).
   - **Blick Art Materials**: Apply via CJ Affiliate / Impact, then paste your deep-link prefix into `blickRedirectPrefix`.
2. **Atelier Pro One-Time Unlock** (`monetization`):
   - Create a one-time **$14** digital product on **Lemon Squeezy**, **Gumroad**, or **Stripe Payment Links**.
   - Paste the checkout URL into `proCheckoutUrl` and set `allowLocalPreviewUnlock: false` once live.
3. **Optional Studio Sponsor** (`sponsor`):
   - Set `enabled: true` and fill in `text` + `url` when you land a direct art-supply or easel sponsor.

---

## Low-Effort Organic Distribution Checklist

- Submit `https://art.prof` to **Google Search Console** right after launch.
- Share a genuine "I built a free 100% private Notan + Kubelka-Munk paint mixer tool" post (with a real before/after study sheet exported from the tool) on:
  - `r/oilpainting`, `r/watercolor`, `r/learnart`, `r/ArtistLounge` (check each sub's self-promo rules first).
- Post 3–4 visual study sheets on **Pinterest** (painters actively search Pinterest for *"notan value study"*, *"color mixing chart"*, and *"still life value study"* — Pinterest traffic is evergreen!).
- Share with art YouTubers / atelier teachers who link free reference tools in video descriptions.
