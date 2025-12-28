"use client";

import { useEffect } from "react";
import Navbar from "@/components/layout/Navbar";
import Categories from "@/components/home/Categories";
import PromoBanner from "@/components/home/PromoBanner";
import CTAButton from "@/components/home/CTAButton";
import Separator from "@/components/common/Separator";
import ReelCarousel from "@/components/home/ReelsCarousel";
import Footer from "@/components/layout/Footer";

export default function HomePage() {
  useEffect(() => {
    // no popup logic for now
  }, []);

  return (
    <>
      <Navbar />

      <main style={{ paddingTop: "72px" }}>

        <Categories />
        <Separator />
        <PromoBanner />
        <CTAButton />
        <ReelCarousel />

      </main>
      <Footer />
    </>
  );
}
