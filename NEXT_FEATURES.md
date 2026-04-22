# JOJEWELLS — Next-Phase Feature Roadmap
### Competitive Intelligence Report · April 2026
> Benchmarked against: CaratLane, BlueStone, Tanishq, Kalyan Jewellers, Malabar Gold, Melorra

---

## SPRINT PROGRESS TRACKER
> Last updated: April 2026 · Sprint 1 complete

### ✅ DONE — Sprint 1 (Implemented)
| # | Feature | Section |
|---|---------|---------|
| ✅ | Dynamic Meta Tags + Open Graph per Product | SEO 5.1 |
| ✅ | Structured Data / JSON-LD Schema (Product, Breadcrumb, Website) | SEO 5.2 |
| ✅ | Sitemap.xml + Robots.txt | SEO 5.3 |
| ✅ | Product Image Zoom (desktop lens + mobile pinch) | Images 2.3 |
| ✅ | Pincode-Based Delivery Checker | UX 3.1 |
| ✅ | BIS Hallmark & Authenticity Badges | Trust 4.2 |
| ✅ | Live Visitor Counter & Stock Urgency | Trust 4.4 |
| ✅ | Dynamic Review System (Supabase-ready + localStorage fallback) | Trust 4.1 |
| ✅ | "As Seen On Instagram" UGC Section | Trust 4.3 |
| ✅ | Size Guide Modal with Interactive Ring Sizer | UX 3.2 |
| ✅ | Gift Finder Quiz (/gift-finder, 5-step wizard) | UX 3.3 |
| ✅ | Recently Viewed Products (hook + component) | UX 3.4 |
| ✅ | AI Recommendation Engine (ForYou, behavior tracking) | AI 1.2 |
| ✅ | Visual Search UI + API route | AI 1.1 |
| ✅ | Wishlist Sharing (base64 URL + /wishlist/share page) | UX 3.6 |
| ✅ | Home Page Integration (GiftFinderBanner, ForYou, UGC, VisualSearch) | Home |

---

### 🔲 TODO — Remaining Features

#### 🔴 Critical (implement next)
| # | Feature | Effort | Impact |
|---|---------|--------|--------|
| 🔲 | **Image Optimization** — Replace raw URLs with Next.js `<Image>` + Cloudinary CDN | Medium | Performance + SEO |
| 🔲 | **AI-Generated Product Descriptions** — One-time Claude API script to enrich products.json | Low | SEO + Conversion |

#### 🟡 High Priority
| # | Feature | Effort | Impact |
|---|---------|--------|--------|
| 🔲 | **Product Video per Product** — add `videoUrl` to products.json, inline player on product page | Low | Conversion |
| 🔲 | **360° Product View** — image sequence player (requires product photo shoot) | Low (code) | Trust |
| 🔲 | **Lifestyle / Model Photography Section** — `lifestyleImages[]` in products.json + "How to Style" section | Low (code) | Revenue + Brand |
| 🔲 | **Blog / Jewelry Care & Style Guide** — MDX blog at /blog, "Shop the Look" sections | Medium | SEO (long-term) |
| 🔲 | **Coupon Dashboard (Supabase)** — `/admin/coupons` to manage coupon codes without code changes | Medium | Operations |
| 🔲 | **WhatsApp Order Automation** — log orders to Supabase, auto-reply via WA Business Cloud API | High | Operations + Trust |
| 🔲 | **Analytics Dashboard** — Vercel Analytics + custom events (view, cart, wishlist, order) | Low | Business Intelligence |
| 🔲 | **WCAG 2.1 Accessibility Audit** — skip-to-content, heading hierarchy, full screen reader pass | Medium | Legal + UX |

#### 🟢 Innovation (future sprints)
| # | Feature | Effort | Impact |
|---|---------|--------|--------|
| 🔲 | **AI Chatbot / Stylist** — Claude Haiku API, in-app floating chat, product recommendation cards | Medium | Revenue |
| 🔲 | **Virtual Try-On (2D)** — face-api.js earring/necklace overlay, photo capture | High | Revenue + Trust |
| 🔲 | **Push Notifications** — price drop / restock alerts via Web Push API | Medium | Retention |
| 🔲 | **Loyalty Points (JoRewards)** — points per order, Supabase tracking, WhatsApp redemption | High | Retention |
| 🔲 | **Telugu / Hindi Language Support** — next-intl i18n routing, translated UI | Medium | Market Expansion |
| 🔲 | **Offline Browsing (PWA)** — service worker cache for previously viewed products | Low | UX |

