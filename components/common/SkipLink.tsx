"use client";

export default function SkipLink() {
  return (
    <a
      href="#main-content"
      style={{
        position: "absolute",
        top: "-100%",
        left: "8px",
        zIndex: 9999,
        background: "#832729",
        color: "#fff",
        padding: "8px 16px",
        borderRadius: "0 0 8px 8px",
        fontWeight: 700,
        fontSize: "14px",
        transition: "top 0.2s",
      }}
      onFocus={(e) => { e.currentTarget.style.top = "0"; }}
      onBlur={(e) => { e.currentTarget.style.top = "-100%"; }}
    >
      Skip to main content
    </a>
  );
}
