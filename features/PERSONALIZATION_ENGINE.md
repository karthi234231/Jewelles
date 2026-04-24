# PERSONALIZATION_ENGINE — Feature Design Document
**JOJEWELLS | Version 1.0 | Author: Engineering Team | Date: 2026-04-23**

---

## Executive Summary

The JOJEWELLS Personalization Engine transforms the existing `ForYou` component — currently a local-storage-only, category-affinity model — into a production-grade recommendation system that incorporates collaborative filtering signals, server-side event persistence, real-time model inference, and a privacy-preserving architecture compliant with India's Digital Personal Data Protection (DPDP) Act 2023. The engine serves two goals: increasing session depth (pages per visit) and increasing add-to-cart conversion by surfacing items the user is statistically likely to buy, rather than items that merely belong to a vaguely browsed category.

For JOJEWELLS specifically, the product catalogue is small (currently <200 SKUs) but semantically rich: category, material (gold/silver/imitation), occasion (wedding/daily/festive), price tier, and visual style all carry strong signal. This means content-based filtering — using product attributes rather than user-to-user similarity — will outperform collaborative filtering until the platform reaches ~1,000 monthly active users with purchase history. The architecture is designed to begin with content-based + behavioural signals (Phase 1), layer in collaborative filtering via pgvector embeddings (Phase 2), and introduce server-side A/B testing for recommendation variants (Phase 3). The existing `useRecommendations` hook and `ForYou` component are preserved and progressively enhanced without breaking changes.

---

## User Stories

1. **As a returning customer who always buys gold chains**, I want my "For You" feed to show gold chains and complementary items (matching earrings, bangles), not random categories.
2. **As a first-time visitor with no history**, I want to see "Trending Now" — bestsellers and high-discount items — rather than a blank or random feed.
3. **As a customer who added an item to their wishlist last week**, I want the recommendation engine to remember my preference even after I close and reopen the browser (server-side persistence).
4. **As a customer on the homepage**, I want the "For You" section to update within 1 second of me adding a product to cart during the same session, so the feed feels responsive to my actions.
5. **As a customer who purchases for weddings**, I want occasion-based recommendations: when I view bridal sets, the engine should also surface matching hair accessories and anklets.
6. **As a privacy-conscious customer**, I want to be able to opt out of personalisation and see only generic bestsellers, without deleting my account.
7. **As the marketing team**, I want to run A/B tests on two recommendation algorithms (category-affinity vs. price-tier-affinity) and measure which produces higher add-to-cart rates.
8. **As the engineering team**, I want the recommendation API to return results in under 200ms (p95) to avoid any visible loading delay on the homepage.

---

## Technical Architecture

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                            CLIENT LAYER                                      │
│                                                                              │
│  ForYou (existing)      ProductPage           Category Pages                │
│  ┌──────────────────┐   ┌──────────────────┐  ┌──────────────────────────┐  │
│  │ ForYou Component │   │ "You May Also    │  │ "Based on your browsing" │  │
│  │ (enhanced)       │   │  Like" Section   │  │  sidebar                 │  │
│  └────────┬─────────┘   └────────┬─────────┘  └─────────────┬────────────┘  │
│           └──────────────────────┴─────────────────────────┘               │
│                                  │                                          │
│                    usePersonalization() hook                                 │
│                    (replaces useRecommendations for server-backed mode)      │
│                    BehaviorTracker (invisible, fires on user actions)        │
└──────────────────────────────────┼───────────────────────────────────────────┘
                                   │ /api/recommendations (GET)
                                   │ /api/events (POST, batched)
┌──────────────────────────────────▼───────────────────────────────────────────┐
│                         API LAYER                                            │
│                                                                              │
│  GET  /api/recommendations?userId=&context=homepage&limit=8&variant=A       │
│  POST /api/events/batch                (flush queued client events)          │
│  POST /api/events/single               (immediate: cart_add, purchase)      │
│  GET  /api/personalization/preference  (opt-out status)                     │
│  POST /api/personalization/preference  (set opt-out)                        │
│  GET  /api/ab-test/assignment          (get variant for session)            │
└──────────────────┬──────────────────────────────────┬────────────────────────┘
                   │                                  │
