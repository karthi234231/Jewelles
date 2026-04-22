"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import "@/styles/pages/gift-finder.css";
import productsData from "@/app/utils/products.json";

// ─── Types ───────────────────────────────────────────────────────────────────

type Recipient = "her" | "mother" | "sister" | "myself" | "him";
type Occasion = "wedding" | "birthday" | "festival" | "anniversary" | "just-because";
type Budget = "under-1000" | "1000-2500" | "2500-5000" | "5000-plus";
type Style = "traditional" | "modern" | "festive" | "spiritual";
type Metal = "gold" | "silver" | "no-preference";

interface QuizAnswers {
  recipient: Recipient | null;
  occasion: Occasion | null;
  budget: Budget | null;
  style: Style | null;
  metal: Metal | null;
}

interface Product {
  id: string;
  name: string;
  subtitle: string;
  category: string;
  price: number;
  oldPrice?: number;
  images: string[];
  description?: string;
}

interface MatchScore {
  product: Product;
  score: number;
  reasons: string[];
}

// ─── Quiz Step Definitions ────────────────────────────────────────────────────

interface StepOption<T extends string> {
  value: T;
  label: string;
  emoji: string;
}

const STEPS_TOTAL = 5;

const recipientOptions: StepOption<Recipient>[] = [
  { value: "her", label: "Her (Wife / Girlfriend)", emoji: "💑" },
  { value: "mother", label: "Mother / Grandmother", emoji: "👩‍👩‍👦" },
  { value: "sister", label: "Sister / Friend", emoji: "👯" },
  { value: "myself", label: "Myself", emoji: "🪞" },
  { value: "him", label: "Him / Anyone", emoji: "🎁" },
];

const occasionOptions: StepOption<Occasion>[] = [
  { value: "wedding", label: "Wedding / Engagement", emoji: "💍" },
  { value: "birthday", label: "Birthday", emoji: "🎂" },
  { value: "festival", label: "Festival (Diwali / Pongal)", emoji: "🪔" },
  { value: "anniversary", label: "Anniversary", emoji: "💕" },
  { value: "just-because", label: "Just Because", emoji: "🌸" },
];

const budgetOptions: StepOption<Budget>[] = [
  { value: "under-1000", label: "Under ₹1,000", emoji: "💰" },
  { value: "1000-2500", label: "₹1,000 – ₹2,500", emoji: "💎" },
  { value: "2500-5000", label: "₹2,500 – ₹5,000", emoji: "✨" },
  { value: "5000-plus", label: "₹5,000+", emoji: "👑" },
];

const styleOptions: StepOption<Style>[] = [
  { value: "traditional", label: "Traditional & Classic", emoji: "🏺" },
  { value: "modern", label: "Modern & Minimal", emoji: "✨" },
  { value: "festive", label: "Festive & Bold", emoji: "🌟" },
  { value: "spiritual", label: "Spiritual & Meaningful", emoji: "🕉️" },
];

const metalOptions: StepOption<Metal>[] = [
  { value: "gold", label: "Gold Tone", emoji: "🥇" },
  { value: "silver", label: "Silver", emoji: "🥈" },
  { value: "no-preference", label: "No Preference", emoji: "✨" },
];

// ─── Scoring Logic ────────────────────────────────────────────────────────────

function getBudgetRange(budget: Budget): [number, number] {
  switch (budget) {
    case "under-1000":  return [0, 1000];
    case "1000-2500":   return [1000, 2500];
    case "2500-5000":   return [2500, 5000];
    case "5000-plus":   return [5000, Infinity];
  }
}

