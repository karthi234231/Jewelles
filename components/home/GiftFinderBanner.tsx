import Link from "next/link";
import "@/styles/components/gift-finder-banner.css";

export default function GiftFinderBanner() {
  return (
    <section className="gfb-section" aria-label="Gift finder feature">
      <div className="gfb-card">
        {/* Left: text content */}
        <div className="gfb-content">
          <p className="gfb-label">✨ New Feature</p>
          <h2 className="gfb-heading">Not sure what to gift?</h2>
          <p className="gfb-sub">
            Answer 5 quick questions and we&apos;ll find the perfect jewel for
            your occasion, budget, and style.
          </p>
          <Link href="/gift-finder" className="gfb-cta" aria-label="Find the perfect gift — open gift finder quiz">
            Find the Perfect Gift →
          </Link>
          <Link
            href="/gift-finder#how-it-works"
            className="gfb-secondary-link"
            aria-label="Learn how the gift finder works"
          >
            How it works
          </Link>
        </div>

        {/* Right: decorative jewelry emoji */}
        <div className="gfb-deco" role="img" aria-hidden="true">
          💍
        </div>
      </div>
    </section>
  );
}
