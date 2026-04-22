"use client";

import {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
  KeyboardEvent,
} from "react";
import { markHelpful } from "@/lib/reviews";
import type { Review, ReviewSummary } from "@/lib/reviews";
import "@/styles/components/reviews.css";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface ReviewSectionProps {
  productId: string;
  productName: string;
}

interface FormData {
  name: string;
  rating: number;
  body: string;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const AVATAR_COLORS = [
  "#832729",
  "#5a6e3a",
  "#2e5d8e",
  "#7a4a9e",
  "#c07a2f",
  "#2e8e7a",
  "#8e2e6a",
  "#3a5a8e",
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function getAvatarColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) {
    h = (Math.imul(31, h) + name.charCodeAt(i)) | 0;
  }
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length];
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-IN", {
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

function stripHtml(s: string): string {
  return s.replace(/<[^>]*>/g, "").trim();
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

/** SVG-based filled/empty star — no emoji. */
function StarIcon({
  filled,
  half,
  size = 18,
}: {
  filled: boolean;
  half?: boolean;
  size?: number;
}) {
  const id = useMemo(() => `half-${Math.random().toString(36).slice(2)}`, []);
  const gold = "#C5A059";
  const empty = "#e0e0e0";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      {half && (
        <defs>
          <linearGradient id={id}>
            <stop offset="50%" stopColor={gold} />
            <stop offset="50%" stopColor={empty} />
          </linearGradient>
        </defs>
      )}
      <path
        d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"
        fill={half ? `url(#${id})` : filled ? gold : empty}
      />
    </svg>
  );
}

/** Display-only star row for a numeric rating. */
function StarDisplay({
  rating,
  size = 18,
  ariaLabel,
}: {
  rating: number;
  size?: number;
  ariaLabel?: string;
}) {
  return (
    <span
      className="star-display"
      aria-label={ariaLabel ?? `${rating} out of 5 stars`}
    >
      {Array.from({ length: 5 }, (_, i) => {
        const filled = rating >= i + 1;
        const half = !filled && rating >= i + 0.5;
        return <StarIcon key={i} filled={filled} half={half} size={size} />;
      })}
    </span>
  );
}

/** Interactive star picker with keyboard support. */
function StarPicker({
  value,
  onChange,
}: {
  value: number;
  onChange: (r: number) => void;
}) {
  const [hovered, setHovered] = useState(0);
  const display = hovered || value;

  const handleKey = useCallback(
    (e: KeyboardEvent<HTMLSpanElement>, idx: number) => {
      if (e.key === "ArrowRight" || e.key === "ArrowUp") {
        e.preventDefault();
        onChange(Math.min(5, idx + 2));
      } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
        e.preventDefault();
        onChange(Math.max(1, idx));
      } else if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        onChange(idx + 1);
      }
    },
    [onChange]
  );

  return (
    <span
      className="star-picker"
      role="radiogroup"
      aria-label="Select your rating"
      onMouseLeave={() => setHovered(0)}
    >
      {Array.from({ length: 5 }, (_, i) => (
        <span
          key={i}
          role="radio"
          aria-checked={value === i + 1}
          aria-label={`${i + 1} star${i !== 0 ? "s" : ""}`}
          tabIndex={value === i + 1 || (value === 0 && i === 0) ? 0 : -1}
          className="star-picker-star"
          onClick={() => onChange(i + 1)}
          onMouseEnter={() => setHovered(i + 1)}
          onKeyDown={(e) => handleKey(e, i)}
        >
          <StarIcon filled={display >= i + 1} size={26} />
        </span>
      ))}
      {value === 0 && (
        <span className="star-picker-hint" aria-hidden="true">
          Click a star to rate
        </span>
      )}
    </span>
  );
}