function scoreProduct(product: Product, answers: QuizAnswers): MatchScore {
  let score = 0;
  const reasons: string[] = [];

  // Budget scoring (+40 in range, +20 within 20% above, 0 otherwise)
  if (answers.budget) {
    const [min, max] = getBudgetRange(answers.budget);
    if (product.price >= min && (max === Infinity || product.price <= max)) {
      score += 40;
      reasons.push("Within your budget");
    } else if (max !== Infinity && product.price > max && product.price <= max * 1.2) {
      score += 20;
      reasons.push("Slightly above budget — great value");
    }
  }

  // Category match based on occasion + style
  const cat = product.category;

  if (answers.occasion === "wedding" || answers.occasion === "anniversary") {
    if (cat === "jhumkas" || cat === "gold-chains") {
      score += 30;
      reasons.push(
        answers.occasion === "wedding"
          ? "Perfect for weddings"
          : "Ideal for anniversaries"
      );
    }
  }

  if (answers.occasion === "festival") {
    if (cat === "festive" || cat === "silver-idols") {
      score += 30;
      reasons.push("Perfect for festivals");
    }
  }

  if (answers.style === "spiritual") {
    if (cat === "silver-idols") {
      score += 35;
      reasons.push("Spiritually meaningful");
    }
  }

  if (answers.style === "traditional") {
    if (cat === "jhumkas" || cat === "gold-chains") {
      score += 20;
      reasons.push("Classic traditional design");
    }
  }

  if (answers.style === "festive") {
    if (cat === "festive" || cat === "jhumkas") {
      score += 20;
      reasons.push("Bold festive style");
    }
  }

  if (answers.style === "modern") {
    if (cat === "gold-chains" || cat === "festive") {
      score += 15;
      reasons.push("Modern & minimal aesthetic");
    }
  }

  // Metal preference
  if (answers.metal === "gold") {
    if (cat === "gold-chains" || cat === "festive") {
      score += 15;
      reasons.push("Gold tone as preferred");
    }
  }
  if (answers.metal === "silver") {
    if (cat === "silver-idols" || cat === "jhumkas") {
      score += 15;
      reasons.push("Silver as preferred");
    }
  }

  // Has discount (good value)
  if (product.oldPrice && product.oldPrice > product.price) {
    score += 10;
    const pct = Math.round(((product.oldPrice - product.price) / product.oldPrice) * 100);
    reasons.push(`${pct}% off — great deal`);
  }

  // Multiple images = better presented product
  if (product.images.length > 1) {
    score += 5;
  }

  // Sale item
  if (product.oldPrice && product.oldPrice > product.price) {
    score += 10; // combined with discount above — intentional double signal
  }

  return { product, score, reasons };
}