┌──────────────────▼──────────────────┐  ┌───────────▼───────────────────────┐
│          SCORING ENGINE             │  │           SUPABASE                 │
│          (Next.js API route,        │  │                                    │
│           runs in-process)          │  │  behaviour_events                 │
│                                     │  │  user_profiles (aggregated)       │
│  Phase 1: ContentBasedScorer        │  │  ab_test_assignments              │
│  Phase 2: CollaborativeScorer       │  │  recommendation_cache             │
│           (pgvector cosine sim)     │  │  personalization_preferences      │
│  Phase 3: EnsembleScorer            │  └───────────────────────────────────┘
│           (weighted blend)          │
└─────────────────────────────────────┘
```

---

## Algorithm Design

### Phase 1: Enhanced Content-Based Filtering

**Improvements over existing `useRecommendations`:**

1. **Server-side event persistence** — events no longer die with the browser tab
2. **Multi-signal product vectors** — beyond category, incorporate price tier, occasion tags, material
3. **Recency decay** — same as existing (1.0 → 0.7 → 0.3 → 0.1 over hour/day/week/older)
4. **Anti-repetition** — already-purchased products suppressed for 30 days

**Product feature vector (for each product):**

```typescript
interface ProductVector {
  productId: string;
  category: string;         // 'gold-chains', 'earrings', 'bangles', etc.
  material: 'gold' | 'silver' | 'imitation' | 'gemstone';
  priceTier: 'budget' | 'mid' | 'premium';  // <1500, 1500-5000, >5000
  occasionTags: string[];   // ['bridal', 'daily', 'festive', 'office']
  hasDiscount: boolean;
  imageCount: number;       // proxy for product quality
  avgRating?: number;       // from reviews table
  reviewCount?: number;
}

// Normalised category co-occurrence weights (handcrafted for jewellery domain)
const CATEGORY_AFFINITY: Record<string, string[]> = {
  'gold-chains': ['earrings', 'bangles', 'pendants'],
  'earrings': ['gold-chains', 'bangles', 'rings'],
  'bangles': ['earrings', 'anklets', 'rings'],
  'bridal-sets': ['earrings', 'maang-tikka', 'bangles', 'anklets'],
  'rings': ['earrings', 'bangles'],
  'pendants': ['gold-chains', 'earrings'],
};
```

**Scoring function:**

```typescript
function scoreProduct(
  product: ProductVector,
  userProfile: UserProfile,
  viewedIds: Set<string>
): number {
  if (viewedIds.has(product.productId)) return 0;

  let score = 0;

  // Primary category affinity (0–1.0)
  score += (userProfile.categoryScores[product.category] ?? 0) * 1.0;

  // Secondary: co-occurrence boost for related categories
  const relatedCategories = CATEGORY_AFFINITY[userProfile.topCategory] ?? [];
  if (relatedCategories.includes(product.category)) score += 0.3;

  // Price tier affinity (do not show ₹20,000 items to a ₹1,000 buyer)
  if (product.priceTier === userProfile.dominantPriceTier) score += 0.2;

  // Occasion match
  const occasionOverlap = product.occasionTags.filter(
    t => userProfile.occasionAffinities.includes(t)
  ).length;
  score += occasionOverlap * 0.15;

  // Discount bonus (always relevant in Indian market)
  if (product.hasDiscount) score += 0.1;

  // Social proof
  if ((product.avgRating ?? 0) >= 4.5) score += 0.05;
  if ((product.reviewCount ?? 0) >= 5) score += 0.05;

  return score;
}
```

### Phase 2: Collaborative Filtering with pgvector

Once sufficient purchase data exists (target: 500+ orders), introduce user-item embeddings stored in Supabase with the `vector` extension:

```sql
CREATE EXTENSION IF NOT EXISTS vector;

-- User embedding: 64-dimensional vector representing purchase/browsing preferences
ALTER TABLE user_profiles ADD COLUMN embedding vector(64);

