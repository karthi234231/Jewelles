"use client";

export default function OfflinePage() {
  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: "#f8f6ed",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "2rem",
        fontFamily: "'Georgia', 'Times New Roman', serif",
        textAlign: "center",
      }}
    >
      {/* Logo */}
      <div
        style={{
          marginBottom: "2rem",
        }}
      >
        <span
          style={{
            fontSize: "2.5rem",
            fontWeight: "bold",
            color: "#832729",
            letterSpacing: "0.15em",
            textTransform: "uppercase",
          }}
        >
          JO
        </span>
        <span
          style={{
            fontSize: "2.5rem",
            fontWeight: "bold",
            color: "#C5A059",
            letterSpacing: "0.15em",
            textTransform: "uppercase",
          }}
        >
          JEWELLS
        </span>
      </div>

      {/* Decorative divider */}
      <div
        style={{
          width: "60px",
          height: "2px",
          backgroundColor: "#C5A059",
          marginBottom: "2rem",
        }}
      />

      {/* Offline icon */}
      <div
        style={{
          fontSize: "4rem",
          marginBottom: "1.5rem",
          lineHeight: 1,
        }}
      >
        &#9785;
      </div>

      {/* Heading */}
      <h1
        style={{
          fontSize: "2rem",
          fontWeight: "bold",
          color: "#832729",
          marginBottom: "1rem",
          margin: "0 0 1rem 0",
        }}
      >
        You&apos;re Offline
      </h1>

      {/* Message */}
      <p
        style={{
          fontSize: "1.1rem",
          color: "#5a4a3a",
          maxWidth: "420px",
          lineHeight: "1.7",
          margin: "0 0 2rem 0",
        }}
      >
        It looks like you&apos;ve lost your internet connection. You can still
        browse jewellery collections that were previously loaded &mdash; they
        are saved on your device for offline viewing.
      </p>

      {/* Try Again button */}
      <button
        onClick={() => window.location.reload()}
        style={{
          backgroundColor: "#832729",
          color: "#f8f6ed",
          border: "2px solid #832729",
          borderRadius: "4px",
          padding: "0.75rem 2.5rem",
          fontSize: "1rem",
          fontFamily: "inherit",
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          cursor: "pointer",
          transition: "background-color 0.2s, color 0.2s",
        }}
        onMouseEnter={(e) => {
          const btn = e.currentTarget;
          btn.style.backgroundColor = "#C5A059";
          btn.style.borderColor = "#C5A059";
          btn.style.color = "#f8f6ed";
        }}
        onMouseLeave={(e) => {
          const btn = e.currentTarget;
          btn.style.backgroundColor = "#832729";
          btn.style.borderColor = "#832729";
          btn.style.color = "#f8f6ed";
        }}
      >
        Try Again
      </button>

      {/* Footer note */}
      <p
        style={{
          marginTop: "3rem",
          fontSize: "0.85rem",
          color: "#9a8a7a",
          letterSpacing: "0.05em",
        }}
      >
        &copy; {new Date().getFullYear()} JOJEWELLS &mdash; Crafted with love
      </p>
    </div>
  );
}