function computeResults(answers: QuizAnswers): MatchScore[] {
  const allProducts = productsData as Product[];
  const scored = allProducts.map((p) => scoreProduct(p, answers));

  // Sort descending by score
  scored.sort((a, b) => b.score - a.score);

  // Use products with score >= 20; if fewer than 4, top 4 regardless
  const qualified = scored.filter((s) => s.score >= 20);
  const results = qualified.length >= 4 ? qualified.slice(0, 4) : scored.slice(0, 4);

  return results;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function encodeAnswers(answers: QuizAnswers): string {
  return btoa(JSON.stringify(answers));
}

function decodeAnswers(encoded: string): QuizAnswers | null {
  try {
    const parsed = JSON.parse(atob(encoded));
    return parsed as QuizAnswers;
  } catch {
    return null;
  }
}

function buildSummary(answers: QuizAnswers): string {
  const parts: string[] = [];

  if (answers.budget) {
    const budgetLabel = budgetOptions.find((b) => b.value === answers.budget)?.label ?? "";
    parts.push(`a budget of ${budgetLabel}`);
  }
  if (answers.occasion) {
    const occasionLabel = occasionOptions.find((o) => o.value === answers.occasion)?.label ?? "";
    parts.push(`a ${occasionLabel.toLowerCase()} occasion`);
  }
  if (answers.recipient) {
    const recipientLabel = recipientOptions.find((r) => r.value === answers.recipient)?.label ?? "";
    parts.push(`gifting ${recipientLabel.toLowerCase()}`);
  }

  if (parts.length === 0) return "Based on your preferences";
  return `Based on ${parts.join(", ")}`;
}

function buildWhatsAppMessage(answers: QuizAnswers): string {
  const recipientLabel = recipientOptions.find((r) => r.value === answers.recipient)?.label ?? "—";
  const occasionLabel = occasionOptions.find((o) => o.value === answers.occasion)?.label ?? "—";
  const budgetLabel = budgetOptions.find((b) => b.value === answers.budget)?.label ?? "—";
  const styleLabel = styleOptions.find((s) => s.value === answers.style)?.label ?? "—";
  const metalLabel = metalOptions.find((m) => m.value === answers.metal)?.label ?? "—";

  const answersText = [
    `Gift for: ${recipientLabel}`,
    `Occasion: ${occasionLabel}`,
    `Budget: ${budgetLabel}`,
    `Style: ${styleLabel}`,
    `Metal: ${metalLabel}`,
  ].join("\n");

  return `Hi! I used the Gift Finder on JOJEWELLS. My answers were:\n${answersText}\nCan you recommend something?`;
}

// ─── Generic Option Button ────────────────────────────────────────────────────

interface OptionButtonProps<T extends string> {
  option: StepOption<T>;
  isSelected: boolean;
  onSelect: (value: T) => void;
  autoFocusFirst?: boolean;
}

function OptionButton<T extends string>({
  option,
  isSelected,
  onSelect,
  autoFocusFirst,
}: OptionButtonProps<T>) {
  const ref = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (autoFocusFirst && ref.current) {
      ref.current.focus();
    }
  }, [autoFocusFirst]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect(option.value);
    }
  };

  return (
    <button
      ref={ref}
      type="button"
      role="button"
      aria-pressed={isSelected}
      className={`gf-option${isSelected ? " selected" : ""}`}
      onClick={() => onSelect(option.value)}
      onKeyDown={handleKeyDown}
    >
      <span className="gf-option-emoji" aria-hidden="true">
        {option.emoji}
      </span>
      <span className="gf-option-label">{option.label}</span>
    </button>
  );
}

// ─── Product Result Card ──────────────────────────────────────────────────────

interface ProductCardProps {
  matchScore: MatchScore;
  rank: number;
}

