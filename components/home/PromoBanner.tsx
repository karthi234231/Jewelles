import '@/styles/promo.css';


import { useEffect, useState } from "react";

const images = [
    "https://images.unsplash.com/photo-1605100804763-247f67b3557e",
    "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f",
    "https://images.unsplash.com/photo-1617038260897-41a1f14a8ca0",
];

export default function PromoBanner() {
    const [index, setIndex] = useState(0);

    useEffect(() => {
        const timer = setInterval(() => {
            setIndex((prev) => (prev + 1) % images.length);
        }, 3500);

        return () => clearInterval(timer);
    }, []);

    return (
        <section className="promo-banner">
            {images.map((img, i) => (
                <img
                    key={i}
                    src={img}
                    className={`promo-image ${i === index ? "active" : ""}`}
                    alt="Jewellery Promotion"
                />
            ))}

            <div className="promo-overlay" />

            <div className="promo-brand">
                <span>JOJEWELLS</span>
            </div>
        </section>
    );
}
