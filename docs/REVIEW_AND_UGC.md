# REVIEW_AND_UGC — Feature Design Document
**JOJEWELLS | Version 1.0 | Author: Engineering Team | Date: 2026-04-23**

---

## Executive Summary

User-generated content — reviews, photos, and ratings — is the most credible marketing asset a small jewellery brand can possess. For JOJEWELLS, where customers cannot physically inspect pieces before buying, peer reviews substitute for the touch-and-feel experience that a physical store provides. A product with 12 genuine reviews and a 4.8-star average converts at significantly higher rates than the same product with no social proof — industry benchmarks suggest a 15–30% lift in add-to-cart rate at 5+ reviews. The current `ReviewSection` component already has a solid frontend implementation with star ratings, helpful voting, and a form — but it operates entirely in localStorage with seeded data. This document specifies the upgrade to a fully Supabase-backed system with verified purchase detection, photo/video upload, moderation, structured data for SEO, and an incentivised review programme tied to the Loyalty Rewards system.

The UGC strategy for JOJEWELLS is deliberately restrained: no anonymous spam, no unverified reviews from day one. Every review is stored, every submission is moderated (auto-approved if spam score is low), and photos are stored in Supabase Storage with virus scanning. The anti-spam system does not require ML at launch — a combination of text heuristics, rate limiting, and verified-purchase flags is sufficient for a catalogue of <200 products and a small, primarily regional customer base. Sentiment analysis and category-level analytics are Phase 2 additions once there is enough review volume.

---

## User Stories

1. **As a verified purchaser**, I want to submit a text review with photos within 48 hours of receiving my order, and earn 50 loyalty points for doing so.
2. **As a potential buyer**, I want to see photo reviews from real customers so that I can assess the actual colour and finish of the product before purchasing.
3. **As a potential buyer**, I want to filter reviews by star rating (e.g., only 5-star or only 1-star), so that I can read the most relevant feedback quickly.
4. **As a customer reading reviews**, I want to mark a review as "Helpful" and see the count increment immediately, so that I can surface the best reviews.
5. **As a customer who submitted a review**, I want to receive a WhatsApp notification when my review is approved and my loyalty points are credited.
6. **As the store owner/moderator**, I want a moderation queue showing pending reviews, with one-click approve/reject, and the ability to flag reviews for spam.
7. **As the engineering team (SEO)**, I want Schema.org `AggregateRating` structured data injected into every product page's `<head>`, so that Google Search shows star ratings in the SERP.
8. **As the store owner**, I want to see a sentiment summary per category (e.g., "Gold chains: 87% positive sentiment in reviews") to identify product quality issues early.

---

## Technical Architecture

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                            CLIENT LAYER                                      │
│                                                                              │
│  ProductPage                                                                 │
│  ┌─────────────────────────────────────────────────────────────────────────┐ │
│  │  ReviewSection (existing — upgrade to server-backed)                    │ │
│  │  ├── ReviewSummaryHeader (avg rating + distribution bar)                │ │
│  │  ├── ReviewFilters (star filter, verified-only toggle, sort)            │ │
│  │  ├── ReviewList (paginated, each card has photos + helpful vote)        │ │
│  │  ├── PhotoReviewModal (lightbox for review photos)                      │ │
│  │  └── ReviewSubmissionForm (text + photo upload + star picker)          │ │
│  └─────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│  /admin/reviews (moderator view)                                            │
│  ┌─────────────────────────────────────────────────────────────────────────┐ │
│  │  ModerationQueue | ReviewAnalyticsDashboard                            │ │
│  └─────────────────────────────────────────────────────────────────────────┘ │
└──────────────────────────────┬───────────────────────────────────────────────┘
                               │
┌──────────────────────────────▼───────────────────────────────────────────────┐
│                         API LAYER                                            │
│                                                                              │
│  GET  /api/reviews/:productId              (public)                          │
│  POST /api/reviews/:productId              (auth or guest + token)           │
│  POST /api/reviews/:productId/helpful      (public with dedup)               │
│  GET  /api/reviews/upload-url             (Supabase Storage presigned URL)   │
│  PATCH /api/reviews/admin/:reviewId        (moderator: approve/reject)       │
│  GET  /api/reviews/admin/queue             (moderator: pending reviews)      │
│  GET  /api/reviews/analytics              (aggregated, admin-only)           │
└──────────────────────────────┬───────────────────────────────────────────────┘
                               │
