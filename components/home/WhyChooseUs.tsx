import "@/styles/components/why-choose.css";

interface Feature {
  icon: string;
  title: string;
  description: string;
}

const FEATURES: Feature[] = [
  {
    icon: "💎",
    title: "Handpicked Designs",
    description: "Every piece carefully selected for quality and beauty",
  },
  {
    icon: "🏆",
    title: "Certified Purity",
    description:
      "Genuine silver and gold with authenticity guaranteed",
  },
  {
    icon: "💬",
    title: "Easy WhatsApp Ordering",
    description: "Order in minutes via WhatsApp, no app needed",
  },
  {
    icon: "📦",
    title: "Secure Packaging",
    description:
      "Your jewelry arrives safely in premium gift boxes",
  },
  {
    icon: "🔄",
    title: "7-Day Returns",
    description:
      "Not satisfied? Return within 7 days, no questions asked",
  },
  {
    icon: "🌟",
    title: "500+ Happy Customers",
    description:
      "Trusted by families across Andhra Pradesh",
  },
];

export default function WhyChooseUs() {
  return (
    <section className="why-section">
      <h2 className="why-heading">
        Why Choose <span>JoJewells?</span>
      </h2>
      <div className="why-grid">
        {FEATURES.map((feature) => (
          <div key={feature.title} className="why-card">
            <div className="why-icon" aria-hidden="true">
              {feature.icon}
            </div>
            <div className="why-title">{feature.title}</div>
            <div className="why-desc">{feature.description}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
