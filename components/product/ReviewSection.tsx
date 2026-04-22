"use client";

import { useState } from "react";
import StarRating from "@/components/product/StarRating";
import "@/styles/components/reviews.css";

interface Review {
  id: string;
  name: string;
  rating: number;
  date: string;
  text: string;
  verified: boolean;
}

const SAMPLE_REVIEWS: Review[] = [
  {
    id: "1",
    name: "Priya S.",
    rating: 5,
    date: "March 2026",
    text: "Beautiful quality! The idol looks exactly as shown. Very happy with the purchase.",
    verified: true,
  },
  {
    id: "2",
    name: "Ramesh K.",
    rating: 4,
    date: "February 2026",
    text: "Good product, packaging was excellent. Delivery was on time. Recommended!",
    verified: true,
  },
  {
    id: "3",
    name: "Ananya M.",
    rating: 5,
    date: "January 2026",
    text: "Ordered for my mother's birthday. She absolutely loved it. Will order again!",
    verified: true,
  },
];

const AVERAGE_RATING = 4.7;
const TOTAL_REVIEWS = SAMPLE_REVIEWS.length;

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

interface ReviewSectionProps {
  productId: string;
  productName: string;
}

export default function ReviewSection({ productId: _productId, productName }: ReviewSectionProps) {
  const [showForm, setShowForm] = useState(false);
  const [formName, setFormName] = useState("");
  const [formRating, setFormRating] = useState(0);
  const [formText, setFormText] = useState("");
  const [toast, setToast] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setToast(true);
    setFormName("");
    setFormRating(0);
    setFormText("");
    setShowForm(false);
    setTimeout(() => setToast(false), 3500);
  }

  return (
    <section className="reviews-section" aria-label={`Reviews for ${productName}`}>
      {/* Toast */}
      {toast && (
        <div
          style={{
            position: "fixed",
            bottom: 80,
            left: "50%",
            transform: "translateX(-50%)",
            background: "#1a1a1a",
            color: "#fff",
            padding: "12px 24px",
            borderRadius: 10,
            fontSize: 14,
            fontWeight: 600,
            zIndex: 9999,
            boxShadow: "0 4px 20px rgba(0,0,0,0.25)",
            whiteSpace: "nowrap",
          }}
          role="status"
          aria-live="polite"
        >
          Thank you for your review!
        </div>
      )}

      {/* Header */}
      <div className="reviews-header">
        <h2 className="reviews-title">Customer Reviews</h2>
        <div style={{ display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap" }}>
          <div className="reviews-average">
            <span className="reviews-avg-number">{AVERAGE_RATING}</span>
            <div className="reviews-avg-detail">
              <StarRating rating={AVERAGE_RATING} size="md" />
              <span className="reviews-avg-count">
                Based on {TOTAL_REVIEWS} reviews
              </span>
            </div>
          </div>
          <button
            className="btn-write-review"
            onClick={() => setShowForm((prev) => !prev)}
            aria-expanded={showForm}
          >
            {showForm ? "Cancel" : "Write a Review"}
          </button>
        </div>
      </div>

      {/* Review Form */}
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
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              required
              autoComplete="name"
            />
          </div>

          <div className="review-form-group">
            <label className="review-form-label">Your Rating</label>
            <div style={{ marginTop: 4 }}>
              <StarRating
                rating={formRating}
                size="lg"
                interactive
                onChange={setFormRating}
              />
              {formRating === 0 && (
                <span style={{ fontSize: 12, color: "#999", marginLeft: 8 }}>
                  Click a star to rate
                </span>
              )}
            </div>
          </div>

          <div className="review-form-group">
            <label className="review-form-label" htmlFor="review-text">
              Your Review
            </label>
            <textarea
              id="review-text"
              className="review-form-textarea"
              placeholder="Tell others what you think about this product..."
              value={formText}
              onChange={(e) => setFormText(e.target.value)}
              required
            />
          </div>

          <button
            className="btn-submit-review"
            type="submit"
            disabled={!formName.trim() || formRating === 0 || !formText.trim()}
          >
            Submit Review
          </button>
        </form>
      )}

      {/* Review List */}
      <div>
        {SAMPLE_REVIEWS.map((review) => (
          <div key={review.id} className="review-card">
            <div className="review-card-header">
              <div className="review-avatar" aria-hidden="true">
                {getInitials(review.name)}
              </div>
              <div className="review-meta">
                <div className="review-name">{review.name}</div>
                <div className="review-date-line">
                  <span className="review-date">{review.date}</span>
                  {review.verified && (
                    <span className="review-verified">✓ Verified Purchase</span>
                  )}
                </div>
              </div>
              <StarRating rating={review.rating} size="sm" />
            </div>
            <p className="review-text">{review.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
