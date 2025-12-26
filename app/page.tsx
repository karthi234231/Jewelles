"use client";

import { useEffect, useState } from "react";
import Navbar from "@/components/layout/Navbar";
import Categories from "@/components/home/Categories";
import PromoBanner from "@/components/home/PromoBanner";
import CTAButton from "@/components/home/CTAButton";
import LoginPopup from "@/app/auth/LoginPopup";

export default function HomePage() {
  const [showPopup, setShowPopup] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowPopup(true);
    }, 10000); // ⏱ 10 seconds

    return () => clearTimeout(timer);
  }, []);

  return (
    <>
      <Navbar />

      <main style={{ paddingTop: "72px" }}>
        <Categories />
        <PromoBanner />
        <CTAButton />
      </main>

      {/* LOGIN POPUP */}
      <LoginPopup
        open={showPopup}
        onClose={() => setShowPopup(false)}
      />
    </>
  );
}
