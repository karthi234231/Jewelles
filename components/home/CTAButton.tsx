"use client";

interface CTAButtonProps {
    text?: string;
    onClick?: () => void;
}

export default function CTAButton({
    text = "View All Collections",
    onClick,
}: CTAButtonProps) {
    return (
        <div style={{ display: "flex", justifyContent: "center", marginTop: "32px" }}>
            <button
                onClick={onClick}
                style={{
                    backgroundColor: "#832729",           // Luxury burgundy
                    color: "#ffffff",
                    padding: "14px 32px",
                    borderRadius: "999px",                // Pill shape
                    border: "1px solid rgba(255,255,255,0.15)", // Soft luxury border
                    boxShadow:
                        "0 8px 20px rgba(0,0,0,0.25), inset 0 1px 0 rgba(255,255,255,0.15)", // Premium depth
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
                onMouseEnter={(e) => {
                    e.currentTarget.style.opacity = "0.92";
                    e.currentTarget.style.boxShadow =
                        "0 12px 28px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.2)";
                }}
                onMouseLeave={(e) => {
                    e.currentTarget.style.opacity = "1";
                    e.currentTarget.style.boxShadow =
                        "0 8px 20px rgba(0,0,0,0.25), inset 0 1px 0 rgba(255,255,255,0.15)";
                }}
            >
                {text}
            </button>
        </div>
    );
}
