"use client";

import { useEffect, useRef, useState } from "react";
import "@/styles/components/reels-carousel.css";

interface Reel {
    id: string;
    url: string;
}

const reelsData: Reel[] = [
    { id: "1", url: "https://www.youtube.com/embed/59_usZm0HRg" },
    { id: "2", url: "https://www.youtube.com/embed/NIdHUIVXaww" },
    { id: "3", url: "https://www.youtube.com/embed/6UwOxrfJqPA" },
    { id: "4", url: "https://www.youtube.com/embed/xxfjf3smJmk" },
    { id: "5", url: "https://www.youtube.com/embed/87ljuIdrnKE" },
];

export default function ReelsCarousel() {
    const containerRef = useRef<HTMLDivElement>(null);
    const [centerIndex, setCenterIndex] = useState(0);

    const reels = [...reelsData, ...reelsData, ...reelsData];

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        container.scrollLeft = container.scrollWidth / 3;

        let raf: number;
        const speed = 0.35;

        const animate = () => {
            if (!container) return;

            container.scrollLeft += speed;

            const sectionWidth = container.scrollWidth / 3;
            if (container.scrollLeft >= sectionWidth * 2) {
                container.scrollLeft -= sectionWidth;
            }

            const cardWidth = 282;
            const index =
                Math.round(container.scrollLeft / cardWidth) % reelsData.length;
            setCenterIndex(index);

            raf = requestAnimationFrame(animate);
        };

        raf = requestAnimationFrame(animate);
        return () => cancelAnimationFrame(raf);
    }, []);

    return (
        <section className="reels-carousel-section">
            <h2 className="reels-title">Our Reels</h2>

            <div className="reels-carousel" ref={containerRef}>
                {reels.map((reel, idx) => {
                    const isCenter = idx % reelsData.length === centerIndex;
                    return (
                        <div
                            key={`${reel.id}-${idx}`}
                            className={`reel-card ${isCenter ? "center" : ""}`}
                        >
                            <iframe
                                loading={isCenter ? "eager" : "lazy"}
                                src={`${reel.url}?autoplay=${isCenter ? 1 : 0}&mute=1&controls=1`}
                                allow="autoplay; encrypted-media"
                                allowFullScreen
                            />
                        </div>
                    );
                })}
            </div>
        </section>
    );
}