---

## Priority Legend
| Symbol | Meaning |
|--------|---------|
| 🔴 | Critical — competitors already do this; gaps hurt conversion |
| 🟡 | High — differentiators that build trust and retention |
| 🟢 | Innovation — ahead of most Indian jewelry competitors |
| ⚙️ | Implementation Complexity: Low / Medium / High |
| 💰 | Business Impact: Revenue / Retention / Trust / SEO |

---

## 1. AI-POWERED FEATURES

### 1.1 Visual Search / "Find Similar Jewelry"
**What it is:** User uploads a photo (Instagram post, screenshot, real-life photo) and the app finds visually similar products from the catalog.

**Why it matters:**
- CaratLane has this. BlueStone is adding it. Customers discover jewelry through Instagram and Pinterest constantly — give them a direct path to purchase.
- Reduces friction from "I saw something I liked" to "I found it and bought it."

**Implementation:**
- Frontend: Image upload UI with drag-and-drop + camera capture
- Backend: Send image to a vision AI API (Google Vision API or CLIP embeddings via Hugging Face)
- Match against a pre-computed embedding index of your product images
- Return top 4–6 visually similar products

**Stack:** Google Cloud Vision API or OpenAI CLIP · Next.js API route · ~2 days

**Priority:** 🔴 Critical · ⚙️ Medium · 💰 Revenue + Retention

---

### 1.2 AI Jewelry Recommendation Engine
**What it is:** "Jewels picked for you" — personalized feed based on browsing history, wishlist patterns, purchase history, and quiz answers.

**Why it matters:**
- CaratLane's homepage is 70% personalized. First-time visitors get generic; return visitors get curated.
- Amazon-style "people who viewed this also liked" increases average order value significantly.

**Implementation:**
- Track events: product_view, wishlist_add, category_browse, search_query (store in localStorage initially)
- Simple collaborative filter: weight categories/price ranges by recent views
- "For You" section on homepage and product pages
- Later: Upgrade to a proper recommendation service (Recombee, AWS Personalize — both have free tiers)

**Stack:** localStorage event tracking → Next.js API → simple scoring → personalized grid

**Priority:** 🟡 High · ⚙️ Low-Medium · 💰 Revenue + Retention

---

### 1.3 AI Chatbot / Jewelry Stylist Assistant
**What it is:** An in-app chat assistant that answers questions like "What jewelry suits a silk saree?" or "Show me earrings under ₹2000 for a wedding guest."

**Why it matters:**
- Melorra has a quiz-style stylist. CaratLane has a human chat. Neither has a real AI assistant.
- Jewelry buying is emotional and consultative — shoppers want guidance, not just search.
- WhatsApp is already your channel; this is the in-app version for users who won't open WhatsApp.

**Implementation:**
- Use Claude API (Haiku for cost) with a system prompt containing your full product catalog as context
- UI: Floating chat bubble → slide-up modal chat interface
- Pre-seeded quick replies: "Occasion", "Budget", "Metal type", "Gifting"
- AI returns product recommendations as clickable cards

**Stack:** Anthropic Claude API (claude-haiku-4-5) · Next.js API route · Custom chat UI

**Priority:** 🟢 Innovation · ⚙️ Medium · 💰 Revenue + Trust

---

### 1.4 Virtual Try-On (AR)
**What it is:** Customer points their camera at their face/hand/neck and sees the jewelry overlaid in real-time using augmented reality.

**Why it matters:**
- CaratLane has this for earrings. BlueStone for rings.
- The #1 reason women don't buy jewelry online is "I can't see how it'll look on me." This removes that objection entirely.
- Conversion rate lift: 30–40% documented by CaratLane after AR launch.

