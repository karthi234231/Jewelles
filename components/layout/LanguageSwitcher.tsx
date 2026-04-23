"use client";

import { useLanguage } from "@/context/LanguageContext";
import { Locale } from "@/lib/i18n/messages";

const LANG_OPTIONS: { locale: Locale; label: string; ariaLabel: string }[] = [
  { locale: "en", label: "EN", ariaLabel: "Switch to English" },
  { locale: "te", label: "తె", ariaLabel: "తెలుగుకు మారండి" },
  { locale: "hi", label: "हि", ariaLabel: "हिंदी में बदलें" },
];

export default function LanguageSwitcher() {
  const { locale, setLocale } = useLanguage();

  return (
    <div
      style={{
        display: "flex",
        gap: "4px",
        alignItems: "center",
      }}
      role="group"
      aria-label="Language selector"
    >
      {LANG_OPTIONS.map(({ locale: loc, label, ariaLabel }) => {
        const isActive = locale === loc;
        return (
          <button
            key={loc}
            onClick={() => setLocale(loc)}
            aria-label={ariaLabel}
            aria-pressed={isActive}
            style={{
              padding: "3px 9px",
              borderRadius: "999px",
              fontSize: "11px",
              fontWeight: 600,
              lineHeight: 1.4,
              cursor: "pointer",
              border: `1.5px solid #832729`,
              background: isActive ? "#832729" : "transparent",
              color: isActive ? "#ffffff" : "#832729",
              transition: "background 0.18s, color 0.18s",
              fontFamily: "inherit",
              letterSpacing: "0.02em",
              minWidth: "28px",
              textAlign: "center",
            }}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