┌──────────────────────────────▼───────────────────────────────────────────────┐
│                             SUPABASE                                         │
│                                                                              │
│  ┌─────────────────────┐  ┌────────────────────┐  ┌────────────────────┐   │
│  │ reviews             │  │ review_media       │  │ review_helpful     │   │
│  │ (main table)        │  │ (photo/video refs) │  │ (votes)            │   │
│  └─────────────────────┘  └────────────────────┘  └────────────────────┘   │
│  ┌─────────────────────┐  ┌────────────────────────────────────────────┐   │
│  │ review_spam_signals │  │ Supabase Storage: reviews-media bucket     │   │
│  │ (fraud detection)   │  │ (photos: 5MB max, videos: 50MB max)        │   │
│  └─────────────────────┘  └────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────────────────────┘
                               │
                       Schema.org structured data
                       injected server-side in
                       product page generateMetadata()
```

---

## Database Schema

```sql
-- ── reviews ────────────────────────────────────────────────────────────────────
-- Replaces localStorage-backed review storage. Extends existing ReviewRow type
-- from lib/supabase.ts with moderation, media, and spam fields.
CREATE TABLE reviews (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id            TEXT NOT NULL,              -- matches products.json id
  user_id               UUID REFERENCES auth.users(id),   -- NULL = guest review
  reviewer_name         TEXT NOT NULL,
  reviewer_email        TEXT,                        -- for review follow-up (not public)
  rating                SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title                 TEXT,                        -- optional headline (max 100 chars)
  body                  TEXT NOT NULL,               -- min 10, max 2000 chars
  verified_purchase     BOOLEAN NOT NULL DEFAULT false,
  order_id              UUID,                        -- link to orders table if verified
  helpful_count         INTEGER NOT NULL DEFAULT 0,
  not_helpful_count     INTEGER NOT NULL DEFAULT 0,
  media_count           INTEGER NOT NULL DEFAULT 0,

  -- Moderation
  status                TEXT NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('pending', 'approved', 'rejected', 'flagged')),
  moderation_note       TEXT,                        -- reason for rejection/flagging
  moderated_by          UUID REFERENCES auth.users(id),   -- admin user
  moderated_at          TIMESTAMPTZ,
  auto_approved         BOOLEAN NOT NULL DEFAULT false,
  spam_score            NUMERIC(3,2),                -- 0.00–1.00 (computed before insert)

  -- Loyalty integration
  loyalty_points_awarded BOOLEAN NOT NULL DEFAULT false,
  loyalty_points_amount  INTEGER DEFAULT 50,

  -- Metadata
  ip_address            INET,
  user_agent            TEXT,
  language              TEXT DEFAULT 'en',
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reviews_product_id ON reviews(product_id);
CREATE INDEX idx_reviews_status ON reviews(status);
CREATE INDEX idx_reviews_user_id ON reviews(user_id);
CREATE INDEX idx_reviews_product_status ON reviews(product_id, status)
  WHERE status = 'approved';
CREATE INDEX idx_reviews_created_at ON reviews(created_at DESC);
CREATE INDEX idx_reviews_rating ON reviews(product_id, rating) WHERE status = 'approved';
CREATE INDEX idx_reviews_verified ON reviews(product_id, verified_purchase)
  WHERE status = 'approved' AND verified_purchase = true;

-- Full-text search on review body (for sentiment analysis queries)
CREATE INDEX idx_reviews_fts ON reviews USING gin(to_tsvector('english', body));