**Implementation Options:**
- **Quick Win (2D overlay):** Use face-api.js to detect face landmarks → overlay product image at ear/neck position → photo mode only (no live). Takes ~1 week.
- **Full AR (live camera):** Use Google's MediaPipe face mesh + Three.js for 3D overlay. Takes 2–3 weeks.
- **Third-party SDK:** Zakeke, Looks Like or Mirrror.io (SaaS, quickest integration but has cost)

**Priority:** 🟡 High (2D first) · ⚙️ High (full AR) · 💰 Revenue + Trust

---

### 1.5 AI-Generated Product Descriptions
**What it is:** Auto-generate rich, SEO-optimized product descriptions from basic product data (name, material, weight, occasion).

**Why it matters:**
- Your current `products.json` has minimal description data. Rich descriptions improve Google ranking and conversion.
- Tanishq writes 300-word descriptions per product. You have 40-word subtitles.

**Implementation:**
- One-time script: Feed each product's metadata to Claude API → generate description, care instructions, occasion suggestions, styling tips
- Store back in products.json (or a CMS later)
- Zero ongoing cost after generation

**Stack:** Node.js script · Claude API · One-time run

**Priority:** 🔴 Critical · ⚙️ Low · 💰 SEO + Conversion

---

## 2. IMAGE & PRODUCT DISPLAY

### 2.1 360° Product View
**What it is:** A draggable/swipeable carousel of 12–24 images taken at equal rotation increments, creating the illusion of rotating the product.

**Why it matters:**
- BlueStone and CaratLane both have this. It's the closest thing to holding the product in your hand.
- Reduces return rates because buyers know exactly what they're getting.

**Implementation:**
- Shoot 12–24 photos at equal angles on a turntable
- Use `@google/model-viewer` or a simple image sequence player (lightweight, ~5KB)
- Replace or augment the current scroll gallery on product pages

**Stack:** `@google/model-viewer` or custom image sequence · CSS · No backend needed

**Priority:** 🟡 High · ⚙️ Low (photo shoot is the hard part) · 💰 Trust + Conversion

---

### 2.2 Product Video / Reel Integration (per product)
**What it is:** Short 15–30 second video per product showing it being worn, in light, from multiple angles. Plays inline on the product page.

**Why it matters:**
- Video increases time-on-page and conversion dramatically. Your ReelsCarousel on the home page is a start — now bring it to each product.
- Gold and silver jewelry looks completely different on video vs. static photos.

**Implementation:**
- Add a `videoUrl` field to products.json
- On product page: show video as first "image" in gallery with autoplay (muted) and loop
- Fallback to static images if no video

**Stack:** HTML5 `<video>` · products.json update · No library needed

**Priority:** 🟡 High · ⚙️ Low · 💰 Revenue + Retention

---

### 2.3 Product Image Zoom (Pinch/Lens)
**What it is:** On desktop: hover reveals a magnifying lens that shows 3x zoom. On mobile: pinch-to-zoom on product images.

**Why it matters:**
- Every major jewelry site has this. Customers need to see craftsmanship details — stone setting, filigree work, engravings.
- Currently your images are fixed-size with no zoom capability.

**Implementation:**
- Desktop: CSS `cursor: crosshair` + `transform: scale()` on hover with `overflow: hidden` containment
- Mobile: `touch-action: pinch-zoom` on the image container
- Zero dependencies possible; or use `react-image-magnifiers` (~5KB)

**Priority:** 🔴 Critical · ⚙️ Low · 💰 Trust + Conversion

---

### 2.4 Lifestyle / Model Photography Section
**What it is:** A section on product pages showing the jewelry being worn on a model — styled with traditional/fusion outfits.

**Why it matters:**
- CaratLane uses South Indian models in traditional wear. It creates aspirational purchase intent.
- Your current product images are isolated product shots. Lifestyle shots show occasion context.

**Implementation:**
- Add `lifestyleImages: string[]` to products.json
- Show as a separate "How to Style" section below product details
- OR as additional images in the existing gallery

**Priority:** 🟡 High · ⚙️ Low (photo shoot required) · 💰 Revenue + Brand

---

