// lib/reviews.ts
// Data-access layer for product reviews.
// Works in two modes:
//   1. Supabase mode — when getSupabaseClient() returns a client (package + env vars configured)
//   2. localStorage fallback — for demo / development with zero external services

import { getSupabaseClient, REVIEWS_TABLE, type ReviewRow, type ReviewInsert } from './supabase';

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface Review {
  id: string;
  productId: string;
  reviewerName: string;
  rating: number;           // 1–5 integer
  body: string;
  verifiedPurchase: boolean;
  helpfulCount: number;
  createdAt: string;        // ISO 8601
  imageUrls?: string[];
}

export interface ReviewSummary {
  averageRating: number;    // rounded to 1 decimal place
  totalCount: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>; // count per star level
}

export interface CreateReviewInput {
  productId: string;
  reviewerName: string;
  rating: number;
  body: string;
}

export class ReviewValidationError extends Error {
  constructor(message: string, public readonly field?: string) {
    super(message);
    this.name = 'ReviewValidationError';
  }
}

// ---------------------------------------------------------------------------
// Seed data
// ---------------------------------------------------------------------------

const SEED_REVIEWS: Omit<Review, 'id' | 'productId'>[] = [
  {
    reviewerName: 'Priya S.',
    rating: 5,
    body: 'Absolutely stunning piece! The quality is exceptional and it arrived beautifully packaged. Exactly as described.',
    verifiedPurchase: true,
    helpfulCount: 12,
    createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    reviewerName: 'Ananya R.',
    rating: 4,
    body: "Very happy with my purchase. Wore it to my cousin's wedding and got so many compliments! Delivery was quick too.",
    verifiedPurchase: true,
    helpfulCount: 8,
    createdAt: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    reviewerName: 'Meena T.',
    rating: 5,
    body: 'The craftsmanship is beautiful. Will definitely order again from JOJEWELLS. Highly recommend to anyone looking for quality jewelry.',
    verifiedPurchase: false,
    helpfulCount: 5,
    createdAt: new Date(Date.now() - 21 * 24 * 60 * 60 * 1000).toISOString(),
  },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Strip HTML tags from a string to prevent XSS. */
function sanitize(input: string): string {
  return input.replace(/<[^>]*>/g, '').trim();
}

/** Simple deterministic hash of a string → non-negative integer. */
function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

const LS_KEY = (productId: string) => `joje_reviews_${productId}`;
const LS_HELPFUL_KEY = (reviewId: string) => `joje_helpful_${reviewId}`;

/** Safe localStorage read — returns null in SSR or on parse error. */
function lsRead<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/** Safe localStorage write — silently fails in SSR. */
function lsWrite(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Quota exceeded or private-browsing restriction — ignore.
  }
}

/** Map a DB row to the client-facing Review shape. */
function rowToReview(row: ReviewRow): Review {
  return {
    id: row.id,
    productId: row.product_id,
    reviewerName: row.reviewer_name,
    rating: row.rating,
    body: row.body,
    verifiedPurchase: row.verified_purchase,
    helpfulCount: row.helpful_count,
    createdAt: row.created_at,
    imageUrls: row.image_urls,
  };
}

/**
 * Build seeded reviews for a product.  The seed is shuffled slightly based
 * on a hash of the productId so different products show different ordering.
 */