/** Skeleton card shown while loading. */
function ReviewSkeleton() {
  return (
    <div className="review-card review-skeleton" aria-hidden="true">
      <div className="review-card-header">
        <div className="skeleton-avatar" />
        <div className="skeleton-meta">
          <div className="skeleton-line skeleton-line-name" />
          <div className="skeleton-line skeleton-line-date" />
        </div>
        <div className="skeleton-stars" />
      </div>
      <div className="skeleton-line skeleton-line-body" />
      <div className="skeleton-line skeleton-line-body-short" />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function ReviewSection({ productId, productName }: ReviewSectionProps) {
  // ── State ────────────────────────────────────────────────────────────────
  const [reviews, setReviews] = useState<Review[]>([]);
  const [summary, setSummary] = useState<ReviewSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState<FormData>({ name: "", rating: 0, body: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  const [helpfulMarked, setHelpfulMarked] = useState<Set<string>>(new Set());

  const liveRef = useRef<HTMLDivElement>(null);

  // ── Seed helpful state from localStorage on mount ────────────────────────
  useEffect(() => {
    if (typeof window === "undefined") return;
    const keys = Object.keys(window.localStorage).filter((k) =>
      k.startsWith("joje_helpful_")
    );
    const ids = keys.map((k) => k.replace("joje_helpful_", ""));
    if (ids.length > 0) setHelpfulMarked(new Set(ids));
  }, []);

  // ── Fetch reviews ────────────────────────────────────────────────────────
  const fetchReviews = useCallback(async () => {
    setIsLoading(true);
    setLoadError(false);
    try {
      const res = await fetch(`/api/reviews/${productId}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { reviews: Review[]; summary: ReviewSummary };
      setReviews(data.reviews);
      setSummary(data.summary);
    } catch (err) {
      console.error("[ReviewSection] fetch error:", err);
      setLoadError(true);
    } finally {
      setIsLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  // ── Computed ─────────────────────────────────────────────────────────────
  const isFormValid = useMemo(
    () =>
      stripHtml(formData.name).length >= 2 &&
      formData.rating > 0 &&
      stripHtml(formData.body).length >= 10,
    [formData]
  );

  const bodyCharCount = useMemo(() => stripHtml(formData.body).length, [formData.body]);

  // ── Handlers ─────────────────────────────────────────────────────────────
  const handleToggleForm = useCallback(() => {
    setShowForm((prev) => !prev);
    setSubmitError(null);
    setSubmitSuccess(false);
  }, []);

  const handleNameChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) =>
      setFormData((prev) => ({ ...prev, name: e.target.value })),
    []
  );

  const handleBodyChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      if (e.target.value.length <= 1000)
        setFormData((prev) => ({ ...prev, body: e.target.value }));
    },
    []
  );

  const handleRatingChange = useCallback(
    (r: number) => setFormData((prev) => ({ ...prev, rating: r })),
    []
  );

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!isFormValid || isSubmitting) return;
      setIsSubmitting(true);
      setSubmitError(null);

      try {
        const res = await fetch(`/api/reviews/${productId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            reviewerName: formData.name,
            rating: formData.rating,
            body: formData.body,
          }),
        });

        const json = (await res.json()) as
          | { review: Review }
          | { error: string; field?: string };

        if (!res.ok) {
          const errJson = json as { error: string };
          setSubmitError(errJson.error ?? "Submission failed. Please try again.");
          return;
        }

        const { review } = json as { review: Review };

        // Optimistic prepend.
        setReviews((prev) => [review, ...prev]);
        setSummary((prev) => {
          if (!prev) return prev;
          const newCount = prev.totalCount + 1;
          const newAvg =
            Math.round(
              ((prev.averageRating * prev.totalCount + review.rating) / newCount) * 10
            ) / 10;
          const star = Math.min(5, Math.max(1, review.rating)) as 1 | 2 | 3 | 4 | 5;
          return {
            averageRating: newAvg,
            totalCount: newCount,
            distribution: {
              ...prev.distribution,
              [star]: prev.distribution[star] + 1,
            },
          };
        });

        setSubmitSuccess(true);
        setShowForm(false);
        setFormData({ name: "", rating: 0, body: "" });
      } catch (err) {
        console.error("[ReviewSection] submit error:", err);
        setSubmitError("Network error. Please try again.");
      } finally {
        setIsSubmitting(false);
      }
    },
    [formData, isFormValid, isSubmitting, productId]
  );

  const handleHelpful = useCallback(
    (reviewId: string) => {
      if (helpfulMarked.has(reviewId)) return;

      // Optimistic update.
      setReviews((prev) =>
        prev.map((r) =>
          r.id === reviewId ? { ...r, helpfulCount: r.helpfulCount + 1 } : r
        )
      );
      setHelpfulMarked((prev) => new Set([...prev, reviewId]));

      try {
        markHelpful(reviewId, productId);
      } catch (err) {
        // Revert on failure.
        console.error("[ReviewSection] markHelpful error:", err);
        setReviews((prev) =>
          prev.map((r) =>
            r.id === reviewId ? { ...r, helpfulCount: r.helpfulCount - 1 } : r
          )
        );
        setHelpfulMarked((prev) => {
          const next = new Set(prev);
          next.delete(reviewId);
          return next;
        });
      }
    },
    [helpfulMarked, productId]
  );

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <section
      className="reviews-section"
      aria-label={`Reviews for ${productName}`}
      aria-busy={isLoading}
    >
      {/* Live region for accessibility announcements */}
      <div
        ref={liveRef}
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {submitSuccess ? "Your review was submitted successfully. Thank you!" : ""}
      </div>

      {/* Success toast */}
      {submitSuccess && (
        <div className="review-toast" role="status">
          Thank you! Your review has been submitted.
        </div>
      )}

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="reviews-header">
        <h2 className="reviews-title">Customer Reviews</h2>
        <div className="reviews-header-right">
          {summary && (
            <div className="reviews-average">
              <span className="reviews-avg-number" aria-hidden="true">
                {summary.averageRating.toFixed(1)}
              </span>
              <div className="reviews-avg-detail">
                <StarDisplay
                  rating={summary.averageRating}
                  ariaLabel={`Average ${summary.averageRating.toFixed(1)} out of 5`}
                />
                <span className="reviews-avg-count">
                  ({summary.totalCount} review{summary.totalCount !== 1 ? "s" : ""})
                </span>
              </div>
            </div>
          )}
          <button
            className="btn-write-review"
            onClick={handleToggleForm}
            aria-expanded={showForm}
          >
            {showForm ? "Cancel" : "Write a Review"}
          </button>
        </div>
      </div>

      {/* ── Distribution bar chart ─────────────────────────────────────────── */}
      {summary && summary.totalCount > 0 && (
        <div className="reviews-distribution" aria-label="Rating distribution">
          {([5, 4, 3, 2, 1] as const).map((star) => {
            const count = summary.distribution[star];
            const pct =
              summary.totalCount > 0
                ? Math.round((count / summary.totalCount) * 100)
                : 0;
            return (
              <div key={star} className="dist-row">
                <span className="dist-label" aria-hidden="true">
                  {star}★
                </span>
                <div
                  className="dist-bar-track"
                  role="meter"
                  aria-label={`${star} star: ${count} reviews (${pct}%)`}
                  aria-valuenow={pct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="dist-bar-fill"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="dist-count">{count}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Write Review Form ─────────────────────────────────────────────── */}
      {showForm && (
        <form className="review-form" onSubmit={handleSubmit} noValidate>
          <p className="review-form-title">Share Your Experience</p>

          <div className="review-form-group">
            <label className="review-form-label" htmlFor="review-name">
              Your Name
            </label>
            <input
              id="review-name"
              className="review-form-input"
              type="text"
              placeholder="e.g. Priya S."
              value={formData.name}
              onChange={handleNameChange}
              maxLength={60}
              autoComplete="name"
              required
            />
            {formData.name.length > 0 && stripHtml(formData.name).length < 2 && (
              <span className="review-form-hint review-form-hint--error">
                Name must be at least 2 characters.
              </span>
            )}
          </div>

          <div className="review-form-group">
            <label className="review-form-label">Your Rating</label>
            <StarPicker value={formData.rating} onChange={handleRatingChange} />
          </div>

          <div className="review-form-group">
            <label className="review-form-label" htmlFor="review-body">
              Your Review
            </label>
            <textarea
              id="review-body"
              className="review-form-textarea"
              placeholder="Tell others what you think about this product..."
              value={formData.body}
              onChange={handleBodyChange}
              required
            />
            <div className="review-char-counter">
              <span
                className={
                  bodyCharCount < 10
                    ? "review-char-counter--warn"
                    : bodyCharCount > 950
                    ? "review-char-counter--danger"
                    : ""
                }
              >
                {bodyCharCount}
              </span>
              &thinsp;/&thinsp;1000
              {bodyCharCount < 10 && (
                <span className="review-form-hint review-form-hint--error" style={{ marginLeft: 8 }}>
                  (minimum 10)
                </span>
              )}
            </div>
          </div>

          {submitError && (
            <p className="review-form-error" role="alert">
              {submitError}
            </p>
          )}

          <button
            className="btn-submit-review"
            type="submit"
            disabled={!isFormValid || isSubmitting}
            aria-disabled={!isFormValid || isSubmitting}
          >
            {isSubmitting ? "Submitting…" : "Submit Review"}
          </button>
        </form>
      )}

      {/* ── Loading / Error / List ────────────────────────────────────────── */}
      {isLoading ? (
        <div aria-label="Loading reviews">
          <ReviewSkeleton />
          <ReviewSkeleton />
          <ReviewSkeleton />
        </div>
      ) : loadError ? (
        <div className="review-load-error" role="alert">
          <p>Couldn&apos;t load reviews. Please try again.</p>
          <button className="btn-retry" onClick={fetchReviews}>
            Retry
          </button>
        </div>
      ) : reviews.length === 0 ? (
        <p className="reviews-empty">
          No reviews yet. Be the first to share your experience!
        </p>
      ) : (
        <ol className="review-list" role="list" aria-label="Customer reviews">
          {reviews.map((review) => (
            <li key={review.id} className="review-card" role="listitem">
              <div className="review-card-header">
                <div
                  className="review-avatar"
                  aria-hidden="true"
                  style={{ background: getAvatarColor(review.reviewerName) }}
                >
                  {getInitials(review.reviewerName)}
                </div>
                <div className="review-meta">
                  <div className="review-name">{review.reviewerName}</div>
                  <div className="review-date-line">
                    <span className="review-date">
                      {formatDate(review.createdAt)}
                    </span>
                    {review.verifiedPurchase && (
                      <span className="review-verified">
                        <svg width="10" height="10" viewBox="0 0 12 12" aria-hidden="true">
                          <path
                            d="M10.5 2.5L4.5 9.5 1.5 6.5"
                            stroke="#22863a"
                            strokeWidth="1.8"
                            fill="none"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                        &nbsp;Verified Purchase
                      </span>
                    )}
                  </div>
                </div>
                <StarDisplay
                  rating={review.rating}
                  size={14}
                  ariaLabel={`Rated ${review.rating} out of 5`}
                />
              </div>

              {/* Review body — pre-wrap preserves line breaks; no HTML rendered */}
              <p className="review-text" style={{ whiteSpace: "pre-wrap" }}>
                {review.body}
              </p>

              {/* Helpful */}
              <div className="review-helpful">
                <button
                  className={`btn-helpful${helpfulMarked.has(review.id) ? " btn-helpful--marked" : ""}`}
                  onClick={() => handleHelpful(review.id)}
                  disabled={helpfulMarked.has(review.id)}
                  aria-pressed={helpfulMarked.has(review.id)}
                  aria-label={`Mark review by ${review.reviewerName} as helpful`}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3m7-10v3a3 3 0 0 1-3 3H9l-2 9h11a2 2 0 0 0 2-1.7l1-7A2 2 0 0 0 19 5h-5z"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
                <span className="review-helpful-text">
                  {review.helpfulCount} found this helpful
                </span>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