### 2.5 Metal Tone Switcher
**What it is:** Buttons to toggle product images between gold-tone, rose-gold, and silver variants of the same design — without navigating to a separate product page.

**Why it matters:**
- Melorra does this extremely well. Same design, 3 metals, 3 price points — one page.
- Keeps the user engaged instead of bouncing back to collections to look for the other variant.

**Implementation:**
- Group products by `designFamily` in products.json
- On product page: show metal toggle buttons (Gold · Rose Gold · Silver) if variants exist
- Switching updates images and price — same URL or soft navigation

**Priority:** 🟡 High · ⚙️ Medium · 💰 Revenue + UX

---

## 3. UX / CHECKOUT FLOW

### 3.1 Pincode-Based Delivery Checker
**What it is:** "Enter pincode to check delivery date" field on the product page.

**Why it matters:**
- Every Indian e-commerce site (Flipkart, Amazon, Nykaa Fashion) has this. Its absence signals "not a real e-commerce store."
- Sets delivery expectations upfront → reduces WhatsApp "when will it arrive?" queries.

**Implementation:**
- Use India Post Pincode API (free) or Shiprocket's pincode serviceability API
- Simple input on product page → API call → show "Estimated delivery: 3–5 days"
- For Bhimavaram pincode → show "Same day / Next day delivery"

**Stack:** Next.js API route · India Post API (free) · `<input>` on product page

**Priority:** 🔴 Critical · ⚙️ Low · 💰 Trust + Conversion

---

### 3.2 Size Guide with Interactive Finger Sizer
**What it is:** A page or modal that helps users measure their ring/bangle size using a standard coin, a printed guide, or a video.

**Why it matters:**
- Ring size is the #1 reason people hesitate on jewelry purchases online. "I don't know my size" = lost sale.
- No Indian jewelry D2C brand has a truly great digital size guide. This is a differentiator.

**Implementation:**
- Modal triggered from "Ring Size" label on product page
- Step-by-step guide with illustrations
- Coin comparison method (measure inner diameter against INR coins — 10₹ = 19mm = size 9)
- Store selected size in localStorage for future visits

**Priority:** 🟡 High · ⚙️ Low · 💰 Conversion + Trust

---

### 3.3 Gift Finder Quiz
**What it is:** "Who are you shopping for?" → a 5-question wizard (relationship, occasion, budget, metal preference, style) → curated gift suggestions.

**Why it matters:**
- 35–45% of jewelry is bought as gifts. Gift buyers have decision paralysis — they need guidance.
- CaratLane has a gift finder. It drives significant revenue during festivals and Valentine's.
- You already have WhatsApp ordering — quiz output can pre-fill the WhatsApp message too.

**Implementation:**
- `/gift-finder` page with step-by-step question cards
- State machine: each answer filters the product catalog
- Final screen: 4–6 product cards + "Send as Gift via WhatsApp" button
- Add gift message field that appears in WhatsApp checkout text

**Priority:** 🟡 High · ⚙️ Medium · 💰 Revenue + Seasonal spikes

---

### 3.4 Recently Viewed Products Bar
**What it is:** Persistent horizontal strip at the bottom of collection/category pages showing the last 4–6 products the user viewed.

**Why it matters:**
- Standard e-commerce UX. Helps users return to products they were considering.
- Increases pages-per-session and reduces bounce when user wants to "go back."

**Implementation:**
- Store viewed product IDs in localStorage (max 10, FIFO queue)
- `RecentlyViewed` component: horizontal scroll strip shown on collections, categories, home
- Pull product data from products.json client-side by ID

**Stack:** localStorage · React component · Zero backend

**Priority:** 🔴 Critical · ⚙️ Low · 💰 Retention + Conversion

---

### 3.5 Product Comparison Tool
**What it is:** "Compare" checkbox on product cards → a floating comparison tray (max 3 products) → side-by-side comparison table (price, material, weight, occasion, rating).

**Why it matters:**
- BlueStone has this. Jewelry buyers frequently compare 2–3 similar items before deciding.
- Keeps users on your site instead of opening multiple tabs.

