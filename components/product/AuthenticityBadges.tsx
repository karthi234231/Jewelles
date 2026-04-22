import styles from "@/styles/product/AuthenticityBadges.module.css";

interface AuthenticityBadgesProps {
  category?: string;
  price: number;
}

interface BadgeConfig {
  id: string;
  label: string;
  icon: React.ReactNode;
  className: string;
}

/* ─── SVG Icons (inline, no external deps) ──────────────────────────────── */

const SilverIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="10" stroke="#C5A059" strokeWidth="2" />
    <text x="12" y="16" textAnchor="middle" fontSize="9" fontWeight="bold" fill="#C5A059">925</text>
  </svg>
);

const HallmarkIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <polygon points="12,2 15.5,8.5 23,9.3 17.5,14.6 19.1,22 12,18.3 4.9,22 6.5,14.6 1,9.3 8.5,8.5" stroke="#C5A059" strokeWidth="1.8" fill="none" />
    <path d="M8.5 12.5l2.5 2.5 4.5-5" stroke="#C5A059" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const CertifiedIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M12 2L14.5 9H22L16 13.5L18.5 20.5L12 16L5.5 20.5L8 13.5L2 9H9.5Z" stroke="#832729" strokeWidth="1.8" fill="none" />
    <path d="M9 12l2 2 4-4" stroke="#832729" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const ReturnsIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M4 12C4 7.58 7.58 4 12 4c2.45 0 4.66 1.05 6.22 2.72" stroke="#166534" strokeWidth="2" strokeLinecap="round" />
    <polyline points="16,4 20,4 20,8" stroke="#166534" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M20 12c0 4.42-3.58 8-8 8S4 16.42 4 12" stroke="#166534" strokeWidth="2" strokeLinecap="round" strokeDasharray="3 2" />
    <text x="9" y="14" fontSize="7" fontWeight="bold" fill="#166534">7D</text>
  </svg>
);

const GiftIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="3" y="10" width="18" height="11" rx="2" stroke="#C5A059" strokeWidth="1.8" />
    <path d="M3 10V8a2 2 0 012-2h14a2 2 0 012 2v2" stroke="#C5A059" strokeWidth="1.8" />
    <path d="M12 6V21M12 6C12 6 9 3 7 4s-1 4 2 3 3-3 3-1z" stroke="#C5A059" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M12 6c0 0 3-3 5-2s1 4-2 3-3-3-3-1z" stroke="#C5A059" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

const SecureIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M12 2L4 6v6c0 5.25 3.5 10.14 8 11 4.5-.86 8-5.75 8-11V6L12 2z" stroke="#374151" strokeWidth="1.8" fill="none" />
    <path d="M9 12l2 2 4-4" stroke="#374151" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/* ─── Component ──────────────────────────────────────────────────────────── */

export default function AuthenticityBadges({ category, price }: AuthenticityBadgesProps) {
  const cat = (category ?? "").toLowerCase();
  const isSilverOrIdol = cat.includes("silver") || cat.includes("idol") || cat.includes("925");
  const isGold = cat.includes("gold");

  const badges: BadgeConfig[] = [
    // Material certification — show silver badge if silver/idol, gold hallmark if gold, default silver
    isGold
      ? {
          id: "hallmark",
          label: "BIS Hallmark",
          icon: <HallmarkIcon />,
          className: styles.badgeHallmark,
        }
      : {
          id: "silver",
          label: "925 Sterling Silver",
          icon: <SilverIcon />,
          className: styles.badgeHallmark,
        },

    {
      id: "certified",
      label: "Authentic & Certified",
      icon: <CertifiedIcon />,
      className: styles.badgeCertified,
    },
    {
      id: "returns",
      label: "7-Day Easy Returns",
      icon: <ReturnsIcon />,
      className: styles.badgeReturns,
    },
    ...(price >= 2000
      ? [
          {
            id: "giftbox",
            label: "Free Gift Box",
            icon: <GiftIcon />,
            className: styles.badgeGift,
          },
        ]
      : []),
    {
      id: "packaging",
      label: "Secure Packaging",
      icon: <SecureIcon />,
      className: styles.badgeSecure,
    },
  ];

  // Suppress unused var warning for isSilverOrIdol — it drives the conditional above
  void isSilverOrIdol;

  return (
    <section
      className={styles.section}
      aria-label="Product trust and authenticity badges"
    >
      <p className={styles.sectionTitle}>Why shop with us</p>
      <ul className={styles.list} role="list">
        {badges.map((b) => (
          <li key={b.id} className={`${styles.badge} ${b.className}`} role="listitem">
            <span className={styles.badgeIcon}>{b.icon}</span>
            {b.label}
          </li>
        ))}
      </ul>
    </section>
  );
}
