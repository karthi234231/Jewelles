// app/api/reviews/[productId]/route.ts
// Next.js 16 App Router — reviews API
//
// GET  /api/reviews/:productId  → { reviews, summary }
// POST /api/reviews/:productId  → 201 { review }  |  400 { error, field? }  |  429 { error }

import { NextRequest, NextResponse } from 'next/server';
import {
  getReviews,
  getReviewSummary,
  createReview,
  ReviewValidationError,
} from '@/lib/reviews';

// ---------------------------------------------------------------------------
// Rate-limit state (in-memory — resets on cold start / serverless spin-up)
// ---------------------------------------------------------------------------

interface RateLimitEntry {
  count: number;
  windowStart: number; // ms timestamp
}

const RATE_LIMIT_MAP = new Map<string, RateLimitEntry>();
const RATE_LIMIT_MAX = 3;            // max reviews per window
const RATE_LIMIT_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = RATE_LIMIT_MAP.get(ip);

  if (!entry || now - entry.windowStart > RATE_LIMIT_WINDOW_MS) {
    // New window.
    RATE_LIMIT_MAP.set(ip, { count: 1, windowStart: now });
    return false;
  }

  if (entry.count >= RATE_LIMIT_MAX) {
    return true;
  }

  entry.count++;
  return false;
}

// ---------------------------------------------------------------------------
// Validation helpers
// ---------------------------------------------------------------------------

const PRODUCT_ID_RE = /^[a-zA-Z0-9-]{1,50}$/;

function validateProductId(productId: string): boolean {
  return PRODUCT_ID_RE.test(productId);
}

// ---------------------------------------------------------------------------
// GET /api/reviews/[productId]
// ---------------------------------------------------------------------------

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ productId: string }> },
): Promise<NextResponse> {
  const { productId } = await params;

  if (!validateProductId(productId)) {
    return NextResponse.json(
      { error: 'Invalid product ID.' },
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }

  try {
    const [reviews, summary] = await Promise.all([
      getReviews(productId),
      getReviewSummary(productId),
    ]);

    return NextResponse.json(
      { reviews, summary },
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
        },
      },
    );
  } catch (err) {
    console.error('[GET /api/reviews] Unexpected error:', err);
    return NextResponse.json(
      { error: 'Internal server error.' },
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }
}

// ---------------------------------------------------------------------------
// POST /api/reviews/[productId]
// ---------------------------------------------------------------------------

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ productId: string }> },
): Promise<NextResponse> {
  const { productId } = await params;

  if (!validateProductId(productId)) {
    return NextResponse.json(
      { error: 'Invalid product ID.' },
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }

  // ── Rate limit by IP ───────────────────────────────────────────────────────
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0].trim() ??
    request.headers.get('x-real-ip') ??
    'unknown';

  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: 'Rate limit exceeded. Maximum 3 reviews per 24 hours.' },
      { status: 429, headers: { 'Content-Type': 'application/json' } },
    );
  }

  // ── Parse body ─────────────────────────────────────────────────────────────
  let body: { reviewerName?: unknown; rating?: unknown; body?: unknown };
  try {
    body = await request.json() as typeof body;
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON body.' },
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }

  const { reviewerName, rating, body: reviewBody } = body;

  // Quick pre-validation before calling createReview (returns better errors).
  if (typeof reviewerName !== 'string' || !reviewerName.trim()) {
    return NextResponse.json(
      { error: 'reviewerName is required.', field: 'reviewerName' },
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }
  if (typeof rating !== 'number' && typeof rating !== 'string') {
    return NextResponse.json(
      { error: 'rating is required.', field: 'rating' },
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }
  if (typeof reviewBody !== 'string' || !reviewBody.trim()) {
    return NextResponse.json(
      { error: 'body is required.', field: 'body' },
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }

  // ── Create review ──────────────────────────────────────────────────────────
  try {
    const review = await createReview({
      productId,
      reviewerName: String(reviewerName),
      rating: Number(rating),
      body: String(reviewBody),
    });

    return NextResponse.json(
      { review },
      {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      },
    );
  } catch (err) {
    if (err instanceof ReviewValidationError) {
      return NextResponse.json(
        { error: err.message, ...(err.field ? { field: err.field } : {}) },
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      );
    }
    console.error('[POST /api/reviews] Unexpected error:', err);
    return NextResponse.json(
      { error: 'Internal server error.' },
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }
}
