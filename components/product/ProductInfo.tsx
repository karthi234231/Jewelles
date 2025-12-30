import styles from "@/styles/product/ProductInfo.module.css";

export default function ProductInfo({
  product,
}: {
  product: {
    name: string;
    subtitle: string;
    price: number;
    oldPrice?: number;
    description?: string;
  };
}) {
  return (
    <section className={styles.wrapper}>
      <div>
        <div className={styles.priceRow}>
          {product.oldPrice && <span className={styles.oldPrice}>₹{product.oldPrice}</span>}
          <span className={styles.price}>₹{product.price}</span>
        </div>
        <p className={styles.tax}>MRP incl. of all taxes</p>
      </div>

      <h2 className={styles.title}>{product.name}</h2>
      {product.subtitle && <p className={styles.subtitle}>{product.subtitle}</p>}
      {product.description && <p className={styles.description}>{product.description}</p>}
    </section>
  );
}
