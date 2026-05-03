"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import "@/styles/components/hero.css";

export default function HeroBanner() {
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = contentRef.current;
    if (el) {
      el.classList.add("hero-visible");
    }
  }, []);

  return (
    <section className="hero">
      {/* Decorative background ornament */}
      <div className="hero-ornament" aria-hidden="true">
        ✨💍
      </div>

      <div ref={contentRef} className="hero-content">
        {/* Establishment tag */}
        <span className="hero-tag">Est. 2020 · Visakhapatnam, Andhra Pradesh</span>

        {/* Main heading */}
        <h1 className="hero-heading">
          Crafted with <span>Love.</span>
          <br />
          Worn with <span>Pride.</span>
        </h1>

        {/* Subtext */}
        <p className="hero-sub">
          Discover our handpicked collection of authentic silver idols, gold
          chains &amp; traditional jewelry
        </p>

        {/* CTA buttons */}
        <div className="hero-actions">
          <Link href="/collections" className="btn-hero-primary">
            Shop Now
          </Link>
          <a href="#reels" className="btn-hero-secondary">
            View Story
          </a>
        </div>

        {/* Footer tag line */}
        <p className="hero-footer">Est. 2020 · Visakhapatnam, Andhra Pradesh</p>
      </div>
    </section>
  );
}
