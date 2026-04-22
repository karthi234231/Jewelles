"use client";

import { useState, useEffect } from "react";
import "@/styles/components/loader.css";

export default function SplashProvider({ children }: { children: React.ReactNode }) {
  const [phase, setPhase] = useState<"loading" | "fading" | "done">("loading");

  useEffect(() => {

    // Bar fills in 2.6s (matches CSS animation) — hold for 100ms then fade
    const fadeTimer = setTimeout(() => setPhase("fading"), 2700);
    // Remove overlay from DOM after fade transition (550ms)
    const doneTimer = setTimeout(() => setPhase("done"), 3250);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, []);

  return (
    <>
      {/* Overlay — removed from DOM when done */}
      {phase !== "done" && (
        <div
          className={`splash-overlay${phase === "fading" ? " splash-fade-out" : ""}`}
          aria-hidden="true"
          role="presentation"
        >
          <div className="splash-content">

            {/* Decorative diamond ornament */}
            <div className="splash-ornament">◆ ◇ ◆</div>

            {/* Brand name */}
            <div className="splash-logo-text" aria-label="JOJEWELLS">
              JO<span>JEWELLS</span>
            </div>

            {/* Tagline */}
            <p className="splash-tagline">Timeless Elegance</p>

            {/* Play Store-style fill bar */}
            <div className="splash-progress-track" role="progressbar" aria-label="Loading">
              <div className="splash-progress-bar" />
            </div>

            {/* Breathing dots */}
            <div className="splash-dots" aria-hidden="true">
              <span /><span /><span />
            </div>

          </div>
        </div>
      )}

      {/* App content always renders underneath for faster hydration */}
      {children}
    </>
  );
}
