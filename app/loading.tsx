"use client";

import { useState, useEffect } from "react";

export default function SplashProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 1500); // 1.5s splash
    return () => clearTimeout(timer);
  }, []);

  if (loading) {
    // Show ONLY splash screen
    return (
      <div
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          width: "100vw",
          height: "100vh",
          backgroundColor: "#ffffff",
          zIndex: 9999,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <img
          src="/icons/icon-192x192.png"
          alt="Jewelles Logo"
          style={{
            width: "60px",
            height: "60px",
            display: "block",
          }}
        />
      </div>
    );
  }

  // After splash ends, show the full app
  return <>{children}</>;
}
