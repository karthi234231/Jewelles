"use client";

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

export default function HomePage() {
  return (
    <main className="fade-in">
      <HeroBanner />
      <TrustStrip />
      <Categories />
      <Separator />
      <PromoBanner />
      <HomeProd />
      <WhyChooseUs />
      <CTAButton />
      <div id="reels">
        <ReelCarousel />
      </div>
      <Testimonials />
    </main>
  );
}