function ResultProductCard({ matchScore, rank }: ProductCardProps) {
  const { product, reasons } = matchScore;
  const hasDiscount = product.oldPrice !== undefined && product.oldPrice > product.price;
  const discount =
    hasDiscount && product.oldPrice
      ? Math.round(((product.oldPrice - product.price) / product.oldPrice) * 100)
      : 0;

  const handleWhatsApp = () => {
    const phone = "9553627999";
    const msg =
      `Hi! I found this on JOJEWELLS via Gift Finder:\n*${product.name}*\nPrice: ₹${product.price.toLocaleString("en-IN")}\nLink: ${window.location.origin}/product/${product.id}\n\nPlease confirm availability.`;
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  return (
    <article className="gf-product-card">
      {hasDiscount && discount > 0 && (
        <span className="gf-product-badge" aria-label={`${discount}% off`}>
          -{discount}%
        </span>
      )}
      {rank === 1 && (
        <span className="gf-match-badge">Best Match</span>
      )}

      <div className="gf-product-image-wrap">
        <img
          src={product.images[0]}
          alt={product.name}
          loading="lazy"
        />
      </div>

      <div className="gf-product-info">
        <h3 className="gf-product-name">{product.name}</h3>
        {product.subtitle && (
          <p className="gf-product-subtitle">{product.subtitle}</p>
        )}
        <div className="gf-product-price-row">
          <span className="gf-product-price">
            &#8377;{product.price.toLocaleString("en-IN")}
          </span>
          {hasDiscount && product.oldPrice && (
            <span className="gf-product-old-price">
              &#8377;{product.oldPrice.toLocaleString("en-IN")}
            </span>
          )}
        </div>
      </div>

      {reasons.length > 0 && (
        <div className="gf-match-reasons" aria-label="Why we recommend this">
          {reasons.slice(0, 2).map((reason, i) => (
            <span key={i} className="gf-reason-tag">
              {reason}
            </span>
          ))}
        </div>
      )}

      <div className="gf-product-actions">
        <Link
          href={`/product/${product.id}`}
          className="gf-btn-view"
          aria-label={`View details for ${product.name}`}
        >
          View Details
        </Link>
        <button
          type="button"
          className="gf-btn-wa-cart"
          onClick={handleWhatsApp}
          aria-label={`Add ${product.name} to cart via WhatsApp`}
        >
          <span aria-hidden="true">💬</span> Add via WhatsApp
        </button>
      </div>
    </article>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

const INITIAL_ANSWERS: QuizAnswers = {
  recipient: null,
  occasion: null,
  budget: null,
  style: null,
  metal: null,
};

export default function GiftFinderPage() {
  const searchParams = useSearchParams();

  const [step, setStep] = useState<number>(1);
  const [answers, setAnswers] = useState<QuizAnswers>(INITIAL_ANSWERS);
  const [showResults, setShowResults] = useState(false);
  const [copyToastVisible, setCopyToastVisible] = useState(false);
  const [liveAnnounce, setLiveAnnounce] = useState("");
  const [stepAnimKey, setStepAnimKey] = useState(0);

  // On mount: check for ?result= query param
  useEffect(() => {
    const resultParam = searchParams.get("result");
    if (resultParam) {
      const decoded = decodeAnswers(resultParam);
      if (decoded) {
        setAnswers(decoded);
        setShowResults(true);
      }
    }
  }, [searchParams]);

  // Announce step changes for screen readers
  const announce = useCallback((msg: string) => {
    setLiveAnnounce("");
    // slight delay so SR picks up the reset
    setTimeout(() => setLiveAnnounce(msg), 50);
  }, []);

  // Compute matched products — only when answers change
  const matchedResults = useMemo<MatchScore[]>(() => {
    if (!showResults) return [];
    return computeResults(answers);
  }, [showResults, answers]);

  const progressPct = ((step - 1) / STEPS_TOTAL) * 100;

  // ── Answer setters ──────────────────────────────────────────────────────────

  const setRecipient = (v: Recipient) =>
    setAnswers((prev) => ({ ...prev, recipient: v }));
  const setOccasion = (v: Occasion) =>
    setAnswers((prev) => ({ ...prev, occasion: v }));
  const setBudget = (v: Budget) =>
    setAnswers((prev) => ({ ...prev, budget: v }));
  const setStyle = (v: Style) =>
    setAnswers((prev) => ({ ...prev, style: v }));
  const setMetal = (v: Metal) =>
    setAnswers((prev) => ({ ...prev, metal: v }));

  // Current step answer getter for enabling the Next button
  const currentStepAnswered = (): boolean => {
    switch (step) {
      case 1: return answers.recipient !== null;
      case 2: return answers.occasion !== null;
      case 3: return answers.budget !== null;
      case 4: return answers.style !== null;
      case 5: return answers.metal !== null;
      default: return false;
    }
  };

  // ── Navigation ──────────────────────────────────────────────────────────────

  const goNext = () => {
    if (!currentStepAnswered()) return;
    if (step < STEPS_TOTAL) {
      const nextStep = step + 1;
      setStep(nextStep);
      setStepAnimKey((k) => k + 1);
      announce(`Step ${nextStep} of ${STEPS_TOTAL}: ${getStepQuestion(nextStep)}`);
    } else {
      // Final step — show results
      setShowResults(true);
      announce("Results are ready. We found the perfect pieces for you.");
    }
  };

  const goBack = () => {
    if (step > 1) {
      const prevStep = step - 1;
      setStep(prevStep);
      setStepAnimKey((k) => k + 1);
      announce(`Step ${prevStep} of ${STEPS_TOTAL}: ${getStepQuestion(prevStep)}`);
    }
  };

  const restart = () => {
    setAnswers(INITIAL_ANSWERS);
    setStep(1);
    setShowResults(false);
    setStepAnimKey((k) => k + 1);
    announce("Quiz restarted. Step 1 of 5.");
  };

  // ── Share ───────────────────────────────────────────────────────────────────

  const handleShare = () => {
    const encoded = encodeAnswers(answers);
    const url = `${window.location.origin}/gift-finder?result=${encoded}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopyToastVisible(true);
      setTimeout(() => setCopyToastVisible(false), 2500);
    });
  };

  // ── WhatsApp Stylist ────────────────────────────────────────────────────────

  const handleWhatsAppStylist = () => {
    const phone = "9553627999";
    const msg = buildWhatsAppMessage(answers);
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  // ── Step question helper ────────────────────────────────────────────────────

  function getStepQuestion(s: number): string {
    switch (s) {
      case 1: return "Who is this gift for?";
      case 2: return "What's the occasion?";
      case 3: return "What's your budget?";
      case 4: return "What's the preferred style?";
      case 5: return "Preferred metal?";
      default: return "";
    }
  }

  // ── Results Screen ──────────────────────────────────────────────────────────

  if (showResults) {
    const summary = buildSummary(answers);

    return (
      <main className="gf-page" id="main-content">
        {/* Screen-reader live region */}
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="gf-live-region"
        >
          {liveAnnounce}
        </div>

        <div className="gf-container gf-results">
          {/* Results Header */}
          <header className="gf-results-header">
            <h1 className="gf-results-title">
              We found the perfect pieces for you 💛
            </h1>
            <p className="gf-results-subtitle">{summary}</p>
          </header>

          {/* Action Buttons */}
          <div className="gf-results-actions">
            <button
              type="button"
              className="gf-btn-whatsapp"
              onClick={handleWhatsAppStylist}
              aria-label="WhatsApp a stylist with your quiz answers"
            >
              <span aria-hidden="true">💬</span> WhatsApp a Stylist
            </button>
            <button
              type="button"
              className="gf-btn-share"
              onClick={handleShare}
              aria-label="Copy shareable link to results"
            >
              <span aria-hidden="true">🔗</span> Share Results
            </button>
            <button
              type="button"
              className="gf-btn-restart"
              onClick={restart}
              aria-label="Restart the gift finder quiz"
            >
              <span aria-hidden="true">↩</span> Start Over
            </button>
          </div>

          {/* Product Grid */}
          {matchedResults.length > 0 ? (
            <section aria-label="Recommended products">
              <div className="gf-results-grid">
                {matchedResults.map((ms, i) => (
                  <ResultProductCard key={ms.product.id + i} matchScore={ms} rank={i + 1} />
                ))}
              </div>
            </section>
          ) : (
            <div className="gf-no-results" role="status">
              <span className="gf-no-results-icon" aria-hidden="true">🔍</span>
              <h3>No exact matches found</h3>
              <p>
                Try exploring our full collection or talk to a stylist for personal
                recommendations.
              </p>
            </div>
          )}
        </div>

        {/* Copy URL toast */}
        <div
          role="status"
          aria-live="polite"
          className={`gf-copy-toast${copyToastVisible ? " visible" : ""}`}
        >
          Link copied to clipboard!
        </div>
      </main>
    );
  }

  // ── Quiz Screen ─────────────────────────────────────────────────────────────

  return (
    <main className="gf-page" id="main-content">
      {/* Screen-reader live region */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="gf-live-region"
      >
        {liveAnnounce}
      </div>

      <div className="gf-container">
        {/* Page Header */}
        <header className="gf-header">
          <span className="gf-header-eyebrow">JOJEWELLS Gift Finder</span>
          <h1 className="gf-header-title">Find the Perfect Gift</h1>
          <p className="gf-header-subtitle">
            Answer 5 quick questions and we&apos;ll curate the best picks for you.
          </p>
        </header>

        {/* Progress Bar */}
        <div className="gf-progress-wrapper">
          <div className="gf-progress-label">
            <span>Your progress</span>
            <span className="gf-progress-step-text">
              Step {step} of {STEPS_TOTAL}
            </span>
          </div>
          <div
            className="gf-progress-track"
            role="progressbar"
            aria-valuenow={step}
            aria-valuemin={1}
            aria-valuemax={STEPS_TOTAL}
            aria-label={`Quiz progress: step ${step} of ${STEPS_TOTAL}`}
          >
            <div
              className="gf-progress-bar"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Step Card */}
        <div className="gf-step-card" key={stepAnimKey}>
          <span className="gf-step-number">
            Step {step} of {STEPS_TOTAL}
          </span>
          <h2 className="gf-step-question">{getStepQuestion(step)}</h2>

          {/* Step 1 — Recipient */}
          {step === 1 && (
            <div
              className="gf-options-grid"
              role="group"
              aria-label="Who is this gift for?"
            >
              {recipientOptions.map((opt, i) => (
                <OptionButton
                  key={opt.value}
                  option={opt}
                  isSelected={answers.recipient === opt.value}
                  onSelect={setRecipient}
                  autoFocusFirst={i === 0}
                />
              ))}
            </div>
          )}

          {/* Step 2 — Occasion */}
          {step === 2 && (
            <div
              className="gf-options-grid"
              role="group"
              aria-label="What is the occasion?"
            >
              {occasionOptions.map((opt, i) => (
                <OptionButton
                  key={opt.value}
                  option={opt}
                  isSelected={answers.occasion === opt.value}
                  onSelect={setOccasion}
                  autoFocusFirst={i === 0}
                />
              ))}
            </div>
          )}

          {/* Step 3 — Budget */}
          {step === 3 && (
            <div
              className="gf-options-grid"
              role="group"
              aria-label="What is your budget?"
            >
              {budgetOptions.map((opt, i) => (
                <OptionButton
                  key={opt.value}
                  option={opt}
                  isSelected={answers.budget === opt.value}
                  onSelect={setBudget}
                  autoFocusFirst={i === 0}
                />
              ))}
            </div>
          )}

          {/* Step 4 — Style */}
          {step === 4 && (
            <div
              className="gf-options-grid"
              role="group"
              aria-label="What is the preferred style?"
            >
              {styleOptions.map((opt, i) => (
                <OptionButton
                  key={opt.value}
                  option={opt}
                  isSelected={answers.style === opt.value}
                  onSelect={setStyle}
                  autoFocusFirst={i === 0}
                />
              ))}
            </div>
          )}

          {/* Step 5 — Metal */}
          {step === 5 && (
            <div
              className="gf-options-grid"
              role="group"
              aria-label="What metal do you prefer?"
            >
              {metalOptions.map((opt, i) => (
                <OptionButton
                  key={opt.value}
                  option={opt}
                  isSelected={answers.metal === opt.value}
                  onSelect={setMetal}
                  autoFocusFirst={i === 0}
                />
              ))}
            </div>
          )}

          {/* Navigation */}
          <nav className="gf-step-nav" aria-label="Quiz navigation">
            <button
              type="button"
              className="gf-btn-back"
              onClick={goBack}
              disabled={step === 1}
              aria-label="Go to previous step"
            >
              <span aria-hidden="true">&#8592;</span> Back
            </button>

            <button
              type="button"
              className="gf-btn-next"
              onClick={goNext}
              disabled={!currentStepAnswered()}
              aria-label={step === STEPS_TOTAL ? "See my results" : "Go to next step"}
            >
              {step === STEPS_TOTAL ? "See My Picks" : "Next"}
              <span aria-hidden="true">{step === STEPS_TOTAL ? " 💛" : " →"}</span>
            </button>
          </nav>
        </div>
      </div>
    </main>
  );
}