function buildSeed(productId: string): Review[] {
  const hash = hashString(productId);
  const reviews = SEED_REVIEWS.map((r, idx) => ({
    ...r,
    id: `seed-${productId}-${idx}`,
    productId,
  }));
  // Rotate the array by hash % length for per-product variety.
  const offset = hash % reviews.length;
  return [...reviews.slice(offset), ...reviews.slice(0, offset)];
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

function validateInput(input: CreateReviewInput): void {
  const name = sanitize(input.reviewerName);
  if (name.length < 2 || name.length > 60) {
    throw new ReviewValidationError('Name must be between 2 and 60 characters.', 'reviewerName');
  }

  const rating = Number(input.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new ReviewValidationError('Rating must be an integer between 1 and 5.', 'rating');
  }

  const body = sanitize(input.body);
  if (body.length < 10 || body.length > 1000) {
    throw new ReviewValidationError('Review must be between 10 and 1000 characters.', 'body');
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Fetch all reviews for a product, sorted newest-first.
 * Falls back to localStorage (with seed data on first visit).
 * Never throws to the caller.
 */
export async function getReviews(productId: string): Promise<Review[]> {
  // ── Supabase path ──────────────────────────────────────────────────────────
  const client = getSupabaseClient();
  if (client) {
    try {
      // The Supabase client type is `null` in our stub, so this branch is
      // unreachable at runtime right now.  It will become active once the
      // real client is wired up.
      const { data, error } = await (client as unknown as {
        from: (table: string) => {
          select: (cols: string) => {
            eq: (col: string, val: string) => {
              order: (col: string, opts: object) => Promise<{ data: ReviewRow[] | null; error: unknown }>;
            };
          };
        };
      })
        .from(REVIEWS_TABLE)
        .select('*')
        .eq('product_id', productId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return (data ?? []).map(rowToReview);
    } catch (err) {
      console.error('[reviews] Supabase fetch error:', err);
      // Fall through to localStorage.
    }
  }

  // ── localStorage path ──────────────────────────────────────────────────────
  const stored = lsRead<Review[]>(LS_KEY(productId));
  if (stored && stored.length > 0) {
    return [...stored].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }

  // First visit — seed with sample reviews and persist them.
  const seed = buildSeed(productId);
  lsWrite(LS_KEY(productId), seed);
  return seed;
}

/**
 * Create a new review, writing to Supabase or localStorage.
 * Throws ReviewValidationError on bad input.
 */
export async function createReview(input: CreateReviewInput): Promise<Review> {
  validateInput(input);

  const review: Review = {
    id: crypto.randomUUID(),
    productId: input.productId,
    reviewerName: sanitize(input.reviewerName),
    rating: Number(input.rating),
    body: sanitize(input.body),
    verifiedPurchase: false,
    helpfulCount: 0,
    createdAt: new Date().toISOString(),
    imageUrls: [],
  };

  // ── Supabase path ──────────────────────────────────────────────────────────
  const client = getSupabaseClient();
  if (client) {
    try {
      const insertRow: ReviewInsert = {
        product_id: review.productId,
        reviewer_name: review.reviewerName,
        rating: review.rating,
        body: review.body,
        verified_purchase: false,
        image_urls: [],
      };

      const { data, error } = await (client as unknown as {
        from: (table: string) => {
          insert: (row: ReviewInsert) => {
            select: () => {
              single: () => Promise<{ data: ReviewRow | null; error: unknown }>;
            };
          };
        };
      })
        .from(REVIEWS_TABLE)
        .insert(insertRow)
        .select()
        .single();

      if (error) throw error;
      if (data) return rowToReview(data);
    } catch (err) {
      console.error('[reviews] Supabase insert error:', err);
      // Fall through to localStorage.
    }
  }

  // ── localStorage path ──────────────────────────────────────────────────────
  const existing = lsRead<Review[]>(LS_KEY(input.productId)) ?? buildSeed(input.productId);
  lsWrite(LS_KEY(input.productId), [review, ...existing]);
  return review;
}

/**
 * Compute average rating and distribution from stored reviews.
 */
export async function getReviewSummary(productId: string): Promise<ReviewSummary> {
  const reviews = await getReviews(productId);

  const distribution: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let total = 0;

  for (const r of reviews) {
    const star = Math.min(5, Math.max(1, Math.round(r.rating))) as 1 | 2 | 3 | 4 | 5;
    distribution[star]++;
    total += r.rating;
  }

  const count = reviews.length;
  const averageRating = count === 0 ? 0 : Math.round((total / count) * 10) / 10;

  return { averageRating, totalCount: count, distribution };
}

/**
 * Increment the helpful count for a review (localStorage only for now).
 * Idempotent — second call for the same reviewId is a no-op.
 */
export function markHelpful(reviewId: string, productId: string): void {
  // Deduplicate per-device.
  const helpfulKey = LS_HELPFUL_KEY(reviewId);
  if (typeof window !== 'undefined' && window.localStorage.getItem(helpfulKey)) {
    return; // Already marked.
  }

  const reviews = lsRead<Review[]>(LS_KEY(productId));
  if (!reviews) return;

  const updated = reviews.map((r) =>
    r.id === reviewId ? { ...r, helpfulCount: r.helpfulCount + 1 } : r,
  );
  lsWrite(LS_KEY(productId), updated);
  lsWrite(helpfulKey, true);
}
