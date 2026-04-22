import products from "@/app/utils/products.json";
import ProductPage from "./ProductPage";

export default async function ProductRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const product = products.find((p) => p.id === id);

  if (!product) {
    return <div>Product not found</div>;
  }

  // Pass up to 4 related products from the same category (excluding current)
  const relatedProducts = products
    .filter((p) => p.category === product.category && p.id !== product.id)
    .slice(0, 4);

  return <ProductPage product={product} relatedProducts={relatedProducts} />;
}