-- ── review_media ───────────────────────────────────────────────────────────────
CREATE TABLE review_media (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id         UUID NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  storage_path      TEXT NOT NULL,                   -- Supabase Storage path
  public_url        TEXT NOT NULL,
  media_type        TEXT NOT NULL CHECK (media_type IN ('image', 'video')),
  file_size_bytes   INTEGER NOT NULL,
  width_px          INTEGER,
  height_px         INTEGER,
  duration_seconds  NUMERIC,                         -- for video
  mime_type         TEXT NOT NULL,
  is_approved       BOOLEAN NOT NULL DEFAULT false,  -- individual media moderation
  order_index       INTEGER NOT NULL DEFAULT 0,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_review_media_review_id ON review_media(review_id);

-- ── review_helpful ─────────────────────────────────────────────────────────────
-- Tracks helpful/not-helpful votes. One vote per user per review.
-- Supports both authenticated and anonymous (fingerprinted by IP + user agent hash).
CREATE TABLE review_helpful (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id         UUID NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  user_id           UUID REFERENCES auth.users(id),
  device_fingerprint TEXT,                          -- for anonymous dedup
  is_helpful        BOOLEAN NOT NULL,               -- true = helpful, false = not helpful
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (review_id, user_id),
  UNIQUE (review_id, device_fingerprint)
);

CREATE INDEX idx_helpful_review_id ON review_helpful(review_id);

-- ── review_spam_signals ────────────────────────────────────────────────────────
-- Stores computed spam signals for each review (used in moderation queue).
CREATE TABLE review_spam_signals (
  review_id             UUID PRIMARY KEY REFERENCES reviews(id) ON DELETE CASCADE,
  duplicate_body_score  NUMERIC(3,2),    -- similarity to existing reviews
  profanity_detected    BOOLEAN,
  link_detected         BOOLEAN,
  excessive_caps        BOOLEAN,
  short_body            BOOLEAN,         -- body < 20 chars
  reviewer_review_count INTEGER,         -- how many reviews this user/IP has submitted
  time_since_purchase_days INTEGER,      -- NULL if not verified purchase
  computed_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### RLS Policies

```sql
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE review_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE review_helpful ENABLE ROW LEVEL SECURITY;
ALTER TABLE review_spam_signals ENABLE ROW LEVEL SECURITY;

-- Public: read approved reviews only
CREATE POLICY "public_read_approved_reviews"
  ON reviews FOR SELECT
  USING (status = 'approved');

-- Public: read media for approved reviews
CREATE POLICY "public_read_approved_media"
  ON review_media rm FOR SELECT
  USING (
    rm.is_approved = true AND EXISTS (
      SELECT 1 FROM reviews r WHERE r.id = rm.review_id AND r.status = 'approved'
    )
  );

-- Users: read their own review (any status)
CREATE POLICY "users_read_own_reviews"
  ON reviews FOR SELECT
  USING (auth.uid() = user_id);

-- Helpful votes: public can insert (anonymous) — dedup enforced by UNIQUE constraint
CREATE POLICY "public_insert_helpful"
  ON review_helpful FOR INSERT
  WITH CHECK (true);

-- Spam signals: admin only (via service_role)
-- All INSERT/UPDATE/DELETE to reviews and media: service_role only
```

### Supabase Functions

```sql
-- ── fn_submit_review ───────────────────────────────────────────────────────────
-- Atomic review submission with spam scoring and auto-approve logic.
CREATE OR REPLACE FUNCTION fn_submit_review(
  p_product_id      TEXT,
  p_user_id         UUID,
  p_reviewer_name   TEXT,
  p_reviewer_email  TEXT,
  p_rating          SMALLINT,
  p_title           TEXT,
  p_body            TEXT,
  p_order_id        UUID,
  p_ip_address      INET,
  p_user_agent      TEXT
)
RETURNS TABLE (
  review_id     UUID,
  status        TEXT,
  spam_score    NUMERIC,
  auto_approved BOOLEAN
)
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_review_id         UUID;
  v_spam_score        NUMERIC := 0;
  v_auto_approve      BOOLEAN := false;
  v_verified_purchase BOOLEAN := false;
  v_review_count      INTEGER := 0;

  -- Spam signal weights
  c_link_weight       NUMERIC := 0.4;
  c_caps_weight       NUMERIC := 0.2;
  c_dup_weight        NUMERIC := 0.3;
  c_short_weight      NUMERIC := 0.1;
BEGIN
  -- Verified purchase check
  IF p_order_id IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM orders
      WHERE id = p_order_id
        AND user_id = p_user_id
        AND status = 'paid'
        AND cart_snapshot::text LIKE '%' || p_product_id || '%'
    ) INTO v_verified_purchase;
  END IF;

  -- Rate limit: max 3 reviews per product per user
  SELECT COUNT(*) INTO v_review_count
  FROM reviews
  WHERE product_id = p_product_id AND user_id = p_user_id;

  IF v_review_count >= 3 THEN
    RAISE EXCEPTION 'Review limit reached for this product';
  END IF;

  -- Spam signals
  IF p_body ~* 'http[s]?://' OR p_body ~* 'www\.' THEN
    v_spam_score := v_spam_score + c_link_weight;
  END IF;

  IF LENGTH(p_body) - LENGTH(REPLACE(p_body, E'\n', '')) > 10 THEN
    v_spam_score := v_spam_score + c_caps_weight;   -- excessive structure
  END IF;

  IF LENGTH(TRIM(p_body)) < 20 THEN
    v_spam_score := v_spam_score + c_short_weight;
  END IF;

  -- Duplicate body check (simplified: exact match of first 50 chars)
  IF EXISTS (
    SELECT 1 FROM reviews
    WHERE product_id = p_product_id
      AND LEFT(LOWER(TRIM(body)), 50) = LEFT(LOWER(TRIM(p_body)), 50)
      AND status != 'rejected'
  ) THEN
    v_spam_score := v_spam_score + c_dup_weight;
  END IF;

  -- Auto-approve if: spam_score < 0.3 AND verified purchase
  v_auto_approve := (v_spam_score < 0.3 AND v_verified_purchase);

  -- Insert review
  INSERT INTO reviews (
    product_id, user_id, reviewer_name, reviewer_email, rating, title, body,
    verified_purchase, order_id, ip_address, user_agent,
    status, auto_approved, spam_score
  )
  VALUES (
    p_product_id, p_user_id, p_reviewer_name, p_reviewer_email,
    p_rating, p_title, p_body,
    v_verified_purchase, p_order_id, p_ip_address, p_user_agent,
    CASE WHEN v_auto_approve THEN 'approved' ELSE 'pending' END,
    v_auto_approve, v_spam_score
  )
  RETURNING id INTO v_review_id;

  -- Insert spam signals
  INSERT INTO review_spam_signals (
    review_id, link_detected, short_body,
    reviewer_review_count, computed_at
  )
  VALUES (
    v_review_id,
    p_body ~* 'http[s]?://',
    LENGTH(TRIM(p_body)) < 20,
    v_review_count + 1,
    NOW()
  );

  RETURN QUERY SELECT v_review_id, 
    CASE WHEN v_auto_approve THEN 'approved' ELSE 'pending' END,
    v_spam_score,
    v_auto_approve;
END;
$$;

-- ── fn_approve_review ──────────────────────────────────────────────────────────
-- Called by moderator. Awards loyalty points on approval if not yet awarded.
CREATE OR REPLACE FUNCTION fn_approve_review(
  p_review_id    UUID,
  p_moderator_id UUID
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_review reviews%ROWTYPE;
BEGIN
  SELECT * INTO v_review FROM reviews WHERE id = p_review_id FOR UPDATE;

  IF NOT FOUND OR v_review.status = 'approved' THEN
    RETURN;
  END IF;

  UPDATE reviews SET
    status = 'approved',
    moderated_by = p_moderator_id,
    moderated_at = NOW(),
    updated_at = NOW()
  WHERE id = p_review_id;

  -- Award loyalty points if not yet awarded and user_id exists
  IF v_review.user_id IS NOT NULL AND NOT v_review.loyalty_points_awarded THEN
    PERFORM fn_earn_points(
      v_review.user_id, 'earn_review',
      v_review.loyalty_points_amount,
      p_review_id::TEXT, 'review',
      'review_' || p_review_id::TEXT,
      365   -- expires in 1 year (Silver tier)
    );

    UPDATE reviews SET loyalty_points_awarded = true WHERE id = p_review_id;
  END IF;
END;
$$;

-- ── fn_get_review_summary ──────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION fn_get_review_summary(p_product_id TEXT)
RETURNS TABLE (
  average_rating    NUMERIC,
  total_count       INTEGER,
  star_1            INTEGER,
  star_2            INTEGER,
  star_3            INTEGER,
  star_4            INTEGER,
  star_5            INTEGER,
  verified_count    INTEGER,
  photo_review_count INTEGER
)
LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT
    ROUND(AVG(rating)::NUMERIC, 1),
    COUNT(*)::INTEGER,
    COUNT(*) FILTER (WHERE rating = 1)::INTEGER,
    COUNT(*) FILTER (WHERE rating = 2)::INTEGER,
    COUNT(*) FILTER (WHERE rating = 3)::INTEGER,
    COUNT(*) FILTER (WHERE rating = 4)::INTEGER,
    COUNT(*) FILTER (WHERE rating = 5)::INTEGER,
    COUNT(*) FILTER (WHERE verified_purchase = true)::INTEGER,
    COUNT(*) FILTER (WHERE media_count > 0)::INTEGER
  FROM reviews
  WHERE product_id = p_product_id AND status = 'approved';
$$;
```

---

## Photo/Video Upload Architecture

### Supabase Storage Bucket Configuration

```sql
-- Create 'reviews-media' bucket (run once via Supabase dashboard or SQL)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'reviews-media',
  'reviews-media',
  true,   -- public bucket (URLs are publicly accessible after approval)
  52428800,  -- 50MB limit per file
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'video/mp4', 'video/quicktime']
);

-- RLS on storage: only authenticated users can upload
CREATE POLICY "authenticated_upload_review_media"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'reviews-media');
```

### Upload Flow

```typescript
// 1. Client requests presigned upload URL from API
// GET /api/reviews/upload-url?fileType=image/jpeg&fileSize=2048000
// Returns: { uploadUrl, storagePath, publicUrl }

// 2. Client uploads directly to Supabase Storage (bypass Next.js server for large files)
await fetch(uploadUrl, {
  method: 'PUT',
  headers: { 'Content-Type': fileType },
  body: file,
});

// 3. Client submits review with storagePaths[] array
// POST /api/reviews/:productId
// Body includes: { ..., mediaPaths: ['reviews-media/uuid/photo1.jpg'] }

// 4. Server creates review_media rows with is_approved = false
// Media is not shown until moderator approves the review
// (auto-approval can set is_approved = true for verified purchasers)
```

### File Restrictions (enforced server-side)

| Type | Max Size | Max Count per Review | Accepted Formats |
|------|----------|---------------------|-----------------|
| Image | 5 MB | 5 | JPEG, PNG, WebP, HEIC |
| Video | 50 MB | 1 | MP4, MOV |
| Mixed | — | 5 total (max 1 video) | Combined limit |

---

## API Design

### GET /api/reviews/:productId

**Auth:** Public (returns only approved reviews).

**Query params:**
```
?rating=5               (filter by star rating)
?verified=true          (verified purchases only)
?sort=helpful           (helpful | newest | rating_asc | rating_desc)
?limit=10               (max 20)
?offset=0
?withPhotos=true        (only reviews with media)
```

**Response 200:**
```typescript
interface ReviewsResponse {
  reviews: ReviewDetail[];
  summary: ReviewSummary;
  pagination: {
    total: number;
    limit: number;
    offset: number;
    hasMore: boolean;
  };
  structuredData: AggregateRatingSchema;  // for SEO injection
}

interface ReviewDetail {
  id: string;
  reviewerName: string;
  rating: number;
  title?: string;
  body: string;
  verifiedPurchase: boolean;
  helpfulCount: number;
  notHelpfulCount: number;
  media: ReviewMedia[];
  createdAt: string;   // ISO
  userHasVoted?: boolean;   // if auth header present
}

interface ReviewMedia {
  id: string;
  publicUrl: string;
  mediaType: 'image' | 'video';
  widthPx?: number;
  heightPx?: number;
  orderIndex: number;
}

interface AggregateRatingSchema {
  '@type': 'AggregateRating';
  ratingValue: number;
  reviewCount: number;
  bestRating: 5;
  worstRating: 1;
}
```

---

### POST /api/reviews/:productId

**Auth:** Optional JWT (guest submissions allowed but not verified).

**Request:**
```typescript
interface SubmitReviewRequest {
  reviewerName: string;     // 2–60 chars
  reviewerEmail?: string;   // optional, stored but not public
  rating: number;           // 1–5 integer
  title?: string;           // optional, max 100 chars
  body: string;             // 10–2000 chars
  orderId?: string;         // UUID — for verified purchase check
  mediaPaths?: string[];    // Supabase Storage paths (max 5)
}
```

**Response 201:**
```typescript
interface SubmitReviewResponse {
  reviewId: string;
  status: 'approved' | 'pending';
  autoApproved: boolean;
  loyaltyPointsToBeAwarded: number;   // 50 if will be approved, 0 if pending
  message: string;   // "Your review is under review" or "Review published!"
}
```

**Error Responses:**
| Code | Error | Meaning |
|------|-------|---------|
| 400 | `VALIDATION_ERROR` | Missing/invalid fields |
| 409 | `DUPLICATE_REVIEW` | Same user/IP already reviewed this product |
| 429 | `RATE_LIMITED` | >3 reviews submitted in last hour |
| 403 | `SPAM_DETECTED` | High spam score — review blocked |

---

### POST /api/reviews/:productId/helpful

**Auth:** Public (anonymous voting supported with device fingerprint dedup).

**Request:**
```typescript
interface HelpfulVoteRequest {
  reviewId: string;
  isHelpful: boolean;   // true = helpful, false = not helpful
  deviceFingerprint?: string;   // for anonymous dedup
}
```

**Response 200:** `{ helpfulCount: number; notHelpfulCount: number; userVote: boolean | null }`

**Implementation:** Upsert into `review_helpful`. On duplicate, return current counts without changing the vote. The existing `markHelpful` function in `lib/reviews.ts` is replaced by this API call.

---

### PATCH /api/reviews/admin/:reviewId

**Auth:** `admin` role (Supabase custom claim).

**Request:**
```typescript
interface ModerateReviewRequest {
  action: 'approve' | 'reject' | 'flag';
  note?: string;   // reason for rejection/flagging
}
```

**On approve:** calls `fn_approve_review` which awards loyalty points and updates status.

**On reject:** status = 'rejected', media files are soft-deleted (not removed from storage for 30 days in case of dispute).

---

### GET /api/reviews/analytics (admin-only)

**Response:**
```typescript
interface ReviewAnalyticsResponse {
  totalReviews: number;
  pendingModeration: number;
  averageRatingByCategory: Record<string, number>;
  sentimentByCategory: Record<string, {
    positive: number;   // % with rating >= 4
    neutral: number;    // % with rating 3
    negative: number;   // % with rating <= 2
  }>;
  topKeywords: Array<{ word: string; count: number; sentiment: 'positive' | 'negative' }>;
  reviewsThisMonth: number;
  loyaltyPointsAwarded: number;
  photoReviewRate: number;   // % of reviews with photos
}
```

---

## Schema.org AggregateRating Structured Data

Injected server-side in `app/product/[id]/page.tsx` via `generateMetadata` and a `<script type="application/ld+json">` tag:

```typescript
// app/product/[id]/page.tsx

export async function generateMetadata({ params }: { params: { id: string } }) {
  const summary = await getReviewSummary(params.id);  // server-side call

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    image: product.images,
    description: product.description,
    brand: { '@type': 'Brand', name: 'JOJEWELLS' },
    offers: {
      '@type': 'Offer',
      price: product.price,
      priceCurrency: 'INR',
      availability: 'https://schema.org/InStock',
      url: `https://jojewells.com/product/${params.id}`,
    },
    ...(summary.totalCount > 0 && {
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: summary.averageRating,
        reviewCount: summary.totalCount,
        bestRating: 5,
        worstRating: 1,
      },
    }),
  };

  return {
    other: {
      'ld+json': JSON.stringify(jsonLd),
    },
  };
}
```

```typescript
// components/seo/JsonLd.tsx (existing component — extend)
// Add aggregateRating to product JSON-LD when reviews exist
interface ProductJsonLdProps {
  product: Product;
  aggregateRating?: {
    ratingValue: number;
    reviewCount: number;
  };
}
```

This enables Google's **product rating rich results** in search: the star rating and review count appear directly in the SERP snippet, improving click-through rate by an estimated 10–20%.

---

## Anti-Spam / Fake Review Detection

### Heuristic Signal Matrix

| Signal | Weight | Description |
|--------|--------|-------------|
| URL in body | 0.40 | Most spam reviews contain external links |
| Exact duplicate body (first 50 chars) | 0.30 | Copy-paste farm reviews |
| Body < 20 chars | 0.15 | "Good product", "Nice" — low signal |
| >3 reviews from same user in 24h | 0.40 | Review bombing |
| Review from unverified purchase | 0.10 | Not spam per se, but lower trust |
| ALL CAPS ratio > 30% | 0.20 | Spam / fake enthusiasm |
| >5 reviews from same IP in 24h | 0.50 | IP farm |

**Decision rules:**
- `spam_score >= 0.6` → auto-reject with `status = 'rejected'`
- `0.3 <= spam_score < 0.6` → `status = 'pending'` (human moderation required)
- `spam_score < 0.3` AND verified purchase → auto-approve
- `spam_score < 0.3` AND not verified → `status = 'pending'`

### Rate Limiting at API Level

```typescript
// Middleware-level rate limits for review submission
const reviewRateLimits = {
  perUser: { windowMs: 60 * 60 * 1000, max: 5 },    // 5 reviews per hour per user
  perIP: { windowMs: 60 * 60 * 1000, max: 10 },      // 10 per hour per IP
  perProduct: { windowMs: 24 * 60 * 60 * 1000, max: 3 },  // 3 reviews per product per user
};
```

### Incentivised Review Anti-Abuse

To prevent gaming the loyalty points system (submit 100 reviews for 5,000 points):

1. Max 1 loyalty point award per product per user (even if review edited)
2. Points awarded only after moderation approval (not on submission)
3. Auto-approved reviews for verified purchasers only — all others go through moderation
4. Review must be ≥ 50 words to qualify for loyalty points

---

## Review Moderation Workflow

```
                    Review Submitted
                           │
              ┌────────────▼────────────┐
              │    fn_submit_review()   │
              │    spam_score computed  │
              └────────────┬────────────┘
                           │
              ┌────────────▼────────────┐
              │  spam_score >= 0.6?     │
              │  YES → auto-reject      │
              │  NO → continue          │
              └────────────┬────────────┘
                           │
              ┌────────────▼────────────┐
              │  verified purchase AND  │
              │  spam_score < 0.3?      │
              │  YES → auto-approve     │
              │  NO → pending queue     │
              └────────────┬────────────┘
                           │
              ┌────────────▼────────────┐
              │  Moderator reviews      │◄──────── Admin notification
              │  ModerationQueue UI     │         (Supabase Realtime)
              └──────┬──────────────┬──┘
                     │              │
              ┌──────▼──┐     ┌─────▼─────┐
              │ Approve │     │  Reject   │
              │         │     │           │
              │ Award   │     │ Notify    │
              │ loyalty │     │ reviewer  │
              │ points  │     │ (optional)│
              └─────────┘     └───────────┘
