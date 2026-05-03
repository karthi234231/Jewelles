"use client";

import "@/styles/components/testimonials.css";

interface Testimonial {
  name: string;
  location: string;
  rating: number;
  text: string;
  avatarColor: string;
}

const TESTIMONIALS: Testimonial[] = [
  {
    name: "Priya Lakshmi",
    location: "Vijayawada",
    rating: 5,
    text: "The silver Lakshmi idol I ordered is absolutely beautiful. The quality is outstanding and delivery was fast. Highly recommend Jewelles!",
    avatarColor: "#832729",
  },
  {
    name: "Ramesh Kumar",
    location: "Hyderabad",
    rating: 5,
    text: "Bought a gold chain for my wife's birthday. She loved it! The packaging was premium and the chain quality exceeded my expectations.",
    avatarColor: "#C5A059",
  },
  {
    name: "Sunitha Devi",
    location: "Visakhapatnam",
    rating: 5,
    text: "Ordered Ganesh idol for housewarming. The craftsmanship is exceptional. WhatsApp ordering was so easy - highly recommended!",
    avatarColor: "#22863a",
  },
  {
    name: "Anand Varma",
    location: "Guntur",
    rating: 4,
    text: "Great collection and reasonable prices. The gift wrapping option is wonderful. My mother loved the silver idol I gifted her.",
    avatarColor: "#1a6fa8",
  },
];

function StarRating({ count }: { count: number }) {
  return (
    <div className="testimonial-stars" aria-label={`${count} out of 5 stars`}>
      {"★".repeat(count)}
      {"☆".repeat(5 - count)}
    </div>
  );
}

export default function Testimonials() {
  return (
    <section className="testimonials-section">
      <h2 className="testimonials-heading">What Our Customers Say</h2>
      <div className="testimonials-grid">
        {TESTIMONIALS.map((t) => (
          <div key={t.name} className="testimonial-card">
            <StarRating count={t.rating} />
            <p className="testimonial-text">&ldquo;{t.text}&rdquo;</p>
            <div className="testimonial-author">
              <div
                className="testimonial-avatar"
                style={{ backgroundColor: t.avatarColor }}
                aria-hidden="true"
              >
                {t.name.charAt(0)}
              </div>
              <div>
                <div className="testimonial-name">{t.name}</div>
                <div className="testimonial-location">{t.location}</div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
