"use client";

import Categories from "@/components/home/Categories";
import PromoBanner from "@/components/home/PromoBanner";
import CTAButton from "@/components/home/CTAButton";
import Separator from "@/components/common/Separator";
import ReelCarousel from "@/components/home/ReelsCarousel";
export default function HomePage() {
  return (
    <main className="fade-in pt-20"> {/* pt-20 = 80px top padding */}
      <Categories />
      <Separator />
      <PromoBanner />
      <CTAButton />
      <ReelCarousel />
 
    </main>
  );
}