```

---

## Component Architecture

```typescript
// ── ReviewSection (existing — upgrade) ───────────────────────────────────────
// components/product/ReviewSection.tsx (MODIFY EXISTING)
// Phase 1: swap lib/reviews.ts localStorage calls for API calls
// Phase 2: add ReviewFilters, pagination, photo display
interface ReviewSectionProps {
  productId: string;
  productName: string;
  // New in Phase 2:
  initialReviews?: ReviewDetail[];    // SSR prefetch
  initialSummary?: ReviewSummary;
}

// ── ReviewFilters ─────────────────────────────────────────────────────────────
// components/product/ReviewFilters.tsx
interface ReviewFiltersProps {
  onRatingFilter: (rating: number | null) => void;
  onVerifiedFilter: (verified: boolean) => void;
  onPhotoFilter: (withPhotos: boolean) => void;
  onSort: (sort: 'helpful' | 'newest' | 'rating_asc' | 'rating_desc') => void;
  activeFilters: ReviewFilters;
}

// ── ReviewCard (extends existing card in ReviewSection) ───────────────────────
// components/product/ReviewCard.tsx
interface ReviewCardProps {
  review: ReviewDetail;
  onHelpful: (reviewId: string, isHelpful: boolean) => void;
  userHasVoted: boolean;
}

