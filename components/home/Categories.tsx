import Link from "next/link";
import Image from "next/image";
import "@/styles/categories.css";

const CATEGORIES = [
  {
    name: "Festive",
    slug: "festive",
    image: "https://i.etsystatic.com/11238098/r/il/a4b489/4709946293/il_1080xN.4709946293_qzye.jpg",
    spin: true,
  },
  {
    name: "Jhumkas",
    slug: "jhumkas",
    image: "https://ts3.mm.bing.net/th?id=OIP.2MPn79Nef9icSxtSwvjhVgHaHa&pid=15.1",
    spin: false,
  },
  {
    name: "Gold Chains",
    slug: "gold-chains",
    image: "https://content.api.news/v3/images/bin/54cad961b064711f5bde83f79772e5a8",
    spin: false,
  },
  {
    name: "Silver Idols",
    slug: "silver-idols",
    image: "https://i.etsystatic.com/11238098/r/il/a4b489/4709946293/il_1080xN.4709946293_qzye.jpg",
    spin: false,
  },
];

export default function Categories() {
  return (
    <section className="categories-section">
      <h2 className="categories-title">Shop by Category</h2>
      <div className="categories-grid">
        {CATEGORIES.map((cat) => (
          <Link key={cat.name} href={`/categories/${cat.slug}`} className="category">
            <div className={`circle${cat.spin ? ' spin' : ''}`}>
              <Image src={cat.image} alt={cat.name} width={110} height={110} />
            </div>
            <span className="catName">{cat.name}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
