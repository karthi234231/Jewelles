import "@/styles/components/trust.css";

interface TrustItem {
  icon: string;
  title: string;
  subtitle: string;
}

const TRUST_ITEMS: TrustItem[] = [
  {
    icon: "🚚",
    title: "Free Delivery above ₹999",
    subtitle: "Pan India shipping",
  },
  {
    icon: "✅",
    title: "100% Authentic Jewelry",
    subtitle: "Certified & verified",
  },
  {
    icon: "💬",
    title: "WhatsApp Support",
    subtitle: "Available 9 AM – 9 PM",
  },
  {
    icon: "🎁",
    title: "Gift Wrapping Available",
    subtitle: "Premium packaging",
  },
];

export default function TrustStrip() {
  return (
    <div className="trust-strip">
      <div className="trust-inner">
        {TRUST_ITEMS.map((item) => (
          <div key={item.title} className="trust-item">
            <span className="trust-icon" aria-hidden="true">
              {item.icon}
            </span>
            <div className="trust-text">
              <strong>{item.title}</strong>
              <span>{item.subtitle}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