// ── PhotoReviewModal ───────────────────────────────────────────────────────────
// components/product/PhotoReviewModal.tsx
// Lightbox showing review photos in full size
interface PhotoReviewModalProps {
  media: ReviewMedia[];
  initialIndex: number;
  reviewerName: string;
  rating: number;
  onClose: () => void;
}

// ── ReviewSubmissionForm (extend existing) ────────────────────────────────────
// components/product/ReviewSubmissionForm.tsx
interface ReviewSubmissionFormProps {
  productId: string;
  productName: string;
  orderId?: string;       // pre-populated from recent order
  onSuccess: (review: ReviewDetail) => void;
}
// New: MediaUploader sub-component for photo/video upload with progress

// ── MediaUploader ─────────────────────────────────────────────────────────────
// components/product/MediaUploader.tsx
interface MediaUploaderProps {
  maxFiles: 5;
  maxVideoFiles: 1;
  onUploadComplete: (paths: string[]) => void;
  onUploadError: (error: string) => void;
}

// ── ModerationQueue ────────────────────────────────────────────────────────────
// components/admin/ModerationQueue.tsx (new admin page)
interface ModerationQueueProps {
  onApprove: (reviewId: string) => Promise<void>;
  onReject: (reviewId: string, note: string) => Promise<void>;
  onFlag: (reviewId: string) => Promise<void>;
}
// Each row shows: reviewer name, product, rating, body excerpt, spam_score, media thumbnails
// Actions: Approve | Reject | Flag buttons with confirmation

