"use client";

import { useRef, useState, useEffect } from "react";

type Props = {
  images: string[];
};

export default function ProductGallery({ images }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [currentIndex, setCurrentIndex] = useState(0);

  const handleScroll = () => {
    if (!containerRef.current) return;

    const scrollLeft = containerRef.current.scrollLeft;
    const width = containerRef.current.clientWidth;

    const index = Math.round(scrollLeft / width);
    setCurrentIndex(index);
  };

  if (!images.length) {
    return <div className="w-full aspect-square rounded-xl bg-gray-200 dark:bg-gray-800" />;
  }

  return (
    <div className="relative w-full aspect-square overflow-hidden rounded-xl bg-black">
      {/* Scrollable Images */}
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="flex h-full w-full overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar"
      >
        {images.map((img, i) => (
          <div key={i} className="relative h-full w-full flex-shrink-0 snap-center">
            <img
              src={img}
              alt={`Product image ${i + 1}`}
              className="h-full w-full object-cover"
              draggable={false}
              loading="lazy"
            />
          </div>
        ))}
      </div>

      {/* Image Counter */}
      <div className="absolute bottom-3 right-3 rounded-full bg-black/70 px-3 py-1 text-xs font-medium text-white backdrop-blur">
        {Math.min(currentIndex + 1, images.length)} / {images.length}
      </div>
    </div>
  );
}
