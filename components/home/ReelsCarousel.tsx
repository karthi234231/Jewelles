"use client";

import { useEffect, useRef, useState } from "react";
import "@/styles/components/reels-carousel.css";

interface Reel {
    id: string;
    type: "youtube" | "instagram" | "facebook";
    url: string;
}

const reelsData: Reel[] = [
    { id: "yt1", type: "youtube", url: "https://www.youtube.com/embed/59_usZm0HRg" },
    { id: "yt2", type: "youtube", url: "https://www.youtube.com/embed/NIdHUIVXaww" },
    { id: "yt3", type: "youtube", url: "https://www.youtube.com/embed/6UwOxrfJqPA" },
    { id: "yt4", type: "youtube", url: "https://www.youtube.com/embed/xxfjf3smJmk" },
    { id: "yt5", type: "youtube", url: "https://www.youtube.com/embed/87ljuIdrnKE" }
];

export default function ReelsCarousel() {
    const containerRef = useRef<HTMLDivElement>(null);
    const [centerIndex, setCenterIndex] = useState(0);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const handleScroll = () => {
            const cards = Array.from(container.children) as HTMLElement[];
            const containerCenter =
                container.scrollLeft + container.offsetWidth / 2;

            let closestIndex = 0;
            let minDistance = Infinity;

            cards.forEach((card, index) => {
                const cardCenter =
                    card.offsetLeft + card.offsetWidth / 2;
                const distance = Math.abs(containerCenter - cardCenter);

                if (distance < minDistance) {
                    minDistance = distance;
                    closestIndex = index;
                }
            });

            setCenterIndex(closestIndex);
        };

        container.addEventListener("scroll", handleScroll);
        handleScroll(); // initial detect

        return () => container.removeEventListener("scroll", handleScroll);
    }, []);

    return (
        <section className="reels-carousel-section">
            <h2 className="reels-title">Our Reels</h2>

            <div className="reels-carousel" ref={containerRef}>
                {reelsData.map((reel, idx) => {
                    const isCenter = idx === centerIndex;

                    return (
                        <div
                            key={reel.id}
                            className={`reel-card ${isCenter ? "center" : ""}`}
                        >
                            {reel.type === "youtube" && (
                                <iframe
                                    loading="lazy"
                                    src={`${reel.url}?autoplay=${isCenter ? 1 : 0}&mute=1&controls=1&playsinline=1`}
                                    allow="autoplay; encrypted-media"
                                    allowFullScreen
                                />
                            )}
                        </div>
                    );
                })}
            </div>
        </section>
    );
}
