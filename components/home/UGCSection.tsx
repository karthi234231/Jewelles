"use client";

import Link from "next/link";
import "@/styles/components/ugc.css";

interface UGCPost {
  id: string;
  imageUrl: string;
  caption: string;
  handle: string;
  productId: string;
  productName: string;
  likes: number;
}

const UGC_POSTS: UGCPost[] = [
  {
    id: "ugc-1",
    imageUrl:
      "https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?w=400&q=80",
    caption: "Perfect for my sister's wedding 💕",
    handle: "@priya_styles",
    productId: "idol-001",
    productName: "Silver Ganesh Idol",
    likes: 234,
  },
  {
    id: "ugc-2",
    imageUrl:
      "https://images.unsplash.com/photo-1611652022419-a9419f74343d?w=400&q=80",
    caption: "Festival season ready ✨ #JOJEWELLS",
    handle: "@meena_k",
    productId: "idol-002",
    productName: "Silver Krishna Idol",
    likes: 187,
  },
  {
    id: "ugc-3",
    imageUrl:
      "https://images.unsplash.com/photo-1602173574767-37ac01994b2a?w=400&q=80",
    caption: "My go-to everyday jewellery 🌸",
    handle: "@ananya.r",
    productId: "idol-003",
    productName: "Silver Lakshmi Idol",
    likes: 312,
  },
  {
    id: "ugc-4",
    imageUrl:
      "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=400&q=80",
    caption: "Traditional & timeless 🙏",
    handle: "@kavitha_m",
    productId: "idol-001",
    productName: "Silver Ganesh Idol",
    likes: 156,
  },
  {
    id: "ugc-5",
    imageUrl:
      "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?w=400&q=80",
    caption: "Got this for Diwali 🪔 Absolutely love it!",
    handle: "@sowmya.tel",
    productId: "idol-002",
    productName: "Silver Krishna Idol",
    likes: 421,
  },
  {
    id: "ugc-6",
    imageUrl:
      "https://images.unsplash.com/photo-1506630448388-4e683c67ddb0?w=400&q=80",
    caption: "Gifted this to Amma for her birthday 💛",
    handle: "@divya_bhima",
    productId: "idol-003",
    productName: "Silver Lakshmi Idol",
    likes: 289,
  },
];

function InstagramIcon() {
  return (
    <svg
      className="ugc-instagram-icon"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient
          id="ugc-ig-grad"
          cx="30%"
          cy="107%"
          r="150%"
        >
          <stop offset="0%" stopColor="#fdf497" />
          <stop offset="5%" stopColor="#fdf497" />
          <stop offset="45%" stopColor="#fd5949" />
          <stop offset="60%" stopColor="#d6249f" />
          <stop offset="90%" stopColor="#285AEB" />
        </radialGradient>
      </defs>
      <rect
        x="2"
        y="2"
        width="20"
        height="20"
        rx="5"
        ry="5"
        fill="url(#ugc-ig-grad)"
      />
      <circle cx="12" cy="12" r="4.5" stroke="#fff" strokeWidth="1.5" fill="none" />
      <circle cx="17.5" cy="6.5" r="1.1" fill="#fff" />
    </svg>
  );
}

function HeartIcon() {
  return (
    <svg
      className="ugc-likes-icon"
      viewBox="0 0 24 24"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
    </svg>
  );
}

interface UGCCardProps {
  post: UGCPost;
}

function UGCCard({ post }: UGCCardProps) {
  return (
    <article
      className="ugc-card"
      role="article"
      aria-label={`${post.handle}: ${post.caption}`}
      tabIndex={0}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={post.imageUrl}
        alt={`${post.productName} — customer photo by ${post.handle}`}
        className="ugc-img"
        loading="lazy"
        width={400}
        height={500}
        style={{ objectFit: "cover", height: "auto" }}
      />

      <div className="ugc-overlay" aria-hidden="true">
        <p className="ugc-caption">{post.caption}</p>
        <p className="ugc-handle">{post.handle}</p>

        <div className="ugc-actions">
          <span className="ugc-likes">
            <HeartIcon />
            {post.likes.toLocaleString("en-IN")}
          </span>

          <Link
            href={`/product/${post.productId}`}
            className="ugc-shop-link"
            aria-label={`Shop ${post.productName} - as seen on ${post.handle}`}
            tabIndex={0}
          >
            Shop this look &rarr;
          </Link>
        </div>
      </div>
    </article>
  );
}

export default function UGCSection() {
  return (
    <section className="ugc-section" aria-labelledby="ugc-section-title">
      <header className="ugc-header">
        <div className="ugc-header-row">
          <InstagramIcon />
          <h2 className="ugc-title" id="ugc-section-title">
            Seen on Our Customers
          </h2>
        </div>
        <p className="ugc-subtitle">Tag us @jojewells to be featured</p>
      </header>

      <div className="ugc-masonry" role="feed" aria-label="Customer photos">
        {UGC_POSTS.map((post) => (
          <UGCCard key={post.id} post={post} />
        ))}
      </div>

      <div className="ugc-cta">
        <a
          href="https://instagram.com/karthii_k1"
          className="ugc-cta-btn"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Share your look on Instagram — opens Instagram"
        >
          <span className="ugc-cta-icon" aria-hidden="true">
            <InstagramIcon />
          </span>
          Share Your Look
        </a>
      </div>
    </section>
  );
}
