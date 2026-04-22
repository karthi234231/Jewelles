"use client";

import { useState } from "react";
import dynamic from "next/dynamic";

import HeroBanner from "@/components/home/HeroBanner";
import TrustStrip from "@/components/home/TrustStrip";
import Categories from "@/components/home/Categories";
import PromoBanner from "@/components/home/PromoBanner";
import CTAButton from "@/components/home/CTAButton";
import Separator from "@/components/common/Separator";
import ReelCarousel from "@/components/home/ReelsCarousel";
import HomeProd from "@/components/home/HomeProd";
import WhyChooseUs from "@/components/home/WhyChooseUs";
import Testimonials from "@/components/home/Testimonials";
import GiftFinderBanner from "@/components/home/GiftFinderBanner";
import UGCSection from "@/components/home/UGCSection";

// Dynamic imports — SSR disabled for localStorage-dependent components
const ForYou = dynamic(() => import("@/components/home/ForYou"), {
  ssr: false,
});
const RecentlyViewed = dynamic(
  () => import("@/components/common/RecentlyViewed"),
  { ssr: false }
);
const VisualSearch = dynamic(
  () => import("@/components/search/VisualSearch"),
  { ssr: false }
);

export default function HomePage() {
  const [isVsOpen, setIsVsOpen] = useState(false);

  return (
    <main className="fade-in">
      {/* Visual search trigger — floats over hero */}
      <div style={{ position: "relative" }}>
        <HeroBanner />
        <button
          onClick={() => setIsVsOpen(true)}
          style={{
            position: "absolute",
            bottom: "20px",
            right: "20px",
            background: "rgba(255,255,255,0.15)",
            backdropFilter: "blur(8px)",
            border: "1px solid rgba(255,255,255,0.3)",
            color: "#fff",
            padding: "8px 16px",
            borderRadius: "99px",
            fontSize: "13px",
            fontWeight: 600,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "6px",
            transition: "all 0.2s",
          }}
          aria-label="Search by photo — find similar jewelry"
        >
          📷 Search by Photo
        </button>
      </div>

      <TrustStrip />
      <Categories />
      <Separator />
      <GiftFinderBanner />
      <PromoBanner />
      <HomeProd />
      <ForYou />
      <Separator />
      <UGCSection />
      <WhyChooseUs />
      <CTAButton />
      <div id="reels">
        <ReelCarousel />
      </div>
      <Testimonials />
      <RecentlyViewed maxItems={6} title="Continue Browsing" />

      <VisualSearch isOpen={isVsOpen} onClose={() => setIsVsOpen(false)} />
    </main>
  );
}
