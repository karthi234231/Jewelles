"use client";

import Link from "next/link";

interface CTAButtonProps {
  text?: string;
}

export default function CTAButton({
  text = "View All Collections",
}: CTAButtonProps) {
  return (
    <div style={{ display: "flex", justifyContent: "center", marginTop: "10px" }}>
      <Link href="/collections">
        <button
          style={{
            backgroundColor: "#202634",
            color: "#ffffff",
            padding: "14px 32px",
            borderRadius: "10px",
            border: "1px solid rgba(255,255,255,0.15)",
            boxShadow:
              "0 8px 20px rgba(0,0,0,0.25), inset 0 1px 0 rgba(255,255,255,0.15)",
            fontSize: "12px",
            fontWeight: 500,
            letterSpacing: "1.5px",
            textTransform: "uppercase",
            width: "100%",
            maxWidth: "320px",
            cursor: "pointer",
            transition: "all 0.3s ease",
            opacity: 1,
          }}
        >
          {text}
        </button>
      </Link>
    </div>
  );
}