// ── ReviewAnalyticsDashboard ───────────────────────────────────────────────────
// components/admin/ReviewAnalyticsDashboard.tsx
interface ReviewAnalyticsDashboardProps {
  dateRange: { from: string; to: string };
}
// Renders: avg rating by category (bar chart), sentiment distribution, top keywords,
// pending moderation count, loyalty points awarded, photo review rate
```

---

## Sentiment Analysis

Phase 2 implementation using a simple keyword-based approach (no external ML API needed for a small catalogue):

```typescript
// lib/sentiment.ts

const POSITIVE_WORDS = [
  'beautiful', 'lovely', 'stunning', 'excellent', 'perfect', 'love', 'amazing',
  'quality', 'gorgeous', 'elegant', 'shine', 'delicate', 'recommended', 'happy',
  'fast delivery', 'well packed', 'authentic', 'genuine', 'worth',
];

const NEGATIVE_WORDS = [
  'fake', 'poor', 'bad', 'broken', 'damaged', 'disappointed', 'cheap',
  'tarnished', 'dull', 'delay', 'wrong', 'return', 'refund', 'horrible',
  'waste', 'not worth', 'avoid',
];

export function computeSentiment(text: string): 'positive' | 'neutral' | 'negative' {
  const lower = text.toLowerCase();
  const positiveScore = POSITIVE_WORDS.filter(w => lower.includes(w)).length;
  const negativeScore = NEGATIVE_WORDS.filter(w => lower.includes(w)).length;

  if (positiveScore > negativeScore + 1) return 'positive';
  if (negativeScore > positiveScore) return 'negative';
  return 'neutral';
}
```

For Phase 3, replace with Google Natural Language API or AWS Comprehend if review volume warrants it.

---

## Implementation Phases

### Phase 1 — Production Backend (2 weeks)

- [ ] Supabase schema migration (all tables)
- [ ] RLS policies
- [ ] `fn_submit_review` + `fn_approve_review` + `fn_get_review_summary` functions
- [ ] `GET /api/reviews/:productId` (replaces existing route's localStorage fallback)
- [ ] `POST /api/reviews/:productId` (replaces existing route's localStorage fallback)
- [ ] `POST /api/reviews/:productId/helpful` (replaces `markHelpful` from lib/reviews.ts)
- [ ] Supabase Storage bucket `reviews-media` setup
- [ ] `GET /api/reviews/upload-url` presigned URL endpoint
- [ ] Update existing `ReviewSection` to use new API (minimal UI changes)
- [ ] Schema.org AggregateRating structured data in product page `generateMetadata`
- [ ] Verified purchase detection (link review to order by orderId)

### Phase 2 — Media + Moderation UI (2 weeks)

- [ ] `MediaUploader` component
- [ ] `PhotoReviewModal` lightbox
- [ ] `ReviewFilters` component (star filter, verified toggle, sort)
- [ ] Review pagination (load more button)
- [ ] `ModerationQueue` admin page at `/admin/reviews`
- [ ] `PATCH /api/reviews/admin/:reviewId` (approve/reject)
- [ ] Admin notification on new pending review (Supabase Realtime → browser notification)
- [ ] Loyalty points award on review approval (integrates with LOYALTY_REWARDS)
- [ ] WhatsApp notification to reviewer on approval (using existing WhatsApp pattern)
- [ ] Review title field in submission form

### Phase 3 — Analytics + Advanced (2 weeks)

- [ ] `GET /api/reviews/analytics` route
- [ ] `ReviewAnalyticsDashboard` admin component
- [ ] Sentiment analysis (keyword-based, Phase 2 data threshold: 50+ reviews)
- [ ] Top keywords per category
- [ ] Review export (CSV) for owner
- [ ] Review incentive prompt: "Earn 50 points for your review" shown post-purchase
- [ ] "Reviewer of the Month" feature (most helpful reviews)
- [ ] Review edit functionality (within 48h of submission)

---

## Definition of Done

| # | Criterion | Measurement |
|---|-----------|-------------|
| 1 | Existing `ReviewSection` UI unchanged after backend migration | Visual regression test (screenshot comparison) |
| 2 | Schema.org AggregateRating present on all product pages with ≥1 review | Google Rich Results Test for 5 products |
| 3 | Verified purchase flag set correctly for orders in DB | Integration test: submit review with valid orderId → verified=true |
| 4 | Spam score >= 0.6 auto-rejects (review never appears in feed) | Submit review with URL → verify status='rejected' |
| 5 | Photo upload max 5 images enforced at API level | Upload 6 images → API returns 400 |
| 6 | Loyalty points awarded exactly once per review approval | Approve → re-approve → verify single loyalty transaction |
| 7 | Helpful vote deduplication works for anonymous users | Same device fingerprint votes twice → second ignored |
| 8 | Moderation queue shows all pending reviews within 1 second | Load test with 100 pending reviews |

---

## Risk Register

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Competitor submits fake negative reviews | Medium | High | Spam score system + IP rate limiting; moderation queue catches patterns |
| Customer submits fake positive reviews for points | Medium | Medium | Points only on approval; auto-approve only for verified purchases; moderation human check |
| Large photo uploads overload Next.js API route | High | Medium | Upload directly to Supabase Storage via presigned URL — Next.js never touches file bytes |
| Review data lost if localStorage cleared (existing users) | High | Low | Phase 1 migration: on first API call, import localStorage reviews to DB if user is authenticated |
| Moderation backlog if review volume spikes | Medium | Medium | Auto-approve for verified purchasers reduces queue by ~60%; hire part-time moderator at scale |
| AggregateRating structured data becomes stale (cached) | Low | Low | Revalidate ISR on review approval: `revalidatePath('/product/${productId}')` in fn_approve_review API |
| Storage costs for video reviews | Low | Low | 50MB cap per video; Supabase Storage free tier = 1GB; estimate 20 videos/month = fine |

---

## Estimated Effort

| Phase | Backend | Frontend | QA | Total |
|-------|---------|----------|----|-------|
| Phase 1 Backend Migration | 5 days | 3 days | 2 days | **10 days** |
| Phase 2 Media + Moderation | 4 days | 6 days | 2 days | **12 days** |
| Phase 3 Analytics + Advanced | 3 days | 4 days | 2 days | **9 days** |
| **Total** | **12 days** | **13 days** | **6 days** | **31 days** |

Note: Phase 1 is the most critical — it replaces the current localStorage stub with a real database without any visible UI change to customers. All other phases are additive.