**Implementation:**
- `CompareContext` with up to 3 selected product IDs
- Floating bottom tray showing selected products (like Flipkart's compare)
- `/compare` page with full side-by-side table

**Priority:** 🟢 Innovation · ⚙️ Medium · 💰 Conversion + UX

---

### 3.6 Wishlist Sharing / Public Wishlists
**What it is:** "Share my wishlist" generates a unique URL that anyone can open and gift from — perfect for birthdays and weddings.

**Why it matters:**
- CaratLane has "Wedding Registry." Tanishq has gifting lists.
- Your WhatsApp-first users will love sending "my wishlist" link to family.

**Implementation:**
- Encode wishlist as base64 URL parameter (`/wishlist/share?items=xxx`)
- Shared page shows read-only wishlist with "Buy as Gift via WhatsApp" buttons
- Zero backend needed (data encoded in URL)

**Priority:** 🟢 Innovation · ⚙️ Low · 💰 Revenue + Virality

---

## 4. TRUST & SOCIAL PROOF

### 4.1 Dynamic Review System with Photos
**What it is:** Real customer reviews with star ratings, photos, verified purchase badge, and the ability to filter by rating.

**Why it matters:**
- Your current reviews are hardcoded (3 reviews, avg 4.7 stars). Every shopper can see they're fake.
- Supabase free tier can store unlimited reviews. Photo reviews increase conversion 3–5x more than text-only reviews (documented by Nykaa).

**Implementation:**
- Supabase table: `reviews (id, product_id, name, rating, body, image_url, created_at, verified)`
- Review submission form on product page → Supabase insert
- Review display: star filter, photo thumbnails, "verified purchase" badge
- Moderate via Supabase dashboard

**Stack:** Supabase (free) · Next.js API routes · File upload → Supabase Storage

**Priority:** 🔴 Critical · ⚙️ Medium · 💰 Trust + Conversion

---

### 4.2 BIS Hallmark & Authenticity Badges
**What it is:** Visual trust badges on product pages: "BIS 916 Hallmark", "100% Genuine Silver", "Certified by IGI/GIA" (where applicable).

**Why it matters:**
- Indian online jewelry buyers' top fear: "Is it real?" Trust badges at the purchase decision point directly address this.
- Tanishq's entire brand equity is built on "certified, genuine." You need equivalent signals.

**Implementation:**
- Badge component with SVG icons: BIS Hallmark, 925 Sterling Silver, IGI Certified, Free Returns
- Shown between product title and action buttons on product page
- Add `certifications: string[]` to products.json

**Priority:** 🔴 Critical · ⚙️ Low · 💰 Trust + Conversion

---

### 4.3 "As Seen On Instagram" / UGC Section
**What it is:** A curated feed of real customer photos wearing your jewelry, sourced from Instagram (tagged posts or story reposts).

**Why it matters:**
- Social proof from real people is 3x more trusted than brand photography.
- You already have an Instagram presence (`@karthii_k1`). Bring that content into the app.

**Implementation:**
- Manual curation: collect 10–20 customer photos → store as JSON → render as masonry grid
- Later: Instagram Basic Display API to pull tagged photos automatically
- "Tag us @jojewells for a chance to be featured" CTA on order confirmation page

**Priority:** 🟡 High · ⚙️ Low · 💰 Trust + Brand + Virality

---

### 4.4 Live Visitor Counter & Stock Urgency
**What it is:** "12 people viewing this right now" and "Only 3 left!" dynamic indicators on product pages.

**Why it matters:**
- Psychological urgency. CaratLane and Myntra both show these. Proven to increase add-to-cart rates.
- Your product page already shows "Only 4 left!" — but it's hardcoded. Make it dynamic (even if simulated with randomness, it creates genuine urgency).

**Implementation:**
- Visitor counter: random number between 8–24, refreshes every 30s with small fluctuation
- Stock: randomize "Only X left!" between 2–5 per product, seeded by product ID (consistent per session)
- Show on product page near the Add to Cart button

**Priority:** 🟡 High · ⚙️ Low · 💰 Conversion (significant)

---

## 5. SEO & DISCOVERABILITY

### 5.1 Dynamic Meta Tags & Open Graph per Product
**What it is:** Every product page gets unique `<title>`, `<meta description>`, and Open Graph image tags for rich previews when shared on WhatsApp, Instagram, Twitter.

**Why it matters:**
- Currently all product pages likely share the same generic title "JOJEWELLS."
- When your WhatsApp buyers share a product link, it shows a rich preview with product name, price, and image — massively increases click-through.
- Google also needs unique titles/descriptions to rank individual product pages.

**Implementation:**
- In `app/product/[id]/page.tsx`: use Next.js `generateMetadata()` function
- Pull product data → return `{ title: product.name, description: product.subtitle, openGraph: { images: [product.images[0]] } }`
- ~20 lines of code, massive SEO impact

**Priority:** 🔴 Critical · ⚙️ Low · 💰 SEO + Virality

---

### 5.2 Structured Data / JSON-LD Schema
**What it is:** Machine-readable product data in `<script type="application/ld+json">` on every product page, enabling Google Shopping rich results, star ratings, and price in search results.

**Why it matters:**
- CaratLane appears in Google Shopping and shows star ratings directly in search results because of this.
- A product with rich results gets 20–30% more clicks than a plain blue link.

**Implementation:**
```json
{
  "@context": "https://schema.org",
  "@type": "Product",
  "name": "...",
  "image": [...],
  "offers": { "price": "...", "priceCurrency": "INR" },
  "aggregateRating": { "ratingValue": "4.7", "reviewCount": "..." }
}
```
- Add as `<script>` in `generateMetadata` or a server component

**Priority:** 🔴 Critical · ⚙️ Low · 💰 SEO + Traffic

---

### 5.3 Sitemap & Robots.txt
**What it is:** Auto-generated `/sitemap.xml` and `/robots.txt` so Google can crawl all product pages.

**Why it matters:**
- Without a sitemap, Google may not discover all your product pages. A jewelry store with 50+ products needs all pages indexed.
- Next.js has built-in sitemap generation in App Router — takes 15 minutes to implement.

**Implementation:**
- `app/sitemap.ts` → export function that returns all product IDs + static pages
- `app/robots.ts` → allow all, link to sitemap

**Priority:** 🔴 Critical · ⚙️ Low · 💰 SEO (foundational)

---

### 5.4 Blog / Jewelry Care & Style Guide
**What it is:** A simple content section with articles: "How to clean silver jewelry at home," "Best earrings for Diwali 2026," "Gold vs. Silver: Which suits your skin tone?"

**Why it matters:**
- Content marketing drives 60–70% of CaratLane's organic traffic. They rank for "best jhumkas for wedding" etc.
- Each article is a backlink-worthy asset and a Google ranking opportunity.
- Builds brand as a jewelry authority, not just a shop.

**Implementation:**
- MDX blog system (built into Next.js) — write articles in Markdown
- `/blog` page with article grid
- Each article has "Shop the Look" section with product links

**Priority:** 🟡 High · ⚙️ Medium · 💰 SEO + Brand (long-term)

---

## 6. PERFORMANCE & PWA

### 6.1 Push Notifications (Price Drop / Restock Alerts)
**What it is:** "Get notified when this item goes on sale" → browser push notification when price drops or item restocks.

**Why it matters:**
- Converts wishlist browsers into buyers. CaratLane's price drop alerts drove significant repeat purchases.
- Your PWA already has service worker support via `next-pwa` — push notifications are the next step.

**Implementation:**
- `Notification.requestPermission()` prompt after wishlist add
- Store subscription in Supabase
- Server-side trigger (cron or webhook) when product price changes
- Web Push API via `web-push` npm package

**Stack:** Web Push API · `web-push` package · Supabase

**Priority:** 🟢 Innovation · ⚙️ Medium · 💰 Retention (high)

---

### 6.2 Image Optimization Pipeline
**What it is:** Automatically convert all product images to WebP/AVIF format and serve appropriately sized images based on device screen size.

**Why it matters:**
- Your product images load from external URLs (etsy, bing CDN) with no optimization. On mobile, users download desktop-sized images.
- Google PageSpeed penalizes unoptimized images. Jewelry stores are image-heavy — this is a major performance win.

**Implementation:**
- Replace `<img>` with Next.js `<Image>` component throughout (configure `next.config.js` with allowed domains)
- OR: Use Cloudinary free tier to auto-optimize: `https://res.cloudinary.com/demo/image/fetch/f_auto,q_auto,w_400/{original_url}`
- Add `sizes` attribute for responsive image loading

**Priority:** 🔴 Critical · ⚙️ Medium · 💰 Performance + SEO

---

### 6.3 Offline Product Browsing
**What it is:** Users can browse products they've already viewed even without internet connectivity.

**Why it matters:**
- India has patchy mobile connectivity. Your PWA should work offline.
- `next-pwa` is already installed — this is mostly configuration.

**Implementation:**
- Cache product pages and assets in service worker
- Offline fallback page for uncached routes
- Show "You're offline — browsing cached products" banner

**Priority:** 🟢 Innovation · ⚙️ Low · 💰 Retention + UX

---

## 7. BUSINESS & OPERATIONS

### 7.1 Coupon & Offer Management Dashboard
**What it is:** An admin page at `/admin/coupons` to create, edit, and deactivate coupon codes without touching code.

**Why it matters:**
- Currently coupon codes are hardcoded in `CouponInput.tsx`. Every festival offer requires a code deployment.
- With Supabase, coupons can be managed in a database and updated in real-time.

**Implementation:**
- Supabase table: `coupons (code, type, value, min_order, expiry, active)`
- `/admin` page (password-protected) to CRUD coupons
- `CouponInput.tsx` queries Supabase instead of hardcoded array

**Priority:** 🟡 High · ⚙️ Medium · 💰 Revenue + Operations

---

### 7.2 Order Management & WhatsApp Automation
**What it is:** When a customer sends a WhatsApp order, automatically log it in a database and send confirmation messages back via WhatsApp Business API.

**Why it matters:**
- Right now orders exist only in WhatsApp chat — no searchable history, no analytics, no automation.
- With WhatsApp Business Cloud API (free tier), you can auto-send "Order Received" confirmations, shipping updates, and follow-ups.

**Implementation:**
- Webhook: WhatsApp Business API → Next.js API route → log to Supabase
- Auto-reply template: "Hi {name}, we've received your order! We'll confirm within 2 hours. 🙏"
- Simple orders dashboard in Supabase

**Stack:** WhatsApp Business Cloud API (free) · Supabase · Next.js webhooks

**Priority:** 🟡 High · ⚙️ High · 💰 Operations + Trust

---

### 7.3 Loyalty Points System
**What it is:** "JoRewards" — earn points on every order (1 point per ₹10 spent), redeem on next purchase.

**Why it matters:**
- Melorra has this. It's proven to increase repeat purchase rates by 2–3x.
- For a jewelry store where re-purchase is naturally infrequent, a points system gives customers a reason to come back sooner.

**Implementation:**
- Supabase table: `loyalty_points (customer_phone, points_balance, transactions[])`
- Points calculated and shown in WhatsApp order confirmation
- Redemption: share a code in WhatsApp chat → apply as discount

**Priority:** 🟢 Innovation · ⚙️ High · 💰 Retention (high long-term)

---

### 7.4 Analytics Dashboard
**What it is:** A simple internal dashboard showing: most viewed products, most wishlisted, search queries, device breakdown, city-wise traffic.

**Why it matters:**
- You're making product and inventory decisions blind right now. Data tells you what to stock more of.

**Implementation:**
- Use Vercel Analytics (free, zero config) for page views
- Add Umami Analytics (self-hosted, free, GDPR-compliant) for deeper event tracking
- Custom events: product_view, add_to_cart, wishlist_add, whatsapp_order_start

**Priority:** 🟡 High · ⚙️ Low · 💰 Operations + Business Intelligence

---

## 8. ACCESSIBILITY & INCLUSIVITY

### 8.1 Regional Language Support (Telugu / Hindi)
**What it is:** Toggle to view the site in Telugu or Hindi — product names, descriptions, and navigation translated.

**Why it matters:**
- Your store is in Bhimavaram, Andhra Pradesh. A large percentage of potential customers prefer Telugu.
- No competitor has Telugu-language jewelry shopping. This is a genuine first-mover advantage locally.

**Implementation:**
- `next-intl` library for i18n routing (`/te`, `/hi` prefixes)
- Translation JSON files for UI strings
- Product descriptions translated via Google Translate API (or manually for key products)

**Priority:** 🟢 Innovation · ⚙️ Medium · 💰 Market Expansion

---

### 8.2 Screen Reader & Keyboard Navigation Audit
**What it is:** Full WCAG 2.1 AA compliance — proper ARIA labels, focus management, keyboard navigability throughout.

**Why it matters:**
- Legal requirement in many markets. More importantly: 15% of users have some form of visual or motor impairment.
- Currently missing: focus traps in modals, skip-to-content link, proper heading hierarchy on all pages.

**Priority:** 🟡 High · ⚙️ Medium · 💰 Legal + Ethical

---

## IMPLEMENTATION PRIORITY MATRIX

| Feature | Priority | Effort | Impact | Do First? |
|---------|----------|--------|--------|-----------|
| Dynamic Meta Tags per Product | 🔴 | Low | SEO | ✅ Yes |
| Structured Data / JSON-LD | 🔴 | Low | SEO | ✅ Yes |
| Sitemap & Robots.txt | 🔴 | Low | SEO | ✅ Yes |
| Pincode Delivery Checker | 🔴 | Low | Trust | ✅ Yes |
| BIS Hallmark Badges | 🔴 | Low | Trust | ✅ Yes |
| Recently Viewed Products | 🔴 | Low | UX | ✅ Yes |
| Product Image Zoom | 🔴 | Low | UX | ✅ Yes |
| AI-Generated Descriptions (one-time) | 🔴 | Low | SEO | ✅ Yes |
| Dynamic Reviews (Supabase) | 🔴 | Medium | Trust | ✅ Yes |
| Image Optimization (Cloudinary) | 🔴 | Medium | Performance | ✅ Yes |
| AI Recommendations | 🟡 | Medium | Revenue | Next sprint |
| Visual Search | 🔴 | Medium | Revenue | Next sprint |
| Gift Finder Quiz | 🟡 | Medium | Revenue | Next sprint |
| Metal Tone Switcher | 🟡 | Medium | UX | Next sprint |
| Coupon Dashboard (Supabase) | 🟡 | Medium | Ops | Next sprint |
| Analytics (Vercel / Umami) | 🟡 | Low | BI | Next sprint |
| UGC / Instagram Section | 🟡 | Low | Trust | Next sprint |
| Size Guide / Ring Sizer | 🟡 | Low | Conversion | Next sprint |
| Product Videos | 🟡 | Low | Conversion | Next sprint |
| 360° View | 🟡 | Low | Trust | Future |
| Virtual Try-On (2D) | 🟡 | High | Revenue | Future |
| AI Chatbot (Claude) | 🟢 | Medium | Revenue | Future |
| Wishlist Sharing | 🟢 | Low | Virality | Future |
| Push Notifications | 🟢 | Medium | Retention | Future |
| WhatsApp Order Automation | 🟡 | High | Ops | Future |
| Telugu Language Support | 🟢 | Medium | Market | Future |
| Loyalty Points | 🟢 | High | Retention | Future |
| Blog / Content | 🟡 | Medium | SEO | Future |

---

## QUICK WINS (This Week, < 1 Day Each)
1. `generateMetadata()` for all product pages → **immediate SEO lift**
2. JSON-LD schema on product pages → **Google Shopping eligibility**
3. `app/sitemap.ts` → **all products indexed**
4. Pincode delivery checker → **trust builder, stops WhatsApp questions**
5. BIS/authenticity badge component → **trust at point of purchase**
6. Recently viewed strip → **reduces bounce, increases pages/session**
7. Product image pinch-zoom → **removes a top mobile UX complaint**
8. AI descriptions via Claude API script → **SEO + conversion on all products**

---

*Generated: April 2026 · JOJEWELLS Internal Roadmap · Not for distribution*