-- Product embedding: 64-dimensional vector representing item characteristics
CREATE TABLE product_embeddings (
  product_id    TEXT PRIMARY KEY,
  embedding     vector(64) NOT NULL,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ANN index for fast nearest-neighbour search
CREATE INDEX ON product_embeddings USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 50);

-- Find 10 products most similar to a target product (for "Similar Items" widget)
CREATE OR REPLACE FUNCTION similar_products(
  p_product_id TEXT,
  p_limit INTEGER DEFAULT 10
)
RETURNS TABLE (product_id TEXT, similarity FLOAT)
LANGUAGE sql AS $$
  SELECT pe2.product_id, 1 - (pe2.embedding <=> pe1.embedding) AS similarity
  FROM product_embeddings pe1
  CROSS JOIN product_embeddings pe2
  WHERE pe1.product_id = p_product_id
    AND pe2.product_id != p_product_id
  ORDER BY pe2.embedding <=> pe1.embedding
  LIMIT p_limit;
$$;
```

Embeddings are computed offline (weekly batch job) using a lightweight Python script with `sentence-transformers` on product title + category + description, then upserted into Supabase.

### Cold Start Solution (New Users)

| Signal Available | Strategy |
|-----------------|----------|
| No signals at all | Show bestsellers (top 8 by `helpfulCount + reviewCount`) |
| Session category browse (>0 events) | Content-based with just session data |
| Referring URL (e.g., Instagram bridal campaign) | Pre-seed bridal category affinity |
| Known referral code (loyalty feature) | Use referrer's top category as seed |
| Device type (mobile India → price-sensitive) | Boost budget tier items slightly |

---

## Database Schema

```sql
-- ── behaviour_events ───────────────────────────────────────────────────────────
-- Server-side event log. Replaces localStorage-only storage from existing hook.
CREATE TABLE behaviour_events (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID REFERENCES auth.users(id),    -- NULL for anonymous
  session_id    TEXT NOT NULL,                      -- from cookie/header
  event_type    TEXT NOT NULL
                CHECK (event_type IN (
                  'product_view', 'wishlist_add', 'cart_add',
                  'purchase', 'category_browse', 'search',
                  'review_submit', 'trial_book'
                )),
  product_id    TEXT,
  category      TEXT,
  search_query  TEXT,
  price_inr     INTEGER,
  metadata      JSONB DEFAULT '{}',
  page_url      TEXT,
  occurred_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Partition by month for performance (optional in Phase 3)
CREATE INDEX idx_events_user_id ON behaviour_events(user_id);
CREATE INDEX idx_events_session_id ON behaviour_events(session_id);
CREATE INDEX idx_events_event_type ON behaviour_events(event_type);
CREATE INDEX idx_events_occurred_at ON behaviour_events(occurred_at DESC);
CREATE INDEX idx_events_product_id ON behaviour_events(product_id) WHERE product_id IS NOT NULL;

-- ── user_profiles ──────────────────────────────────────────────────────────────
-- Aggregated preference profile, updated incrementally on each event.
-- Denormalised for fast recommendation query (avoid recomputing from raw events).
CREATE TABLE user_profiles (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  session_id          TEXT UNIQUE,                 -- for anonymous profiles
  category_scores     JSONB NOT NULL DEFAULT '{}', -- {"gold-chains": 0.8, "earrings": 0.4}
  top_category        TEXT,
  dominant_price_tier TEXT CHECK (dominant_price_tier IN ('budget', 'mid', 'premium')),
  occasion_affinities TEXT[] DEFAULT '{}',
  recently_viewed_ids TEXT[] DEFAULT '{}',         -- last 20, newest first
  purchased_ids       TEXT[] DEFAULT '{}',          -- suppress from recommendations
  event_count         INTEGER NOT NULL DEFAULT 0,
  is_personalised     BOOLEAN NOT NULL DEFAULT false, -- true when event_count >= 3
  opt_out             BOOLEAN NOT NULL DEFAULT false,
  last_event_at       TIMESTAMPTZ,
  embedding           vector(64),                   -- Phase 2: populated by batch job
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_profiles_user_id ON user_profiles(user_id);
CREATE INDEX idx_profiles_session_id ON user_profiles(session_id);
CREATE INDEX idx_profiles_personalised ON user_profiles(is_personalised)
  WHERE is_personalised = true AND opt_out = false;

-- ── recommendation_cache ───────────────────────────────────────────────────────
-- Cached recommendation results per user per context, TTL 15 minutes.
CREATE TABLE recommendation_cache (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cache_key       TEXT NOT NULL UNIQUE,   -- hash(userId + context + variant)
  recommended_ids TEXT[] NOT NULL,
  ab_variant      TEXT,
  computed_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at      TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '15 minutes'
);

CREATE INDEX idx_rec_cache_expires ON recommendation_cache(expires_at);

-- ── ab_test_assignments ────────────────────────────────────────────────────────
CREATE TABLE ab_test_assignments (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  test_name       TEXT NOT NULL,              -- 'rec_algo_v1', 'rec_layout_v2'
  user_id         UUID REFERENCES auth.users(id),
  session_id      TEXT,
  variant         TEXT NOT NULL,              -- 'A', 'B', 'control'
  assigned_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (test_name, user_id),
  UNIQUE (test_name, session_id)
);

CREATE INDEX idx_ab_assignments_test ON ab_test_assignments(test_name, variant);

-- ── personalization_preferences ───────────────────────────────────────────────
-- User privacy preferences (DPDP Act compliance)
CREATE TABLE personalization_preferences (
  user_id         UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  opt_out         BOOLEAN NOT NULL DEFAULT false,
  opt_out_at      TIMESTAMPTZ,
  data_deleted    BOOLEAN NOT NULL DEFAULT false,  -- DPDP erasure request
  data_deleted_at TIMESTAMPTZ,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### RLS Policies

```sql
ALTER TABLE behaviour_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE ab_test_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE personalization_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users_read_own_events"
  ON behaviour_events FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "users_read_own_profile"
  ON user_profiles FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "users_read_own_ab_assignment"
  ON ab_test_assignments FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "users_manage_own_preferences"
  ON personalization_preferences FOR ALL
  USING (auth.uid() = user_id);

-- All INSERT/UPDATE/DELETE to events and profiles goes through service_role only
```

---

## API Design

### GET /api/recommendations

**Auth:** Optional JWT (anonymous supported via session cookie).

**Request:**
```
GET /api/recommendations?context=homepage&limit=8&variant=A
Headers:
  Authorization: Bearer <jwt>     (optional)
  X-Session-Id: <uuid>            (required)
```

**Response 200:**
```typescript
interface RecommendationsResponse {
  products: RecommendedProduct[];
  context: 'homepage' | 'product_page' | 'cart' | 'post_purchase';
  strategy: 'personalised' | 'trending' | 'similar' | 'cold_start';
  abVariant: 'A' | 'B' | 'control';
  isPersonalised: boolean;        // false if cold start or opt-out
  debugInfo?: {                    // only in development
    scores: Record<string, number>;
    profileAge: number;
    eventCount: number;
  };
}

interface RecommendedProduct {
  id: string;
  name: string;
  subtitle: string;
  price: number;
  oldPrice?: number;
  images: string[];
  category: string;
  recommendationScore: number;   // for A/B test logging
  recommendationReason?: string; // "Based on your interest in Gold Chains"
}
```

**Cache strategy:** Check `recommendation_cache` first (key = `${userId ?? sessionId}_${context}_${variant}`). If cache hit and `expires_at > NOW()`, return cached result. Otherwise compute, store in cache, return.

**Response time SLA:** p50 < 50ms (cache hit), p95 < 200ms (cache miss + scoring).

---

### POST /api/events/batch

**Auth:** Optional JWT + required `X-Session-Id` header.

**Purpose:** Flush locally-queued events to server. Client batches events in memory and flushes: on page unload (`navigator.sendBeacon`), on 30-second interval, or on significant events (cart_add, purchase).

**Request:**
```typescript
interface BatchEventsRequest {
  sessionId: string;
  events: Array<{
    type: BehaviorEventType;
    productId?: string;
    category?: string;
    searchQuery?: string;
    priceInr?: number;
    occurredAt: number;   // ms timestamp
  }>;
}
```

**Response 200:** `{ processed: number; dropped: number }`

**Validation:**
- Max 50 events per batch
- `occurredAt` must be within last 2 hours (drop stale events)
- If `opt_out = true` for user, drop all events with `{ processed: 0, dropped: events.length }`

---

### POST /api/personalization/preference

**Auth:** Required JWT.

**Request:** `{ optOut: boolean }`

**Actions:**
- If `optOut = true`: set `opt_out = true` in `personalization_preferences`; clear `user_profiles.category_scores`, `occasion_affinities`, `recently_viewed_ids`
- DPDP Act: data is not deleted on opt-out (only excluded from scoring), but a separate `DELETE /api/personalization/data` endpoint must exist for full erasure requests

---

## Component Architecture

```typescript
// ── BehaviorTracker ───────────────────────────────────────────────────────────
// components/personalization/BehaviorTracker.tsx
// Invisible component mounted at layout level. Fires events on route changes,
// wishlist actions, cart actions. Syncs to server via usePersonalization hook.
interface BehaviorTrackerProps {
  sessionId: string;
  userId?: string;
}

// ── usePersonalization Hook ───────────────────────────────────────────────────
// hooks/usePersonalization.ts
// Replaces useRecommendations for server-backed mode.
// Falls back to client-only useRecommendations if server is unavailable.
interface UsePersonalizationReturn {
  recommendedIds: string[];
  isPersonalised: boolean;
  strategy: 'personalised' | 'trending' | 'cold_start';
  abVariant: 'A' | 'B' | 'control';
  trackEvent: (event: ClientBehaviorEvent) => void;
  isLoading: boolean;
  refetch: () => void;
  optOut: boolean;
  setOptOut: (value: boolean) => void;
}

// ── ForYou (enhanced — backward compatible) ───────────────────────────────────
// components/home/ForYou.tsx (MODIFY EXISTING)
// Phase 1: Replace useRecommendations with usePersonalization in server mode
// Add props for A/B test context:
interface ForYouProps {
  initialProducts?: RecommendedProduct[];  // SSR pre-fetch (Phase 2)
  context?: 'homepage' | 'post_purchase';
}

// ── PersonalizationBanner ─────────────────────────────────────────────────────
// components/personalization/PersonalizationBanner.tsx
// Non-intrusive banner shown once after 5 events: "Based on your browsing — Manage"
interface PersonalizationBannerProps {
  onManage: () => void;         // navigate to /account/privacy
  onDismiss: () => void;
}

// ── PersonalizationPreferencesPanel ──────────────────────────────────────────
// components/personalization/PersonalizationPreferencesPanel.tsx
// At /account/privacy — toggle opt-out, request data deletion
interface PersonalizationPreferencesPanelProps {
  userId: string;
  currentOptOut: boolean;
  onOptOutChange: (value: boolean) => void;
  onRequestErasure: () => void;
}

// ── SimilarProductsRail ───────────────────────────────────────────────────────
// components/personalization/SimilarProductsRail.tsx
// Replaces static "Related Products" section on ProductPage
interface SimilarProductsRailProps {
  productId: string;
  productCategory: string;
  limit?: number;   // default 4
}

// ── ABTestProvider ────────────────────────────────────────────────────────────
// context/ABTestContext.tsx
interface ABTestContextValue {
  getVariant: (testName: string) => 'A' | 'B' | 'control';
}
```

---

## Integration with Existing ForYou Component

The existing `ForYou` component at `/components/home/ForYou.tsx` uses `useRecommendations` hook which reads from localStorage. The migration is designed to be non-breaking:

**Migration approach:**

```typescript
// hooks/usePersonalization.ts
export default function usePersonalization(): UsePersonalizationReturn {
  const sessionId = useSessionId();  // from cookie
  const { data, isLoading, mutate } = useSWR(
    `/api/recommendations?context=homepage&limit=8`,
    fetcher,
    { fallbackData: undefined, revalidateOnFocus: false }
  );

  // Merge with local events for immediate reactivity
  const localHook = useRecommendations();  // existing hook

  // If server data available and user is personalised, use server results
  // Otherwise fall back to local hook (no visual difference to user)
  const recommendedIds = data?.isPersonalised
    ? data.products.map(p => p.id)
    : localHook.recommendedIds;

  return { recommendedIds, isPersonalised: data?.isPersonalised ?? false, ... };
}
```

The `ForYou` component change is a single-line hook swap: `useRecommendations` → `usePersonalization`. The component's JSX is unchanged.

---

## A/B Testing Framework

### Test Configuration

```typescript
// lib/abtest.ts
interface ABTest {
  name: string;
  variants: string[];           // ['A', 'B', 'control']
  trafficSplit: number[];       // [0.33, 0.33, 0.34]
  startDate: string;
  endDate?: string;
  metric: 'cart_add_rate' | 'purchase_rate' | 'session_depth';
}

const ACTIVE_TESTS: ABTest[] = [
  {
    name: 'rec_algo_v1',
    variants: ['A', 'B'],                // A = category-affinity, B = price-tier-affinity
    trafficSplit: [0.5, 0.5],
    startDate: '2026-05-01',
    metric: 'cart_add_rate',
  },
];

// Assignment is deterministic: hash(userId + testName) % 100 → variant
// This ensures the same user always gets the same variant without DB lookup.
export function assignVariant(userId: string, test: ABTest): string {
  const hash = murmurHash(`${userId}_${test.name}`);
  const bucket = hash % 100;
  let cumulative = 0;
  for (let i = 0; i < test.variants.length; i++) {
    cumulative += test.trafficSplit[i] * 100;
    if (bucket < cumulative) return test.variants[i];
  }
  return test.variants[test.variants.length - 1];
}
```

### Metrics Analysis Query

```sql
-- Cart add rate by A/B variant for rec_algo_v1 test
SELECT
  aa.variant,
  COUNT(DISTINCT be.session_id) AS sessions,
  COUNT(DISTINCT CASE WHEN be.event_type = 'cart_add' THEN be.session_id END) AS cart_sessions,
  ROUND(
    COUNT(DISTINCT CASE WHEN be.event_type = 'cart_add' THEN be.session_id END)::NUMERIC
    / NULLIF(COUNT(DISTINCT be.session_id), 0) * 100, 2
  ) AS cart_add_rate_pct
FROM ab_test_assignments aa
JOIN behaviour_events be ON be.session_id = aa.session_id
WHERE aa.test_name = 'rec_algo_v1'
  AND be.occurred_at BETWEEN '2026-05-01' AND '2026-06-01'
GROUP BY aa.variant;
```

---

## Privacy Considerations (GDPR / DPDP Act India)

### DPDP Act 2023 Requirements

| Requirement | Implementation |
|-------------|----------------|
| Consent before collection | Cookie consent banner; event collection starts only after consent |
| Right to access | `GET /api/personalization/data` returns all stored events and profile |
| Right to erasure | `DELETE /api/personalization/data` hard-deletes `behaviour_events` + nulls `user_profiles.embedding` |
| Purpose limitation | Events used only for recommendations, not sold or used for ads |
| Data minimisation | No PII in events beyond user_id; no location tracking beyond pincode |
| Data localisation | Supabase region: `ap-south-1` (Mumbai) — all data stays in India |

### Implementation Checklist

- [ ] Cookie consent banner (must appear on first visit, before any event fires)
- [ ] `opt_out` flag checked before every event batch write
- [ ] `GET /api/personalization/data` returns raw events + computed profile
- [ ] `DELETE /api/personalization/data` removes events, nulls profile, sets `data_deleted = true`
- [ ] Privacy policy updated with personalisation section
- [ ] Behaviour events retention policy: auto-delete events older than 180 days (pg_cron)
- [ ] No raw event data visible to any admin dashboard (aggregate-only views)

---

## Implementation Phases

### Phase 1 — Server-Backed Events + Enhanced Content-Based (3 weeks)

- [ ] Supabase schema migration (all tables)
- [ ] RLS policies
- [ ] `POST /api/events/batch` with sessionId-based anonymous support
- [ ] `GET /api/recommendations` with content-based scoring (TypeScript, in-process)
- [ ] `recommendation_cache` table with 15-minute TTL
- [ ] `usePersonalization` hook (wraps existing `useRecommendations` as fallback)
- [ ] `BehaviorTracker` component mounted in root layout
- [ ] `ForYou` modified to use `usePersonalization`
- [ ] Cookie consent banner prerequisite (if not already present)
- [ ] `POST /api/personalization/preference` (opt-out)
- [ ] `PersonalizationBanner` component (shown after 5 events)
- [ ] Event retention cron (delete events > 180 days)

### Phase 2 — Collaborative Filtering + SSR Prefetch (3 weeks)

- [ ] pgvector extension in Supabase
- [ ] Product embeddings batch computation (Python script, weekly GitHub Action)
- [ ] `similar_products` SQL function
- [ ] `SimilarProductsRail` replacing static "You May Also Like" on ProductPage
- [ ] Server-side prefetch in Next.js `page.tsx` for homepage ForYou (removes loading state)
- [ ] `GET /api/personalization/data` (data access right)
- [ ] `DELETE /api/personalization/data` (erasure right)
- [ ] `PersonalizationPreferencesPanel` at `/account/privacy`
- [ ] User profile embedding update on purchase events

### Phase 3 — A/B Testing + Ensemble Model (2 weeks)

- [ ] `ABTestProvider` context
- [ ] `GET /api/ab-test/assignment` with deterministic hash assignment
- [ ] Variant selection in `/api/recommendations`
- [ ] A/B metrics dashboard query (Supabase SQL view)
- [ ] Ensemble scorer blending content-based + collaborative (weighted average)
- [ ] Occasion-based recommendation boost (bridal event → bridal set + accessories)
- [ ] `AdminRecommendationAnalytics` page with variant comparison charts

---

## Definition of Done

| # | Criterion | Measurement |
|---|-----------|-------------|
| 1 | Recommendation API p95 < 200ms | Load test with k6: 50 concurrent requests |
| 2 | Cold start shows trending items (not empty/random) | Test with new session, no events |
| 3 | Opt-out stops all event collection immediately | POST opt-out → send events → verify DB count does not increase |
| 4 | ForYou renders without loading state on first paint (SSR prefetch) | Lighthouse TTI measurement on homepage |
| 5 | A/B variant is stable per user across sessions | Log in, note variant; log out, log in → same variant |
| 6 | Data erasure removes all events within 60 seconds | DELETE erasure → query behaviour_events → zero rows |
| 7 | Events older than 180 days auto-deleted by cron | Synthetic test with old timestamps |
| 8 | Cart-add rate improvement >= 15% over baseline | A/B test result after 2 weeks, 95% confidence |

---

## Risk Register

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Small catalogue means recommendations feel repetitive | High | Medium | Cap same-category results to 3/8; force diversity in scoring |
| Cold start shows wrong bestsellers after catalogue update | Medium | Low | Bestsellers recomputed nightly from behaviour_events |
| pgvector cosine search too slow on large product table | Low | Medium | IVFFlat index; catalogue < 1000 products means linear scan is fine |
| A/B test polluted by returning users switching sessions | Medium | Medium | Deterministic hash-based assignment (no session dependency) |
| Privacy consent not shown on all entry points (deep links) | High | High | Mount BehaviorTracker only after consent cookie is set |
| Event batching loses events on browser crash | Low | Low | Events are behavioural signal, not transactional; loss is acceptable |
| Recommendation cache serves stale results after catalogue change | Medium | Low | Cache TTL 15 min; manual cache clear API for admin on product update |

---

## Estimated Effort

| Phase | Backend | Frontend | Data/ML | QA | Total |
|-------|---------|----------|---------|----|-------|
| Phase 1 Server Events + Content-Based | 6 days | 5 days | 1 day | 2 days | **14 days** |
| Phase 2 Collaborative + SSR | 5 days | 4 days | 3 days | 2 days | **14 days** |
| Phase 3 A/B + Ensemble | 4 days | 3 days | 2 days | 2 days | **11 days** |
| **Total** | **15 days** | **12 days** | **6 days** | **6 days** | **39 days** |
