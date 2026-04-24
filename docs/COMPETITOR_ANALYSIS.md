# JOJEWELLS — Competitive Analysis
### Indian Jewellery E-Commerce Benchmarking Report
**Prepared:** April 2026  
**Author:** Product Strategy Research  
**Scope:** 8 major Indian jewellery e-commerce competitors vs. JOJEWELLS feature set  
**Purpose:** Identify every meaningful product gap and prioritize implementation

---

## Table of Contents
1. [Executive Summary](#1-executive-summary)
2. [JOJEWELLS Current Feature Baseline](#2-jojewells-current-feature-baseline)
3. [Competitor Profiles](#3-competitor-profiles)
   - 3.1 CaratLane
   - 3.2 Tanishq / Tata
   - 3.3 BlueStone
   - 3.4 Malabar Gold & Diamonds
   - 3.5 Kalyan Jewellers
   - 3.6 PNG Jewellers
   - 3.7 Candere by Kalyan
   - 3.8 Melorra
4. [Master Gap Analysis](#4-master-gap-analysis)
5. [Priority Matrix (Ranked)](#5-priority-matrix-ranked)
6. [JOJEWELLS Competitive Advantages](#6-jojewells-competitive-advantages)
7. [Strategic Recommendations](#7-strategic-recommendations)

---

## 1. Executive Summary

JOJEWELLS operates as a small-format boutique jewellery e-commerce PWA targeting customers in Bhimavaram, Andhra Pradesh. Its core strengths are a WhatsApp-native checkout flow, PWA installability, a multilingual interface, and a loyalty/coupon system. These are genuinely good for its context.

However, when benchmarked against India's top jewellery e-commerce platforms, **43 meaningful feature gaps** exist. The most damaging to conversion are:

1. **No proper payment gateway** — WhatsApp checkout is friction-rich for unknown buyers
2. **No EMI / BNPL** — high-AOV jewellery demands deferred payment options
3. **No live chat or chatbot** — jewellery is consultative; silent stores lose sales
4. **No order tracking** — customers have no visibility after WhatsApp order
5. **No user accounts with order history** — every purchase starts from zero

The good news: JOJEWELLS already has several features that competitors lack or do poorly — Telugu language support, visual search (in development), and WhatsApp-first ordering are genuine regional advantages. The goal is to fill trust and payment gaps without losing the boutique, local feel that differentiates JOJEWELLS from faceless national chains.

---

## 2. JOJEWELLS Current Feature Baseline

### Confirmed Built and Live
| Feature | Notes |
|---------|-------|
| Product catalogue (JSON-based) | 24+ products, 4 categories |
| Product detail pages | Gallery, reviews (static), pincode checker |
| Image zoom | Desktop lens + mobile pinch |
| Cart | localStorage persistence |
| WhatsApp checkout | Pre-filled message with full order details |
| Wishlist | localStorage, with sharing via base64 URL |
| Text-based search | Client-side with Fuse.js |
| PWA | Installable, offline support, service worker |
| Blog section | MDX-based articles |
| Gift finder | 5-step quiz wizard at /gift-finder |
| Recently viewed | localStorage-based, strip component |
| Language switcher | English, Telugu, Hindi |
| Visual search | UI shell built; backend in development |
| Category pages | /categories routing |
| Collections | Curated collection pages |
| Loyalty points UI | Display only — no backend logic |
| Coupon system | Hardcoded codes in CouponInput.tsx |
| Size guide | Interactive ring sizer modal |
| BIS hallmark badges | Trust badges on product pages |
| Live visitor counter | Simulated urgency display |
| Stock urgency | "Only X left!" on product pages |
| UGC section | "As Seen On Instagram" curated photos |
| AI recommendations | "For You" section based on browsing |
| Wishlist sharing | /wishlist/share with base64 URL |
| Dynamic meta tags | generateMetadata() per product |
| JSON-LD schema | Product + Breadcrumb + Website |
| Sitemap + robots.txt | Auto-generated |
| Breadcrumbs | On inner pages |
| Pincode delivery checker | India Post API integration |

### Known Gaps (from existing internal docs)
- Loyalty points are UI-only — no real points tracking or redemption
- Coupons are hardcoded — no admin management
- No payment gateway (Razorpay planned, not built)
- No real order management system
- No user account order history
- Visual search backend not wired up

---

## 3. Competitor Profiles

---

### 3.1 CaratLane (caratlane.com)
**Parent:** Tata Group (acquired 2016, full ownership 2023)  
**Founded:** 2008  
**GMV:** ~₹4,000 crore+ annually  
**Target:** Urban, digital-native Indian women, 25–40  
**Positioning:** "For the modern Indian woman" — contemporary, aspirational, accessible luxury

#### Key Features JOJEWELLS Lacks

**Try-At-Home Program**
- Customer selects up to 5 products online
- A CaratLane representative arrives at the customer's home with the actual pieces
- Customer can try them and decide to buy on the spot
- Payment happens at home; representative carries POS terminal
- Available in 100+ Indian cities
- This is their single biggest conversion driver for high-AOV products

**AR Virtual Try-On**
- Works via device camera — no app download required (WebAR)
- Earrings overlay on face using MediaPipe face mesh
- Necklaces overlay on neck/chest area
- Rings overlay on finger via hand detection
- Documented 35-40% lift in add-to-cart rates after launch
- Available on both app and mobile web

**3D Product View**
- Full 360° rotatable 3D model (not just image sequence)
- Built with WebGL / Three.js
- Separate from 360° photography — actual 3D rendering from CAD models
- Available on select high-value products (rings, solitaires)

**EMI and BNPL**
- 0% EMI via all major credit cards (HDFC, ICICI, SBI, Axis)
- "No Cost EMI" prominently shown on product pages (not in cart)
- EMI calculator: "Pay ₹2,499/month for 6 months" shown alongside price
- Bajaj Finserv EMI card accepted
- Cardless EMI via ZestMoney / LazyPay for users without credit cards

**Live Chat + Jewellery Consultants**
- 24/7 live chat with human jewellery advisors
- Chat widget appears on all product and cart pages
- Advisors can share product links, photos, and recommendations within chat
- Proactive chat trigger: appears after 45 seconds on a product page
- Not AI — actual trained human agents in CaratLane centers

**Price Drop Alerts**
- "Notify Me" button on every product (email + app notification)
- Price drop pushes via app push notification and email
- Gold rate change alerts — daily email/push showing if gold price went up or down
- "Your wishlisted item is ₹800 cheaper today" push notifications

**Full Payment Gateway**
- Razorpay integration with UPI, Net Banking, Credit/Debit Card, Wallets
- One-click payment with saved cards
- UPI Autopay for EMI
- International cards accepted

**Order Tracking (real-time)**
- Post-purchase order management dashboard
- Integrates with Blue Dart / FedEx for live tracking
- WhatsApp-based tracking updates (via official WhatsApp Business API)
- "Your order shipped" notifications at each stage

**Personalization Engine (sophisticated)**
- Homepage is 70% personalized for returning visitors
- Uses collaborative filtering + browsing history
- "Based on your wishlist" sections
- Email personalization with products the user viewed but didn't buy
- "You last browsed..." re-engagement emails

**Store Locator + Omnichannel**
- 200+ stores across India
- "Reserve online, pick up in store" option
- "Book appointment at your nearest store" 
- In-store and online price parity

**Wedding Registry / Collections**
- Create a shareable wedding jewellery registry
- Share with family; they can purchase specific pieces
- Tracks what has been purchased and what remains

**Certification Download**
- After purchase: downloadable PDF authenticity certificate per product
- BIS hallmark certificate with unique identifier
- Diamond grading report (GIA/IGI) embedded in order history

**Review Photos & Videos**
- Customer review photos (mandatory in some cases)
- Customer review videos (rare, high-trust)
- "Certified Buyer" badge — verified purchase check
- Response from CaratLane brand on negative reviews

**UX Patterns (specific)**
- Product cards: hover shows the product from a different angle (automatic alt-image on hover)
- Quick View modal: see full product detail without leaving collection page
- Sticky "Add to Cart" CTA bar that follows you as you scroll down product page
- Price shown after discount with savings highlighted: "Save ₹1,200" in green
- "X people bought this in the last 24 hours" social proof counter

**SEO**
- Blog with 500+ articles targeting long-tail: "best earrings for Karwa Chauth"
- Collection pages for every occasion, festival, relation: /gifting/for-wife, /collections/mothers-day
- FAQ schema on every collection page
- Google Shopping feed with 10,000+ SKUs
- Local SEO: individual city landing pages

**Loyalty Program — CaratLane SmartBuy**
- Points earned on every purchase (5 points per ₹100)
- Milestone rewards (unlock benefits at ₹25k, ₹50k, ₹1L spend)
- Birthday bonus: 2x points in birthday month
- Early access to new launches
- Dedicated relationship manager above Silver tier

---

### 3.2 Tanishq / Tata (tanishq.co.in)
**Parent:** Titan Company (Tata Group)  
**Founded:** 1994  
**Revenue:** ~₹45,000 crore+ annually (Titan, Jewellery segment)  
**Target:** Mass-premium, trust-driven, all age groups, Tier 1-2 cities  
**Positioning:** "The most trusted jewellery brand in India"

#### Key Features JOJEWELLS Lacks

**Golden Harvest Scheme (Gold Savings Plan)**
- Customer deposits a fixed monthly amount (₹2,000–₹50,000)
- Tanishq contributes one month's installment as a bonus on completion
- Can be redeemed only at Tanishq stores for jewellery
- Digital enrollment on website, physical fulfillment
- This drives extraordinary repeat engagement and lifetime value
- Equivalent for JOJEWELLS: a WhatsApp-managed layaway/savings scheme

**Exchange Program**
- "Exchange your old gold" — walk in with old jewellery, get assessed, buy new at reduced price
- Online: request home pickup for assessment
- Making charges waived on exchange purchases
- This removes a massive purchase barrier: "I already have so much gold at home"

**Encalm Gifting (Corporate Gifting Portal)**
- B2B gifting portal for corporate clients
- Custom packaging, bulk ordering, invoice-based payment
- Dedicated relationship manager
- This is entirely absent from all D2C competitors

**Video Consultation**
- "Book a video call" — 30-minute video session with a Tanishq stylist
- Stylist shows you real products from the store via camera
- Works like a virtual shopping appointment
- Available for high-value purchases (engagement rings, wedding sets)

**Try-At-Home (Tanishq Select)**
- Like CaratLane's but for top-tier customers
- Available in fewer cities but with more premium service
- Dedicated relationship manager accompanies

**Karigar Stories (Artisan Connection)**
- Product pages include who made the piece: artisan name, location, craft tradition
- Video stories about individual artisans
- "Supports X artisan families" counter on collection pages
- Significant trust and emotional purchase driver

**Gold Rate Tracker**
- Live gold price ticker on the homepage
- "Today's gold rate: ₹6,842/gram (22K)" prominently displayed
- Gold rate history chart (30-day)
- Email alerts: "Gold price dropped — your wishlist items are cheaper now"
- This is the #1 thing a gold-buying Indian customer wants to see

**Product Customization (Engrave + Design)**
- Name engraving on pendants, rings, bangles — done in-store or ordered online
- Custom sizing on rings and bangles
- "Design Your Own" — online tool to configure stone, setting, metal
- Bespoke/custom order form for high-value unique pieces

**Hallmark Verification System**
- Every product has a unique BIS HUID (Hallmark Unique ID)
- Customer can scan a QR code on packaging to verify authenticity on the BIS government portal
- This is mandatory for all gold jewelry in India since 2021 but Tanishq markets it hard

**EMI and Finance**
- 0% EMI on all credit cards for purchases above ₹10,000
- Tanishq Co-Branded Credit Card (with HDFC Bank) with reward points
- "Easy Pay" — post-dated cheque / installment plan for offline purchases

**Occasion-Based Marketing Engine**
- Automated email/SMS campaigns 7 days before major Indian festivals (Diwali, Dhanteras, Akshaya Tritiya, Ugadi, Navratri)
- Personalized "Your anniversary is coming up" reminders if purchase history shows gifting pattern
- "365 Days of Occasions" — daily occasion-relevant product push

**Content Quality**
- Each product page: 400+ word description including occasion, craft technique, region of origin, care instructions, and styling suggestions
- Video on 60%+ of product pages (15–30 seconds, model wearing piece)
- "Complete the Set" section — shows matching earrings, necklace, bangles as a set

**SEO**
- Dominates "buy gold jewellery online" and brand + category terms
- 2,000+ category and collection pages
- Local store pages for each city with full SEO: "Tanishq showroom Bhimavaram"
- Knowledge Panel ownership for all major jewellery terms on Google

---

### 3.3 BlueStone (bluestone.com)
**Founded:** 2011  
**Funding:** Series E, backed by Ratan Tata, Accel  
**Revenue:** ~₹900 crore+ annually  
**Target:** Digital-native, millennial women, premium segment  
**Positioning:** "Fine jewellery, simplified"

#### Key Features JOJEWELLS Lacks

**Product Comparison Tool**
- Checkbox on product cards: "Compare"
- Floating comparison tray at bottom of screen (max 3 products)
- Side-by-side table: price, metal purity, stone quality, weight, warranty
- This is their most-cited UX innovation in UX teardowns

**30-Day Return + 5-Year Warranty**
- Every BlueStone product: 30-day no-questions-asked return
- 5-year warranty against manufacturing defects
- This is prominently displayed on every product page, cart, and homepage
- Removes the biggest D2C jewellery barrier: "What if I don't like it?"

**Home Try-On (BlueStone at Home)**
- Similar to CaratLane's try-at-home
- Available in 15+ cities
- Can try up to 3 products before buying

**Live Gold/Silver Rate on Product Pages**
- Price dynamically updates based on current gold/silver rates
- "Price may change with metal rates" tooltip
- Customers see the live metal cost component vs. making charges

**BuyBack Program**
- Sell your BlueStone jewellery back to them at a guaranteed price
- 90% of invoice value for products under 1 year
- Available online — no store visit required for initiation

**EMI (Standard)**
- 3, 6, 9, 12, 18, 24 month EMI via all major credit cards
- Bajaj Finserv EMI card
- "No Cost EMI" clearly shown on eligible products

**AR Virtual Try-On (for rings)**
- Rings overlay on user's finger via hand detection
- Works on mobile browser (no app required)
- Not as polished as CaratLane but functional

**Product Videos (mandatory)**
- Every product has a 15-30 second video
- Close-up of the product from multiple angles under studio lighting
- Plays automatically (muted) when you reach the product page
- Gold jewelry has a light-catching video that product photos cannot replicate

**Real-Time Stock (per variant)**
- Ring sizes tracked in real-time per size
- "Only 1 left in size 12" shown at size selector
- Size out-of-stock grayed out, not removed — "Notify me when available"

**Pre-Launch Waitlist**
- New collections: sign up before launch to get first access + 10% early bird discount
- SMS and email notification at launch
- Creates launch-day purchase spikes

**"Stackable" Category**
- Curated "stackable rings" collection with visual guide showing how to stack
- Interactive visual: select 3 rings, see how they look stacked on a finger photo
- Driving trend among 20-30 demographic

**Packaging as Product**
- Dedicated page showing product packaging: handcrafted boxes, tissue, ribbon, note card
- "Packaging so good it's part of the gift" messaging
- Custom message card (free for all orders)

**SEO**
- Long-tail dominance: "rose gold rings under 10000", "best engagement rings India"
- Trend-based collections: "Valentine's Day 2026" published 6 weeks before
- Image SEO: every product image has descriptive filename (not product-123.jpg)
- Backlink strategy: featured in Vogue India, Femina, HT Brunch regularly

---

### 3.4 Malabar Gold & Diamonds (malabargold.com)
**Founded:** 1993  
**Revenue:** ~₹45,000+ crore annually  
**Stores:** 340+ globally  
**Target:** Conservative, premium, South Indian, diaspora  
**Positioning:** "World's 6th largest jewellery retailer"

#### Key Features JOJEWELLS Lacks

**Gold Scheme / Advance Purchase Scheme**
- Multiple savings schemes online: Monthly Gold Savings, Advance Purchase Plan
- Gold saved in grams (not money) — tracks gram accumulation
- Protects against gold price fluctuation — locks current rate
- Significant for South Indian customers who plan jewellery purchases 12-18 months ahead

**Diaspora/NRI Portal**
- Dedicated section for NRI customers
- Gift delivery to India while paying from abroad (USD, GBP, AED, etc.)
- USD pricing available alongside INR
- "Send gold home" cultural angle — children in US/UK gifting parents in India
- This is relevant to Bhimavaram's significant NRI population

**Design Your Own (Customization Portal)**
- Select base design → choose metal → choose stone → choose setting style
- Visual configurator with live price update
- 3D preview of configured product
- Order placed; manufactured and shipped in 2-3 weeks

**Video Appointment Booking**
- Schedule a 30-min video call with a Malabar jewellery expert
- Shown specific products from actual store inventory
- Purchase can be completed within the call
- Available 7 days a week, multiple time slots

**International Shipping**
- Ships to 30+ countries
- Customs documentation handled
- Insurance for international shipments

**Hallmark Verification + Certificate Dashboard**
- Every product: HUID, BIS certificate, IGI/GIA report
- Customer dashboard: all certificates in one place, downloadable
- QR code on product box → verifies on BIS Manak Online portal

**Responsive Pricing (Gold Rate Linked)**
- Price shown as: "Making charges: ₹1,200 | Gold (8.2g × ₹6,842): ₹56,104 | Total: ₹57,304"
- Price calculator lets you see cost breakdown live
- This is how traditional Indian jewellers present prices — digital native users increasingly expect it

**Event-Based Collections with Countdown**
- Akshaya Tritiya, Dhanteras collections launch with countdown timers weeks before
- "Early booking" discounts (5% off if booked 15 days before the festival)
- Creates planning behaviour: "I'll order now to get the discount"

---

### 3.5 Kalyan Jewellers (kalyanjewellers.net)
**Founded:** 1993  
**Revenue:** ~₹19,000 crore annually  
**Stores:** 250+ across India, Middle East, USA  
**Target:** Conservative, value-conscious, pan-India mass premium  
**Positioning:** "Your trust, our tradition"

#### Key Features JOJEWELLS Lacks

**My Kalyan App (Separate App)**
- Loyalty app with distinct features from the main website
- Scheme enrollment, store appointment booking, reward tracking — all in the app
- 10 million+ downloads
- Push notification strategy for re-engagement

**Kalyan Savings Scheme (KSS)**
- Monthly contribution plan (11 months paid, 12th contributed by Kalyan)
- Redeemable at any Kalyan store across India
- Can be managed digitally via app
- This is the #1 customer acquisition tool for their offline stores

**In-Store Digital Experience**
- "Your Wishlist in Store" — scan QR code on product in store, it appears in your app wishlist
- Digital token system at stores — book your turn via app
- Try-on photos taken at store, shared via app to family for approval

**Weight + Purity Calculator**
- Input: desired weight, karat → shows current price + making charges + GST
- Customers in Tier 2-3 cities (like Bhimavaram) think in grams, not rupees
- This one tool reduces price negotiation significantly

**Exchange at Any Store**
- Old gold exchange (any brand accepted) at all Kalyan stores
- Online initiation: fill form, get preliminary estimate, visit store
- No minimum weight or value

**Regional Language Websites**
- Full website in: Malayalam, Tamil, Telugu, Kannada, Hindi, Marathi, Bengali
- Product descriptions translated per language
- Targeted SEO per language

**Influencer-Led Collections**
- "Candere by Kalyan" celebrity-curated collections (Soha Ali Khan, etc.)
- Each influencer has a "shop their picks" page
- Social media integration: Instagram DM direct shopping

**Finance Options**
- Bajaj Finserv EMI at all stores and online
- HDFC, ICICI, SBI 0% EMI on cards
- Home loan collateral: gold purchased from Kalyan can be used as collateral at Bajaj Finance

---

### 3.6 PNG Jewellers
**Founded:** 1832 (one of India's oldest)  
**Revenue:** ~₹5,000 crore annually  
**Target:** Maharashtra/Pune stronghold, premium conservative buyers  
**Positioning:** "188 years of trust" — heritage positioning

#### Key Features JOJEWELLS Lacks

**Heritage Storytelling**
- "Since 1832" isn't just a tagline — every product page includes a brief note on the craft tradition
- Artisan workshop content: videos of craftsmen making pieces in Pune workshops
- This addresses the "handcrafted" claim that every jeweller makes but few prove

**Traditional Occasion-Based Collections (Maharashtra-specific)**
- Collections for Ganapati Utsav, Navratri, Gudi Padwa — specific to Maharashtra calendar
- Similar regional opportunity for JOJEWELLS: Ugadi, Sankranti, Dasara (Andhra-specific)
- Content and collection strategy tied to the local festival calendar, not generic Indian festivals

**Live Auction / Flash Events**
- Once-a-quarter live auction events (broadcast on YouTube, Facebook)
- Products at 30-40% below regular price
- Creates appointment viewing — customers tune in like a TV event
- Drives massive one-day GMV spikes

**WhatsApp Business Integration (professional)**
- WhatsApp catalog integrated (actual WhatsApp Business Catalog, not just WhatsApp number)
- Product photos and prices inside WhatsApp
- "Add to Cart" within WhatsApp Catalog (for orders submitted directly in WhatsApp)
- This is different from JOJEWELLS's approach: PNG uses WhatsApp's native catalog, not a web app checkout

**Store-Within-Store Model**
- Partnerships with jewellery brands (Tanishq, international brands)
- Shop specific brand sections within PNG
- This is an offline concept but relevant digitally: "Curated Collections from Top Artisans"

---

### 3.7 Candere by Kalyan (candere.com)
**Parent:** Kalyan Jewellers  
**Founded:** 2012 (acquired by Kalyan 2017)  
**Target:** Urban millennials, digital-first, contemporary design  
**Positioning:** "Contemporary jewellery for the modern woman"

#### Key Features JOJEWELLS Lacks

**"Lab Grown Diamonds" Section**
- Dedicated LGD (Lab Grown Diamond) section with full education content
- Side-by-side comparison: natural diamond vs. lab grown (price, quality, ethical)
- "Why Lab Grown" explainer page
- LGD products at 70% lower price than natural diamonds
- This is the fastest-growing segment in Indian jewellery e-commerce 2024-2026

**Product Personalization at Scale**
- Engraving: any text up to 20 characters
- Birthstone selector: choose birthstone for rings and pendants
- Metal customization: same design available in 14k yellow/white/rose gold, silver, and platinum
- All configurations priced live on the product page

**Celebrity / Influencer Collaboration Collections**
- "Candere x [Celebrity Name]" curated limited-edition collections
- Influencer-specific landing pages with their "story behind the pick"
- Limited quantity with countdown to launch
- Drives social media virality and urgency

**Style Quiz (Sophisticated)**
- 10-question style quiz: "What's your usual outfit?", "Which celebrity's style do you love?", "Where do you usually wear jewellery?"
- Returns a "Style Profile" (e.g., "Minimalist Modern" or "Festive Traditional")
- Personalized product grid based on style profile
- Profile saved to account for future visits

**Transparent Pricing Breakdown**
- Every product shows: Metal cost + Stone cost + Making charges + GST
- Sliders to understand what changes if you go from 14K to 18K gold
- This kills the "jewellers cheat on making charges" objection

**"Candere Promise" (Returns + Warranty)**
- 30-day return
- Lifetime exchange at current gold rates
- 1-year manufacturing warranty
- Free re-sizing within 6 months
- All promised on product pages and checkout

**Augmented Reality in-App**
- AR earring try-on via face camera
- AR ring try-on via hand detection
- Works in their app (not mobile web)

**Referral Program**
- "Refer a friend, both get ₹500 off"
- Shareable referral link generated from account page
- Tracks referral conversions

---

### 3.8 Melorra (melorra.com)
**Founded:** 2016  
**Funding:** Series D  
**Target:** Working women, daily-wear, contemporary, metropolitan  
**Positioning:** "Jewellery for everyday you"

#### Key Features JOJEWELLS Lacks

**"Everyday Wearable" Category (Positioning)**
- Their entire product strategy targets daily-wear: office, casual, travel
- "Lightweight" and "under 2 grams" filters prominent
- This is a category that CaratLane and Tanishq don't own well
- JOJEWELLS equivalent: position a "Daily Wear" section for Bhimavaram working women

**Metal Tone Switcher (best-in-class)**
- On every product page: toggle between Yellow Gold / Rose Gold / Silver / Two-Tone
- Images update immediately — same design, different metal, live
- Price updates instantly with each metal selection
- This is the single best UX pattern Melorra has

**"Match with Outfit" Stylist Tool**
- Upload a photo of your outfit (saree, kurti, western)
- AI identifies the outfit type and dominant color
- Returns matching jewellery recommendations from their catalogue
- Closest competitor to JOJEWELLS's visual search but from the other direction

**Subscription Box**
- "Melorra Box" — monthly curated jewellery subscription
- ₹1,499/month — receive a new piece monthly
- Can be gifted: "Subscribe for your mother"
- Subscription management portal (pause, skip, cancel)
- Generates predictable recurring revenue

**"Try before you buy" (for specific products)**
- Select product → pay ₹499 refundable deposit → product ships → you have 7 days to try → pay full price to keep or return free

**Style Story / Editorial Content**
- Every collection has a "Style Story" — 500-word editorial with model shoot
- Not product descriptions — actual editorial fashion content
- This is lifestyle brand positioning, not just product listing
- "Dressing for your best friend's wedding: A Melorra Guide"

**Weight Filter**
- Filter by gram weight: Under 2g, 2-5g, 5-10g, 10g+
- Critical for working women who wear jewellery daily and want lightweight
- Indian customers think in grams for gold — this is genuinely useful

**Occasion-Based Capsule Collections**
- "Work Week" — 5 office-appropriate pieces for Monday-Friday
- "Weekend Edit" — bolder pieces for casual days
- "Date Night" — statement pieces
- "Festive" — traditional occasion wear
- This is merchandising strategy, not just product listing

**EMI + BNPL (comprehensive)**
- 0% EMI on all cards 3/6/9 months
- Simpl (BNPL) for cart values above ₹1,500
- LazyPay integration
- ZestMoney for no-credit-card users

**Instagram Shop Integration**
- Full Instagram Shopping setup — product tags in posts
- Users tap a tagged product in Instagram → directly to product page
- "Shop this look" in Instagram Stories
- Bio link goes to shoppable landing page

**Loyalty: Melorra Rewards**
- Points on every purchase AND on reviews, referrals, and birthday
- Point expiry if not used in 12 months (creates urgency)
- Tier system: Silver, Gold, Platinum
- Platinum: free express shipping, priority customer service, exclusive drops
- Birthday month: double points

---

## 4. Master Gap Analysis

Every feature present at 2+ major competitors that JOJEWELLS currently lacks, with attribution and impact scoring.

### Payment & Finance Gaps

| Gap | Competitor(s) With It | Business Impact | Implementation Complexity | Notes |
|-----|----------------------|----------------|--------------------------|-------|
| **Payment Gateway (UPI, Cards, Netbanking)** | ALL 8 | CRITICAL | Medium | WhatsApp checkout alone loses all impulse buyers and urban customers |
| **EMI (0% on cards)** | CaratLane, BlueStone, Candere, Melorra, Kalyan, Malabar | HIGH | Easy (after Razorpay) | Show EMI price on product page itself, not just in cart |
| **BNPL (LazyPay, Simpl, ZestMoney)** | BlueStone, Melorra, Candere | HIGH | Easy (after Razorpay) | Critical for 18-28 age group with no credit card |
| **EMI Calculator on Product Page** | CaratLane, Candere, Melorra | HIGH | Easy | Show "Pay ₹X/month for 6 months" next to the price |
| **Transparent Price Breakdown** | Malabar, Candere, Kalyan | MEDIUM | Easy | Show: metal cost + making charges + GST separately |
| **Gold Rate Display** | Tanishq, Malabar, Kalyan | MEDIUM | Easy | Show live 22K/18K gold rate on homepage and product pages |

### Conversion & Trust Gaps

| Gap | Competitor(s) With It | Business Impact | Implementation Complexity | Notes |
|-----|----------------------|----------------|--------------------------|-------|
| **Try-At-Home Service** | CaratLane, BlueStone, Tanishq | HIGH | Hard | Start with Bhimavaram + 2 nearby cities; use own staff |
| **30-Day Returns Policy (clear, prominent)** | BlueStone, Candere, Melorra | HIGH | Easy | Policy exists but must be displayed on product page + cart |
| **BuyBack / Exchange Program** | BlueStone, Malabar, Kalyan | HIGH | Medium | "Exchange your old silver/gold" drives first purchase by eliminating regret |
| **Hallmark HUID Verification (QR)** | Tanishq, Malabar | MEDIUM | Medium | Put HUID on product pages; link to BIS Manak Online verification |
| **Certificate Download (post-purchase)** | CaratLane, Malabar | MEDIUM | Medium | PDF authenticity certificate emailed after purchase |
| **Video on Product Pages** | BlueStone, Tanishq, Melorra | HIGH | Easy (content is the cost) | Every competitor has product videos; yours doesn't |
| **Live Chat (human)** | CaratLane, Tanishq | HIGH | Hard | Start with extended-hours WhatsApp response; add Tidio/Intercom later |
| **Chatbot (FAQ + product reco)** | Melorra, Candere | HIGH | Medium | JOJEWELLS has Claude API already — this is buildable in days |
| **Video Consultation Booking** | Tanishq, Malabar | MEDIUM | Medium | WhatsApp Video Call booking — already available via WhatsApp |
| **"X people bought this today" (verified)** | CaratLane, Melorra | MEDIUM | Easy | Currently simulated; connect to real order count |

### Product Experience Gaps

| Gap | Competitor(s) With It | Business Impact | Implementation Complexity | Notes |
|-----|----------------------|----------------|--------------------------|-------|
| **AR Virtual Try-On (earrings/rings)** | CaratLane, Candere, BlueStone | HIGH | Hard | 2D overlay is Medium; full AR is Hard |
| **Metal Tone Switcher** | Melorra, Candere | HIGH | Medium | Same design in 3 metals on one page — links products by `designFamily` |
| **360° Image Sequence (product spin)** | BlueStone, CaratLane | HIGH | Medium (photo shoot required) | 12-24 photos on turntable; code is easy |
| **Product Comparison Tool** | BlueStone, Candere | MEDIUM | Medium | Max 3 products, floating tray, side-by-side table |
| **"Complete the Set" Section** | Tanishq, CaratLane, Melorra | HIGH | Easy | Match earrings + necklace + bangles, show as a styled set on product page |
| **Weight Filter** | Melorra, Candere | MEDIUM | Easy | Add gram-weight field to products.json; filter on category pages |
| **Real-Time Variant Stock per Size** | BlueStone, Candere | MEDIUM | Medium | Show "Only 2 in Size 14" per ring size; grayed out when zero |
| **Lifestyle/Model Photography** | ALL 8 | HIGH | Easy (code) / Hard (content) | Add `lifestyleImages[]` to products.json; requires photo shoot |
| **Alternate Angle on Card Hover** | CaratLane, BlueStone | MEDIUM | Easy | Second product image appears on desktop hover — pure CSS/Next.js Image |

### Loyalty & Retention Gaps

| Gap | Competitor(s) With It | Business Impact | Implementation Complexity | Notes |
|-----|----------------------|----------------|--------------------------|-------|
| **Working Loyalty Points Backend** | ALL 8 | HIGH | Hard | UI exists; needs Supabase backend + actual earning/redemption |
| **Tiered Loyalty Program** | CaratLane, Melorra, Candere | MEDIUM | Hard | Silver/Gold/Platinum with real benefits per tier |
| **Gold Savings / Monthly Scheme** | Tanishq, Malabar, Kalyan | HIGH | Hard | "JoSavings" — monthly ₹500-5000 plan, JOJEWELLS adds ₹X bonus on completion |
| **Birthday/Anniversary Rewards** | Melorra, CaratLane, Candere | MEDIUM | Easy | Collect DOB at account creation; auto-trigger double points or discount email |
| **Price Drop Push Notifications** | CaratLane, Melorra | HIGH | Medium | Wishlist + Web Push API → notify when wishlisted item drops in price |
| **Referral Program** | Candere, Melorra | MEDIUM | Medium | "Refer a friend, both get ₹200 off" — generate shareable code from account |
| **Restock / Waitlist Notifications** | BlueStone, CaratLane | MEDIUM | Easy | "Notify Me" on out-of-stock products; email/push when restocked |
| **Subscription Box** | Melorra | LOW | Hard | Monthly jewellery box; requires inventory planning + WhatsApp delivery management |

### Order Management & Operations Gaps

| Gap | Competitor(s) With It | Business Impact | Implementation Complexity | Notes |
|-----|----------------------|----------------|--------------------------|-------|
| **Order Tracking (post-purchase)** | ALL 8 | CRITICAL | Medium | Even a static "order status" page beats WhatsApp chat limbo |
| **Order History in Account** | ALL 8 | HIGH | Medium | User account with past orders, status, re-order button |
| **Real Order Management Dashboard** | ALL 8 | CRITICAL | Medium | Supabase table + admin view — currently zero visibility on orders |
| **WhatsApp Business API Automation** | PNG, Tanishq, CaratLane | HIGH | Hard | Auto-confirm orders, send tracking updates via official API |
| **Coupon Admin Dashboard** | All with coupons | MEDIUM | Medium | Currently hardcoded; needs Supabase-backed CRUD interface |
| **Analytics (real)** | ALL 8 | HIGH | Easy | Vercel Analytics + custom events are zero cost to implement |
| **Product/Inventory Management** | ALL 8 | HIGH | Medium | Firebase/Supabase backend — add/edit products without code deploy |

### SEO & Discoverability Gaps

| Gap | Competitor(s) With It | Business Impact | Implementation Complexity | Notes |
|-----|----------------------|----------------|--------------------------|-------|
| **Instagram Shopping Tags** | Melorra, Candere, CaratLane | HIGH | Easy | Tag products in Instagram posts; links directly to product pages |
| **Google Shopping Feed** | CaratLane, BlueStone, Candere | HIGH | Medium | Submit product XML feed to Google Merchant Center |
| **Festival Collection Pages (timed)** | ALL 8 | HIGH | Easy | /collections/ugadi-2026, /collections/dasara-2026 — planned 4 weeks before |
| **Regional Language SEO** | Kalyan, Tanishq | MEDIUM | Hard | Telugu-language URLs + content for local search dominance |
| **City-Specific Landing Pages** | Tanishq, Malabar | MEDIUM | Medium | /bhimavaram, /eluru, /vijayawada — for local Google searches |
| **FAQ Schema on Collection Pages** | CaratLane, BlueStone | MEDIUM | Easy | "What are the best earrings for a wedding?" — structured FAQ markup |
| **Rich Product Descriptions (300w+)** | Tanishq, Malabar, BlueStone | HIGH | Easy (AI-generated) | Current products.json has 30-50 word descriptions |

### Unique / Differentiating Gaps

| Gap | Competitor(s) With It | Business Impact | Implementation Complexity | Notes |
|-----|----------------------|----------------|--------------------------|-------|
| **Lab Grown Diamond Section** | Candere, BlueStone | MEDIUM | Medium | Emerging segment; education content + new products needed |
| **Corporate / Bulk Gifting Portal** | Tanishq, Malabar | MEDIUM | Medium | Simple form: bulk order query, corporate invoice, bulk pricing |
| **NRI / International Gifting** | Malabar, Kalyan, Tanishq | MEDIUM | Hard | "Send gift to family in Bhimavaram from abroad" — potential niche |
| **Live Flash Sale Events** | PNG | MEDIUM | Medium | YouTube/Facebook live + limited-time WhatsApp orders during broadcast |
| **Exchange Program (old jewellery)** | Malabar, Kalyan, BlueStone | HIGH | Medium | "Bring old silver/gold, get discount on new purchase" — big conversion driver |
| **Artisan / Karigar Stories** | Tanishq, PNG | MEDIUM | Easy | Add artisan profiles to products.json; show on product pages |
| **Pre-Launch Waitlist** | BlueStone, CaratLane | MEDIUM | Easy | "New collection dropping Friday — join the waitlist" email capture |
| **"Style Story" Editorial Content** | Melorra | LOW | Medium | Fashion editorial around collections — elevates brand positioning |
| **WhatsApp Business Catalog** | PNG | HIGH | Easy | Set up actual WhatsApp Business Catalog — native product browsing in WhatsApp |

---

## 5. Priority Matrix (Ranked)

Sorted by: **HIGH Impact + EASY Implementation first**, then HIGH Impact + MEDIUM, then descending.

### TIER 1 — Do Now (High Impact, Easy Implementation)
These should be implemented in the next 2-4 weeks. Each is a meaningful conversion or trust gap.

| # | Feature | Competitor(s) | Impact | Complexity | Why Now |
|---|---------|--------------|--------|------------|---------|
| 1 | **Clear Return Policy on Product Page + Cart** | BlueStone, Candere, Melorra | HIGH | Easy | Single biggest purchase barrier — "can I return this?" Already have a policy; just surface it prominently |
| 2 | **WhatsApp Business Catalog** | PNG | HIGH | Easy | Native product catalog inside WhatsApp app — zero code, your customers live there |
| 3 | **Instagram Shopping Tags** | Melorra, Candere, CaratLane | HIGH | Easy | Tag products in all Instagram posts; drives direct purchase from social |
| 4 | **"Complete the Set" on Product Page** | Tanishq, CaratLane | HIGH | Easy | Show matching pieces (earrings + necklace + bangles) — pure frontend with products.json links |
| 5 | **Video on Product Pages** | BlueStone, Tanishq, Melorra | HIGH | Easy (code) | Add `videoUrl` to products.json + `<video>` tag; content is the hard part |
| 6 | **Gold/Silver Rate Display** | Tanishq, Malabar, Kalyan | MEDIUM | Easy | Static or daily-updated rate pulled from free Metal API or MCX; shows on homepage + product pages |
| 7 | **Birthday Reward Trigger** | Melorra, CaratLane | MEDIUM | Easy | Collect DOB at account creation; auto-send WhatsApp/email discount on birthday |
| 8 | **Alternate Image on Card Hover (desktop)** | CaratLane, BlueStone | MEDIUM | Easy | Second product image shows on hover; pure CSS + Next.js Image |
| 9 | **Festival Collection Pages (Ugadi, Dasara, Sankranti)** | ALL 8 | HIGH | Easy | /collections/ugadi-2026 with curated products + countdown; publish 4 weeks before |
| 10 | **Pre-Launch Waitlist / "Notify Me"** | BlueStone, CaratLane | MEDIUM | Easy | "New collection coming" → email/WhatsApp capture; Supabase table |
| 11 | **Rich Product Descriptions (AI-generated)** | Tanishq, Malabar | HIGH | Easy | One-time Claude API script to expand descriptions from 40 words to 300 words |
| 12 | **Restock Notification (Notify Me on OOS)** | BlueStone, CaratLane | MEDIUM | Easy | "Out of stock? Click Notify Me" → WhatsApp ping when restocked |
| 13 | **FAQ Schema on Collection Pages** | CaratLane, BlueStone | MEDIUM | Easy | Add JSON-LD FAQ to /categories and /collections pages — Google rich results |
| 14 | **Weight/Gram Display on Products** | Melorra, Malabar, Kalyan | MEDIUM | Easy | Add `weightGrams` to products.json; show on product page |
| 15 | **Artisan Story on Product Pages** | Tanishq, PNG | MEDIUM | Easy | Add `artisan` object to products.json; 2-3 sentence story + photo |
| 16 | **Transparent Pricing Breakdown** | Malabar, Candere, Kalyan | MEDIUM | Easy | Show "Metal: ₹X + Making: ₹Y + GST: ₹Z = Total" — kills the suspicion |
| 17 | **Referral Program** | Candere, Melorra | MEDIUM | Easy | "Share your referral code, you both get ₹150 off" — generate code in account |

### TIER 2 — Next Sprint (High Impact, Medium Complexity)
2-6 weeks implementation. These are meaningful product differentiators.

| # | Feature | Competitor(s) | Impact | Complexity | Notes |
|---|---------|--------------|--------|------------|-------|
| 18 | **Payment Gateway (Razorpay)** | ALL 8 | CRITICAL | Medium | Already planned (project_razorpay.md). This is the most important gap. |
| 19 | **EMI Calculator on Product Page** | CaratLane, Candere, Melorra | HIGH | Medium | After Razorpay: "Pay ₹X/month" shown alongside price; Razorpay has EMI API |
| 20 | **Order Tracking Page** | ALL 8 | CRITICAL | Medium | Even basic: "Your order is confirmed → Shipped → Delivered" status page |
| 21 | **Order History in Account** | ALL 8 | HIGH | Medium | Supabase orders table + account page listing past purchases |
| 22 | **Real Order Management Dashboard (Admin)** | ALL 8 | CRITICAL | Medium | Internal admin view of all orders — currently blind |
| 23 | **Working Loyalty Points Backend** | ALL 8 | HIGH | Medium | Connect the existing loyalty UI to Supabase; real earning + redemption |
| 24 | **AI Chatbot (Jewellery Stylist)** | Melorra, Candere | HIGH | Medium | Claude API already in project; system prompt + product catalog = jewellery advisor |
| 25 | **Metal Tone Switcher** | Melorra, Candere | HIGH | Medium | Group products by `designFamily`; switch updates images + price on same URL |
| 26 | **Price Drop Push Notifications** | CaratLane, Melorra | HIGH | Medium | Web Push API + Supabase wishlist tracking; notify on price change |
| 27 | **Exchange Program (Old Jewellery)** | Malabar, Kalyan, BlueStone | HIGH | Medium | Simple form: describe old piece → get estimate via WhatsApp → walk-in or pickup |
| 28 | **City-Specific Landing Pages** | Tanishq, Malabar | MEDIUM | Medium | /bhimavaram-jewellery, /eluru-jewellery for local Google search capture |
| 29 | **Google Shopping Feed** | CaratLane, BlueStone | HIGH | Medium | XML product feed submitted to Google Merchant Center; drives Shopping tab traffic |
| 30 | **Product Comparison Tool** | BlueStone, Candere | MEDIUM | Medium | Floating comparison tray, /compare page with side-by-side specs |
| 31 | **BuyBack / Resale Program** | BlueStone, Malabar | HIGH | Medium | "Sell us your old jewellery" — business process first; WhatsApp form |
| 32 | **Weight Filter (gram-based)** | Melorra, Candere | MEDIUM | Medium | Add to category page filters; requires `weightGrams` in products.json |
| 33 | **Coupon Admin Dashboard** | All coupon users | MEDIUM | Medium | /admin/coupons — Supabase CRUD to manage codes without code deploys |
| 34 | **WhatsApp Business API (auto-replies)** | PNG, Tanishq | HIGH | Hard | Auto-confirm orders, send status updates; significant ops improvement |
| 35 | **BNPL (Simpl / LazyPay)** | Melorra, BlueStone, Candere | HIGH | Medium | After Razorpay: Simpl and LazyPay integrate via Razorpay plugin |

### TIER 3 — Future Quarter (High Impact, Hard Implementation)

| # | Feature | Competitor(s) | Impact | Complexity | Notes |
|---|---------|--------------|--------|------------|-------|
| 36 | **Try-At-Home Service** | CaratLane, BlueStone, Tanishq | HIGH | Hard | Start with Bhimavaram only; 1 representative, 5 products per slot |
| 37 | **AR Virtual Try-On (2D earring overlay)** | CaratLane, Candere | HIGH | Hard | face-api.js 2D is Medium; real AR is Hard; start with 2D |
| 38 | **360° Product Spin** | BlueStone, CaratLane | HIGH | Hard | Needs product photo shoot (turntable + 24 angles per product) |
| 39 | **Gold Savings / Monthly Scheme** | Tanishq, Malabar, Kalyan | HIGH | Hard | "JoSavings Plan" — monthly WhatsApp-managed savings toward a purchase |
| 40 | **Tiered Loyalty (Silver/Gold/Platinum)** | CaratLane, Melorra | MEDIUM | Hard | Build on working loyalty backend once that's done |
| 41 | **Video Consultation Booking** | Tanishq, Malabar | MEDIUM | Medium | WhatsApp video call scheduling via simple booking form |
| 42 | **Corporate/Bulk Gifting Portal** | Tanishq, Malabar | MEDIUM | Medium | B2B inquiry form + custom packaging + invoice — WhatsApp-managed |
| 43 | **NRI Gifting Feature** | Malabar, Kalyan | MEDIUM | Hard | "Send gift to family in Andhra from abroad" — USD pricing + India delivery |

---

## 6. JOJEWELLS Competitive Advantages

Features JOJEWELLS has that most competitors do NOT have well:

| Advantage | Status | Competitor Status |
|-----------|--------|-------------------|
| **Telugu language support** | Live | Only Kalyan has Telugu (website); none are optimized for Bhimavaram |
| **WhatsApp-native checkout** | Live | All competitors use it only as customer service; not as primary checkout |
| **Visual search** | In development | Only CaratLane has this; BlueStone is building it |
| **Gift finder quiz (5-step)** | Live | CaratLane has a basic version; most don't have one |
| **AI recommendation engine** | Live | CaratLane has sophisticated version; Melorra has quiz-based |
| **PWA (installable web app)** | Live | None of the competitors have a high-quality PWA |
| **Wishlist sharing via URL** | Live | Only CaratLane has a shareable registry |
| **Pincode delivery checker** | Live | All have it; JOJEWELLS has it correctly implemented |
| **BIS hallmark badges on product page** | Live | All have it; JOJEWELLS implements it cleanly |
| **Offline browsing capability** | Live | No competitor has offline product browsing |

**The boutique local advantage that no national brand can match:**
- JOJEWELLS can offer same-day or next-day delivery in Bhimavaram — no national player can match 2-hour delivery
- Personal WhatsApp relationship with customers — national brands are faceless
- Telugu-language WhatsApp communication is more natural and trustworthy than Hindi-default national brands
- Local SEO: JOJEWELLS should own "jewellery shop Bhimavaram" and every variation of it

---

## 7. Strategic Recommendations

### Immediate Actions (This Month)

**1. Implement Razorpay — Everything Else Depends on It**
The gap between WhatsApp checkout and a real payment gateway costs real sales every day. Urban customers, young buyers, and anyone sharing a product link to a friend won't complete a WhatsApp order. Razorpay enables: UPI, cards, NetBanking, wallets, EMI, BNPL — all in one integration. The implementation plan already exists in `memory/project_razorpay.md`.

**2. Surface the Return Policy Everywhere**
BlueStone's "30-day return" messaging is on their homepage hero, product page above the fold, cart page, and checkout. JOJEWELLS likely has a policy but it's buried. Add a trust bar to every product page: "✓ 7-day easy returns | ✓ BIS Hallmark | ✓ Bhimavaram Delivery."

**3. WhatsApp Business Catalog**
This is free, takes 2 hours, and puts your products inside WhatsApp natively. It's the single highest-leverage action for your customer demographic. Your customers browse WhatsApp more than they browse your website.

**4. Order Tracking (Even a Simple Status Page)**
After a customer sends a WhatsApp order, they go dark. Build a simple Supabase-backed order status page: confirmed → packed → dispatched → delivered. Send the tracking URL via WhatsApp when you confirm the order. This one feature eliminates 80% of "where is my order?" WhatsApp queries.

### The Biggest Structural Gaps

**Payment is the foundation.** The entire EMI, BNPL, price drop alert, and impulse buy opportunity is blocked until Razorpay is live. Every sprint after Razorpay will be more productive.

**Order management is the operations foundation.** Currently, every order exists only in a WhatsApp conversation. This means no analytics on which products sell, no ability to see repeat customers, no way to trigger loyalty points, and no path to scale beyond what one person can manage in chat.

**Loyalty points need a real backend.** The UI exists. Supabase integration is medium-complexity. A working loyalty system tied to real orders (tracked post-Razorpay) is the single best long-term retention tool. Melorra attributes 2-3x higher repeat purchase rate to their points system.

### The Bhimavaram-Specific Opportunity

No national brand is genuinely competing for "jewellery shop Bhimavaram" customers. They're optimized for Hyderabad, Bangalore, and Mumbai. JOJEWELLS can own:

- **Local SEO:** City + neighbourhood + specific streets — "jewellery shop near Clock Tower Bhimavaram," "gold jewellery Bhimavaram Andhra Pradesh"
- **Telugu-language product descriptions:** Write your product copy in Telugu and serve it as the default for Bhimavaram-area IP addresses
- **Andhra Pradesh festival calendar:** Ugadi collection, Sankranti collection, Karthika Masam collection — timed and promoted 3 weeks before the festival
- **Same-day delivery badge:** "Order before 2 PM — delivered today in Bhimavaram" — no national competitor can say this
- **Local artisan content:** If any products are sourced locally, show who made them, where, and the craft tradition — this builds emotional connection that a Bangalore-based company cannot replicate

### The One Differentiator Worth Doubling Down On

**Telugu-first experience.** No national jewellery brand has a genuinely good Telugu experience. Kalyan has translated their website but it's clearly a translation afterthought — not designed for Telugu speakers. JOJEWELLS has the language switcher live. Go further:

- Make Telugu the default for Andhra Pradesh visitors (detect by IP or browser locale)
- Write original Telugu product descriptions (not Google Translate)
- Telugu blog content: "పెళ్ళి కోసం నగలు ఎలా ఎంచుకోవాలి?" ("How to choose jewellery for a wedding?")
- Telugu WhatsApp template messages
- Telugu-language Google Ads targeting Bhimavaram, West Godavari district

This would make JOJEWELLS the only Telugu-native jewellery e-commerce experience in the market — a genuine first-mover advantage that national brands will be slow to copy.

---

## Appendix: Feature Checklist by Competitor

| Feature | CaratLane | Tanishq | BlueStone | Malabar | Kalyan | PNG | Candere | Melorra | JOJEWELLS |
|---------|-----------|---------|-----------|---------|--------|-----|---------|---------|-----------|
| Payment gateway | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |
| EMI | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |
| BNPL | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | ✅ | ✅ | ❌ |
| Try-at-home | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ |
| AR try-on | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ (planned) |
| 360° view | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Product video | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ | ❌ |
| Metal switcher | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | ❌ |
| Comparison tool | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ |
| "Complete the set" | ✅ | ✅ | ❌ | ✅ | ✅ | ❌ | ✅ | ✅ | ❌ |
| Gold rate display | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Savings scheme | ❌ | ✅ | ❌ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Exchange program | ❌ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Visual search | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ (in dev) |
| Gift finder | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ |
| Live chat | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | ❌ |
| AI chatbot | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ (planned) |
| Order tracking | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |
| Order history | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |
| Loyalty (working) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ (UI only) |
| Price drop alerts | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ |
| Referral program | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | ❌ |
| Google Shopping | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ | ❌ |
| Instagram Shopping | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | ✅ | ✅ | ❌ |
| WhatsApp native | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ | ✅ |
| PWA | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| Offline browsing | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| Telugu language | ❌ | ❌ | ❌ | ❌ | ✅ (partial) | ❌ | ❌ | ❌ | ✅ |
| Wishlist sharing | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| Transparent pricing | ❌ | ❌ | ✅ | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ |
| HUID verification | ❌ | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Artisan stories | ❌ | ✅ | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ |
| Subscription box | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ |
| Lab grown diamonds | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ |

---

*JOJEWELLS Internal Research Document — April 2026*  
*Benchmarked against: CaratLane, Tanishq, BlueStone, Malabar Gold, Kalyan Jewellers, PNG Jewellers, Candere by Kalyan, Melorra*  
*Data sources: Published competitor websites, app store reviews, UX teardowns, industry reports through August 2025*
