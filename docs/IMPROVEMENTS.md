# JOJEWELLS — Deep Improvement Blueprint
> A comprehensive guide covering UI/UX enhancements, accessibility, and new feature ideas for the Jewelles luxury jewelry e-commerce PWA.

---

## Table of Contents
1. [Project Summary](#1-project-summary)
2. [Current State Assessment](#2-current-state-assessment)
3. [UI/UX Improvements](#3-uiux-improvements)
4. [Accessibility — All Age Groups](#4-accessibility--all-age-groups)
5. [New Feature Ideas](#5-new-feature-ideas)
6. [Performance Enhancements](#6-performance-enhancements)
7. [Mobile Experience](#7-mobile-experience)
8. [Checkout & Conversion](#8-checkout--conversion)
9. [Content & SEO](#9-content--seo)
10. [Technical Improvements](#10-technical-improvements)
11. [Implementation Priority](#11-implementation-priority)

---

## 1. Project Summary

**JOJEWELLS** is a luxury jewelry e-commerce Progressive Web App (PWA) built with:
- **Next.js 16** (App Router, TypeScript)
- **Tailwind CSS** + **Material UI**
- **Firebase** (Auth), **localStorage** (Cart)
- **WhatsApp** as the checkout/order channel
- **Netlify** deployment

**Catalog:** 24+ products across 4 categories — Festive, Jhumkas, Gold Chains, Silver Idols

**Target Audience:** Indian jewelry shoppers, age range ~20–65, browsing via mobile

---

## 2. Current State Assessment

### What Works Well
- Clean luxury aesthetic (burgundy `#832729` + gold `#C5A059`)
- PWA installable on Android/iOS
- Cart with localStorage persistence
- WhatsApp checkout flow — familiar & low friction for Indian users
- YouTube video carousel — shows real jewelry in use
- Category-based browsing

### What Needs Improvement
| Area | Issue |
|------|-------|
| Navigation | No breadcrumbs, no search bar |
| Product Pages | Single image view, no zoom, no size guide |
| Cart | No coupon/promo code input |
| Accessibility | No font size controls, low contrast in some sections |
| Trust | No reviews, no "authenticity" badges |
| Filtering | No price range filter, no sort options |
| User Account | Login exists but no order history |
| Discoverability | No wishlist, no "you may also like" section |

---

## 3. UI/UX Improvements

### 3.1 Navigation & Header

**Current:** Logo + menu icon + cart badge

**Improvements:**

#### Search Bar (Priority: HIGH)
```
[ Logo ]  [🔍 Search jewelry, categories... ]  [♡ Wishlist]  [🛒 2]
```
- Persistent search bar visible on all pages
- Search should support product names, categories, and keywords like "silver", "gold", "Ganesh"
- Show recent searches when focused
- Show live suggestions as user types (debounced, 300ms)

#### Sticky Smart Navbar
- Navbar hides on scroll down, reappears on scroll up (saves vertical space on mobile)
- On scroll, reduce navbar height from full to compact mode (logo shrinks, fewer items show)

#### Breadcrumbs
```
Home > Categories > Silver Idols > Ganesh Idol
```
- Add breadcrumbs on all inner pages
- Helps users understand where they are and go back easily
- Critical for elderly users who lose context

#### Category Mega Menu
- Desktop: hover on "Categories" shows a dropdown with icons for each category
- Mobile: bottom sheet that slides up when tapping Categories

---

### 3.2 Home Page

**Current:** Categories → Promo Banner → Featured Products → Video Carousel → CTA Button

**Improved Layout:**
```
[1] Hero Banner (full-width, animated text + CTA)
[2] Trust Strip (Free Delivery | Authentic Jewelry | WhatsApp Support)
[3] Category Grid (2x2 on mobile, 4-column on desktop)
[4] Featured Products (horizontal scroll on mobile, grid on desktop)
[5] "Why Choose Us" Section
[6] Offer/Promo Banner (static or auto-rotating)
[7] Video Showcase (YouTube reels)
[8] Testimonials Carousel
[9] Instagram Feed Preview
[10] Newsletter / WhatsApp Subscription Banner
```

#### Hero Banner Enhancement
- Full-viewport hero with overlay text: "Crafted with Love. Worn with Pride."
- Two CTAs: "Shop Now" + "Watch Our Story" (links to YouTube)
- Rotating taglines for festive seasons (Diwali, Ugadi, Dussehra)

#### Trust Strip (NEW)
```
🚚 Free Delivery above ₹999  |  ✅ 100% Authentic  |  💬 WhatsApp Support  |  🎁 Gift Wrapping Available
```
- Single horizontal row below navbar
- Scrolling marquee on mobile

#### "Why Choose Us" Section (NEW)
Cards with icons:
- Handpicked designs
- Certified purity
- Easy WhatsApp ordering
- 7-day return policy
- Secure packaging

---

### 3.3 Product Card Redesign

**Current:** Image + Name + Price + 2 Buttons

**Enhanced Product Card:**
```
┌─────────────────────┐
│  [SALE -20%]  [♡]  │  ← Badge + Wishlist heart
│                     │
│     [Product Img]   │  ← Tap to zoom preview
│                     │
│  Ganesh Idol Silver │  ← Name
│  ⭐⭐⭐⭐⭐ (12)   │  ← Rating (NEW)
│  ₹2,499  ~~₹2,999~~ │  ← Current + struck price
│  [Add to Cart] [👁] │  ← Quick action buttons
└─────────────────────┘
```

**Improvements:**
- Discount percentage badge (auto-calculated from price vs oldPrice)
- Wishlist heart button (top-right corner)
- Rating stars display
- Quick View button (eye icon) — opens modal without leaving the page
- On hover (desktop): show second product image (front/side view)
- "Only 2 left!" badge when stock is low

---

### 3.4 Product Detail Page

**Current:** Horizontal scroll gallery + details + buttons

**Enhanced Layout:**
```
[Image Gallery] — LEFT (60% desktop) | [Product Info] — RIGHT (40% desktop)

Image Gallery:
  - Main large image with pinch-to-zoom (mobile)
  - Thumbnail strip below
  - Full-screen gallery option
  - 360° view tag if available

Product Info:
  - Product Name (large, serif)
  - Rating + Review count
  - Price (current + old + savings amount)
  - "Limited Stock" urgency tag
  - Material info (Sterling Silver / 22K Gold)
  - Size/Weight details
  - Gift Wrap option (existing, keep)
  - [Add to Wishlist] [Add to Cart] [Buy Now via WhatsApp]
  - Share buttons (WhatsApp, Instagram)

Below the fold:
  - Product Description (expandable accordion)
  - Care Instructions (expandable accordion)
  - Purity & Authenticity info
  - Shipping & Return Policy
  - Customer Reviews section
  - "You May Also Like" — 4 related products
```

**Additions:**
- Pinch-to-zoom on mobile gallery
- WhatsApp share button on product page ("Share this product")
- "Ask a Question" WhatsApp button below product info
- Delivery estimator: "Enter PIN code to check delivery date"

---

### 3.5 Collections / Category Page

**Current:** Category filter buttons + product grid

**Enhanced:**
```
[Page Header: "Silver Idols" — 12 products found]

[Filters]                    [Sort: Newest ▼]
☑ Price Range: ₹1000–₹5000
☑ Material: Silver
☐ Rating: 4+ Stars
[Apply Filters]

[Product Grid — 2 col mobile, 3–4 col desktop]
```

**Sort Options:**
- Newest First
- Price: Low to High
- Price: High to Low
- Most Popular
- Discount: Highest First

**Filter Options:**
- Price range slider (₹500 to ₹10,000)
- Category checkboxes
- Material (Gold / Silver / Both)
- Rating filter (4+ stars)

---

### 3.6 Cart Page

**Current:** Item list + Order summary + WhatsApp checkout

**Enhanced:**
```
[Cart Header — "Your Cart (3 items)"]

[Items List]
  Each item shows:
  - Image + Name + Price
  - Qty controls (- | 2 | +)
  - Gift Wrap toggle
  - Remove button
  - Subtotal per item

[Promo Code Input]          ← NEW
[  Enter coupon code  ] [Apply]

[Order Summary (sticky sidebar on desktop)]
  Subtotal:        ₹6,497
  Gift Wrap:       ₹50
  Discount (-10%): -₹649
  Tax (5%):        ₹295
  Shipping:        FREE  ← above ₹999
  ─────────────────────
  TOTAL:           ₹6,193
  
  [🛒 Continue Shopping]
  [💬 Checkout via WhatsApp]

[Trust Badges]
  🔒 Secure | 🎁 Gift Ready | 🚚 Fast Delivery
```

**New Features in Cart:**
- Promo/coupon code field
- Free shipping threshold indicator: "Add ₹200 more for FREE shipping!"
- "Save for later" option (moves item to wishlist)
- Cart expiry notice: "Items reserved for 30 minutes"
- Recently viewed products strip at bottom

---

### 3.7 Empty States

Design friendly, helpful empty states for:
- **Empty Cart:** Illustration of empty jewelry box + "Your cart is empty" + [Browse Collections] button
- **No Search Results:** "We couldn't find '[term]'" + show top categories
- **Wishlist Empty:** Heart illustration + "Save pieces you love" + [Start Shopping]

---

### 3.8 Color & Typography Refinements

**Current Palette:**
- Primary: `#832729` (burgundy)
- Accent: `#C5A059` (gold)
- Background: `#e7e7e7` / `#121212`

**Suggested Additions:**
- Cream/ivory: `#FFF8F0` — warm background for product sections
- Soft gold highlight: `#F0D080` — for badges, sale tags
- Neutral text: `#2C2C2C` — better readability than pure black
- Error/warning: `#C0392B` — for stock alerts

**Typography:**
- Headings: Keep **Playfair Display** (luxury feel)
- Body: Switch from Lato to **DM Sans** or **Nunito** — more readable at small sizes
- Price: Bold, slightly larger than description text, in `#832729`
- Category labels: Uppercase tracking (letter-spacing: 0.08em)
- Minimum body font size: **16px** (never below 14px)

---

## 4. Accessibility — All Age Groups

> Making JOJEWELLS usable and enjoyable for users aged 15 to 70+

### 4.1 Font Size & Readability

**Problems:**
- Small text on product cards
- Fixed font sizes that ignore user browser preferences

**Solutions:**
- Use `rem` units everywhere (respects browser zoom)
- Minimum body text: 16px (`1rem`)
- Product names on cards: 18px minimum
- Price text: 20px, bold
- Add **Font Size Toggle** in navbar/footer:
  ```
  A  A+  A++   (Small / Normal / Large)
  ```
  Save preference to localStorage

### 4.2 Contrast Ratios

Ensure WCAG AA compliance:
- Body text: minimum 4.5:1 contrast ratio
- Large text (headings): minimum 3:1
- Interactive elements (buttons): clearly visible focus rings
- Check gold `#C5A059` on white — may need darkening to `#A07C30` for body text

### 4.3 Touch Targets

**For elderly/motor-impaired users:**
- All buttons: minimum **48×48px** touch target
- Cart +/− buttons: enlarge to 44px minimum
- Category circles: at least 80px diameter
- Bottom navigation items: full-width tap areas

### 4.4 Language & Simplicity

- Add **Telugu / Hindi language toggle** — many target users in Andhra Pradesh prefer regional language
  ```
  [English] [తెలుగు] [हिंदी]
  ```
- Keep all labels simple: "Add to Bag" instead of "Add to Cart" if less familiar
- Avoid jargon — use plain language in product descriptions
- Price always shown in Indian number format: ₹1,49,999 not ₹149999

### 4.5 Dark Mode / High Contrast Mode

- System dark mode already supported (dark: classes in Tailwind)
- Add manual dark/light toggle in navbar
- High contrast mode option for visually impaired users

### 4.6 Screen Reader Support

- All images: descriptive `alt` text (e.g., `alt="Sterling silver Ganesh idol, 6 inches tall"`)
- Icons: `aria-label` on all icon buttons
- Cart badge: `aria-label="Cart, 3 items"`
- Form inputs: proper `<label>` associations
- Modal dialogs: `role="dialog"`, `aria-modal="true"`, trap focus inside

### 4.7 Keyboard Navigation

- Tab order should follow visual reading order
- Focus visible on all interactive elements (don't remove `outline`)
- Escape key closes modals/dropdowns
- Arrow keys navigate image gallery

### 4.8 Loading Feedback

- Show skeleton loaders instead of blank screens
- Progress indicators for cart updates
- Toast notifications for all actions ("Added to cart!", "Removed", "Wishlist saved")
- Error messages in plain language: "Something went wrong. Please try again or contact us on WhatsApp."

### 4.9 Elderly-Friendly Enhancements

- Large, clearly labeled buttons (avoid icon-only buttons without text)
- No auto-playing sounds or distracting animations
- Simple checkout process — WhatsApp is already great for this
- "Call Us" button in footer (tel: link for one-tap calling)
- Step-by-step ordering guide: "How to Order" page with 4 simple steps + screenshots

---

## 5. New Feature Ideas

### 5.1 Wishlist / Favorites (Priority: HIGH)
- Heart icon on every product card
- Saved to localStorage (no login required)
- Dedicated `/wishlist` page
- Share wishlist via WhatsApp link
- "Add all to cart" button on wishlist page

### 5.2 Product Search with Filters (Priority: HIGH)
- Full-text search across product names, descriptions, categories
- Instant results as you type (client-side search with Fuse.js)
- Filter by category, price, material
- Voice search support (Web Speech API) — helpful for elderly users

### 5.3 Order Tracking via WhatsApp (Priority: MEDIUM)
- After WhatsApp order sent, show confirmation screen:
  - Order summary
  - Expected delivery: 3–5 days
  - WhatsApp message template for follow-up

### 5.4 Customer Reviews & Ratings (Priority: HIGH)
- Star rating (1–5) per product
- Written review + optional photo
- Store in Firebase Firestore
- Show average rating + count on product card and detail page
- "Verified Buyer" badge
- Filter reviews by rating

### 5.5 Smart Recommendations (Priority: MEDIUM)
- "You May Also Like" — based on current product's category
- "Frequently Bought Together" — curated pairs
- "Recently Viewed" — localStorage-based history (last 8 products)
- "Complete the Look" — e.g., buy a chain + matching earrings

### 5.6 Size & Weight Guide (Priority: MEDIUM)
- Popup/modal with ring size chart
- Chain length guide (with visual: 16", 18", 20" necklace on neck)
- Weight/purity information for each product
- Material care guide

### 5.7 Seasonal Collections / Offers (Priority: MEDIUM)
- Automatic festive banners (Diwali, Ugadi, Ganesh Chaturthi)
- Flash sale countdown timer:
  ```
  SALE ENDS IN: 02:14:33 ⏰
  ```
- "New Arrivals" badge on products added in last 30 days
- Curated collection pages: "Diwali Gifting", "Wedding Jewelry"

### 5.8 Gift Registry / Gifting Features (Priority: MEDIUM)
- Create a gift registry (share link with family)
- "This is a Gift" flag at checkout → custom message card
- Gift wrapping already exists — make it more prominent
- Occasion selector: Birthday / Anniversary / Wedding / Festival

### 5.9 Loyalty Points System (Priority: LOW)
- "JoCoins" — earn points per purchase
- 1 ₹ spent = 1 JoCoin
- Redeem 100 JoCoins = ₹10 off
- Show points balance in user profile

### 5.10 Live Chat / AI Assistant (Priority: LOW)
- WhatsApp button already exists — enhance with pre-filled messages
- Quick FAQ bot: "What's your return policy?" → instant answer
- Product recommendation chatbot: "Looking for something for my mother's birthday under ₹3000" → shows curated options

### 5.11 Appointment Booking (Priority: LOW)
- "Visit Our Store" section
- Book a slot to visit the physical store in Bhimavaram
- Time slot picker + name/phone form
- Sends confirmation via WhatsApp

### 5.12 Social Proof Features (Priority: MEDIUM)
- "X people viewing this right now" (simulated or real Firebase presence)
- "Sold 47 times this month" badge
- Instagram feed embed on homepage
- User-generated photos: let buyers share photos with their purchase

### 5.13 Augmented Reality Try-On (Priority: FUTURE)
- AR feature to virtually "try on" earrings and necklaces
- Use device camera + WebAR (8th Wall or Google Model Viewer)
- "Try On" button on eligible product pages

### 5.14 Subscription / Reorder (Priority: LOW)
- Monthly jewelry subscription box
- Remind me to reorder: "Set a reminder for [product] for Diwali next year"

---

## 6. Performance Enhancements

### 6.1 Image Optimization
- All product images: use **Next.js `<Image />`** component with:
  - `width` + `height` set (prevents layout shift)
  - `loading="lazy"` for below-fold images
  - `priority` for hero/banner images
  - `sizes` for responsive images
- Convert images to **WebP** format (30–50% smaller than JPEG)
- Serve different sizes: 400w for mobile, 800w for tablet, 1200w for desktop

### 6.2 Code Splitting
- All heavy components (ProductPage, Cart) should be dynamically imported
- `dynamic(() => import(...), { loading: () => <Skeleton /> })`
- Reduce initial JS bundle size

### 6.3 Caching Strategy
- Product data is static — cache products.json at edge level
- Images: long cache headers (1 year + cache-busting via filename hash)
- Service Worker: cache product images for offline browsing

### 6.4 Core Web Vitals Targets
| Metric | Target | Current Status |
|--------|--------|---------------|
| LCP (Largest Contentful Paint) | < 2.5s | Needs optimization |
| FID (First Input Delay) | < 100ms | Likely fine |
| CLS (Cumulative Layout Shift) | < 0.1 | At risk (images) |
| TTFB (Time to First Byte) | < 800ms | Netlify CDN helps |

---

## 7. Mobile Experience

### 7.1 Bottom Navigation Bar
Replace hamburger menu with persistent bottom nav for mobile:
```
[🏠 Home]  [🔍 Search]  [♡ Wishlist]  [🛒 Cart]  [👤 Profile]
```
- Fixed at bottom of viewport
- Active state indicator (gold underline or filled icon)
- Cart badge on Cart icon

### 7.2 Swipe Gestures
- Product images: swipe left/right in gallery
- Cart items: swipe left to reveal "Remove" button
- Collections: swipe between category tabs

### 7.3 Pull to Refresh
- On collections/category pages, pull down to refresh products
- Useful when new products are added

### 7.4 One-Handed Usability
- Primary actions (Add to Cart, Buy Now) at bottom of screen — reachable with thumb
- Floating action buttons (existing WhatsApp, Cart) — keep them
- Avoid placing important controls at top corners

### 7.5 Haptic Feedback
- Use `navigator.vibrate()` on add-to-cart action (short 50ms buzz)
- Success confirmation vibration (100ms) on WhatsApp checkout initiation

### 7.6 Offline Mode
- Service worker already configured — enhance to:
  - Cache the full product catalog
  - Show "You're offline" banner when no connectivity
  - Allow browsing cached products while offline
  - Queue add-to-cart actions offline, sync when online

---

## 8. Checkout & Conversion

### 8.1 WhatsApp Checkout Enhancement

**Current message format:** Basic product list

**Enhanced WhatsApp message:**
```
🛍️ *New Order from JOJEWELLS*

Hello! I'd like to place the following order:

1. *Ganesh Silver Idol* x1 — ₹2,499
2. *Gold Chain Classic* x2 — ₹4,998
   └ 🎁 Gift Wrap requested

💰 *Order Total:*
Subtotal: ₹7,497
Gift Wrap: ₹100
Tax (5%): ₹380
Shipping: FREE
*TOTAL: ₹7,977*

📦 Promo Code: DIWALI10 (-₹750)
🎯 *FINAL TOTAL: ₹7,227*

📍 Deliver to: [Customer fills this]
👤 Name: [Customer fills this]

Thank you! 🙏
```

### 8.2 Checkout Progress Indicator
```
[1. Cart] → [2. Address] → [3. Confirm] → [4. WhatsApp]
```
Multi-step checkout process before WhatsApp handoff:
- Step 1: Cart review
- Step 2: Name + Address + Phone (save to localStorage)
- Step 3: Order confirmation screen
- Step 4: Launch WhatsApp with pre-filled message

### 8.3 Saved Address
- After first order, save address to localStorage
- Pre-fill address on next checkout
- "Use saved address" toggle

### 8.4 Urgency & Scarcity
- "Only 3 left in stock!" — on product page and cart
- "X people have this in their cart" 
- Flash sale timer on home banner
- "Free delivery offer ends tonight at midnight"

### 8.5 Abandonment Recovery
- If cart has items and user hasn't purchased in 24 hours:
  - Show "You left something behind!" banner on next visit
  - WhatsApp opt-in for reminder (manual — user initiates)

---

## 9. Content & SEO

### 9.1 SEO Metadata
Each page should have:
```typescript
export const metadata: Metadata = {
  title: "Silver Ganesh Idol | Buy Online | JOJEWELLS",
  description: "Shop authentic sterling silver Ganesh idol...",
  openGraph: {
    images: [{ url: productImage }],
    type: "product",
  },
  twitter: { card: "summary_large_image" }
}
```

### 9.2 Structured Data (JSON-LD)
Add product structured data for Google Shopping:
```json
{
  "@type": "Product",
  "name": "Ganesh Silver Idol",
  "image": [...],
  "offers": {
    "@type": "Offer",
    "price": "2499",
    "priceCurrency": "INR"
  },
  "aggregateRating": { ... }
}
```

### 9.3 Blog / Content Section (Future)
- "Jewelry Care Tips" articles
- "What to gift for Diwali" guides
- Drives organic search traffic

### 9.4 Sitemap & Robots.txt
- Auto-generate sitemap.xml with all product and category URLs
- robots.txt allowing all crawlers

---

## 10. Technical Improvements

### 10.1 Move Products to Database
**Current:** `products.json` static file

**Recommended:** Firebase Firestore
```
Collection: products
  Document: product-id
    - name, subtitle, category, price, oldPrice
    - images: string[]
    - description, stockCount, rating, reviewCount
    - createdAt, updatedAt
```

Benefits:
- Admin can add/edit products without code deploy
- Real-time stock tracking
- Easy sorting and filtering queries

### 10.2 Admin Dashboard
Simple admin panel (Firebase + protected route):
- Add/Edit/Delete products
- View orders received
- Upload product images (Firebase Storage)
- Manage promo codes

### 10.3 User Authentication Enhancement
**Current:** Firebase Auth initialized but minimal use

**Implement:**
- Email/Phone OTP login (common in India — no password needed)
- Google Sign-In
- After login:
  - Sync wishlist to Firestore
  - View order history
  - Saved addresses
  - Loyalty points balance

### 10.4 Analytics
- Firebase Analytics for user behavior
- Track: page views, product views, add-to-cart events, WhatsApp checkout initiations
- Funnel analysis: Home → Product → Cart → Checkout

### 10.5 Error Handling
- Global error boundary (catches React crashes)
- 404 page with search bar + popular categories
- Network error toast: "Check your internet connection"
- Form validation with clear error messages in red

### 10.6 Environment Variables
- Move Firebase config, WhatsApp number from code to `.env.local`
- Never commit API keys to git

### 10.7 Testing
- Unit tests for CartContext (add/remove/update qty)
- E2E tests (Playwright) for critical paths:
  - Browse → Add to Cart → Checkout
  - Search → Filter → Product Page

---

## 11. Implementation Priority

### Phase 1 — Quick Wins (1–2 weeks)
| Task | Impact | Effort |
|------|--------|--------|
| Font size minimum 16px, use rem | High | Low |
| Add alt text to all images | High | Low |
| Wishlist with localStorage | High | Medium |
| Bottom navigation bar (mobile) | High | Medium |
| Trust strip (Free delivery, Authentic) | Medium | Low |
| Discount badge on product cards | Medium | Low |
| Empty cart state design | Medium | Low |
| Toast notifications for all actions | Medium | Low |

### Phase 2 — Core Features (2–4 weeks)
| Task | Impact | Effort |
|------|--------|--------|
| Search bar with Fuse.js | High | Medium |
| Price range filter + sort | High | Medium |
| Reviews & ratings (Firebase) | High | High |
| Enhanced WhatsApp checkout message | High | Low |
| Multi-step checkout with address save | High | Medium |
| "You May Also Like" recommendations | Medium | Medium |
| Language toggle (Telugu/Hindi) | High | High |
| Coupon code system | Medium | Medium |

### Phase 3 — Growth Features (1–2 months)
| Task | Impact | Effort |
|------|--------|--------|
| Firebase Firestore for products | High | High |
| Admin dashboard | High | High |
| User accounts + order history | High | High |
| OTP login (phone number) | High | Medium |
| Loyalty points (JoCoins) | Medium | High |
| Seasonal collection pages | Medium | Medium |
| Blog / content section | Medium | High |
| Gift registry | Medium | Medium |

### Phase 4 — Future / Advanced
| Task | Impact | Effort |
|------|--------|--------|
| AR Try-On | Very High | Very High |
| AI chatbot recommendations | Medium | High |
| Subscription box | Medium | High |
| Store appointment booking | Low | Medium |

---

## Quick Reference Checklist

### Accessibility Checklist
- [ ] All images have descriptive alt text
- [ ] Font sizes use `rem` units, minimum 16px body
- [ ] Color contrast WCAG AA compliant
- [ ] All buttons minimum 48×48px touch area
- [ ] Focus rings visible on all interactive elements
- [ ] Keyboard navigation works throughout
- [ ] Screen reader labels on icon buttons
- [ ] Language toggle available (EN / Telugu / Hindi)
- [ ] Font size A / A+ / A++ toggle in UI

### UI/UX Checklist
- [ ] Search bar visible on all pages
- [ ] Breadcrumbs on inner pages
- [ ] Wishlist heart on every product card
- [ ] Loading skeletons instead of blank screens
- [ ] Empty states designed for cart, wishlist, search
- [ ] Toast/snack notifications for all cart actions
- [ ] Bottom navigation bar on mobile
- [ ] Sort and filter on collection pages
- [ ] "Only X left" urgency badges

### Performance Checklist
- [ ] All images use Next.js `<Image>` component
- [ ] Product images in WebP format
- [ ] LCP < 2.5s (measured on mobile 4G)
- [ ] CLS < 0.1 (image dimensions set)
- [ ] Lazy load below-fold components

---

*Document created: April 2026*
*Project: JOJEWELLS Luxury Jewelry E-Commerce*
*Stack: Next.js 16, Tailwind CSS, Firebase, WhatsApp Checkout*
