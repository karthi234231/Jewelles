"use client";

import { useState } from "react";
import Link from "next/link";
import "@/styles/pages/how-to-order.css";

// ---------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------

type Step = {
  num: number;
  icon: string;
  title: string;
  desc: string;
  action: { label: string; href: string } | null;
  note?: string | null;
};

const STEPS: Step[] = [
  {
    num: 1,
    icon: "🔍",
    title: "Browse Our Collection",
    desc: "Explore our beautiful collection of silver idols, gold chains, jhumkas, and more. Use the search bar or browse by category to find what you love.",
    action: { label: "Browse Collections →", href: "/collections" },
  },
  {
    num: 2,
    icon: "🛒",
    title: "Add to Cart",
    desc: "Found something you like? Click 'Add to Cart' or 'Buy Now'. You can add multiple items and choose gift wrapping for ₹50 per item.",
    action: null,
    note: null,
  },
  {
    num: 3,
    icon: "💬",
    title: "Checkout via WhatsApp",
    desc: "Click the 'Checkout via WhatsApp' button. We'll open WhatsApp with your complete order details pre-filled. Just hit send!",
    action: null,
    note: "WhatsApp is how we process all orders. It's fast, secure, and you can track your order right in the chat.",
  },
  {
    num: 4,
    icon: "✅",
    title: "Confirm & Pay",
    desc: "Our team will confirm your order within 1–2 hours. We'll share payment details (UPI, bank transfer, or cash on delivery in Visakhapatnam area).",
    action: null,
    note: null,
  },
];

const FAQS = [
  {
    q: "Do you deliver outside Visakhapatnam?",
    a: "Yes! We deliver across Andhra Pradesh and all major Indian cities. Delivery takes 3–5 business days.",
  },
  {
    q: "What payment methods do you accept?",
    a: "We accept UPI (GPay, PhonePe, Paytm), bank transfer, and cash on delivery (Visakhapatnam only).",
  },
  {
    q: "Can I return or exchange?",
    a: "Yes! We offer 7-day easy returns. Just WhatsApp us with your order details.",
  },
  {
    q: "Is the silver/gold authentic?",
    a: "Absolutely. All our products are certified authentic. We stand behind every product we sell.",
  },
  {
    q: "How do I track my order?",
    a: "Just message us on WhatsApp! Our team will update you with tracking details once your order ships.",
  },
];

// ---------------------------------------------------------------------------
// FAQ Item — accordion with local open/close state
// ---------------------------------------------------------------------------

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="hto-faq-item">
      <button
        className="hto-faq-q"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
      >
        <span>{q}</span>
        <span aria-hidden="true" style={{ flexShrink: 0, fontSize: 18 }}>
          {open ? "−" : "+"}
        </span>
      </button>
      {open && <p className="hto-faq-a">{a}</p>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function HowToOrderPage() {
  return (
    <main className="hto-page">
      {/* Back link */}
      <Link href="/" className="hto-back">
        ← Back to Home
      </Link>

      {/* Hero */}
      <h1 className="hto-title">How to Order — Simple Guide</h1>
      <p className="hto-subtitle">Order your favorite jewelry in just 4 easy steps!</p>

      {/* Steps */}
      <ol className="hto-steps" aria-label="Ordering steps">
        {STEPS.map((step) => (
          <li key={step.num} className="hto-step">
            <span className="hto-step-num" aria-hidden="true">
              {step.num}
            </span>
            <div className="hto-step-body">
              <div className="hto-step-icon" aria-hidden="true">
                {step.icon}
              </div>
              <h2 className="hto-step-title">{step.title}</h2>
              <p className="hto-step-desc">{step.desc}</p>
              {step.note && <p className="hto-note">{step.note}</p>}
              {step.action && (
                <Link href={step.action.href} className="hto-step-action">
                  {step.action.label}
                </Link>
              )}
            </div>
          </li>
        ))}
      </ol>

      {/* FAQ */}
      <section className="hto-faq" aria-label="Frequently asked questions">
        <h2 className="hto-faq-title">Frequently Asked Questions</h2>
        {FAQS.map((faq) => (
          <FaqItem key={faq.q} q={faq.q} a={faq.a} />
        ))}
      </section>

      {/* CTA */}
      <div className="hto-cta">
        <h2>Ready to order?</h2>
        <p>Browse our collection or reach out on WhatsApp!</p>
        <div className="hto-cta-actions">
          <Link href="/collections" className="hto-cta-primary">
            Browse Collections
          </Link>
          <a
            href="https://wa.me/919963489861"
            target="_blank"
            rel="noopener noreferrer"
            className="hto-cta-secondary"
          >
            Chat on WhatsApp
          </a>
        </div>
      </div>
    </main>
  );
}
