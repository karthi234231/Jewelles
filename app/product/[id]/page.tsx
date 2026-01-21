import products from "@/app/utils/products.json";
import ProductPage from "./ProductPage";

export default async function ProductRoute({ params }: { params: Promise<{ id: string }> }) {
  // ✅ unwrap the params promise
  const { id } = await params;

  const product = products.find((p) => p.id === id);

  if (!product) {
    return <div>Product not found</div>;
  }

  return <ProductPage product={product} />;
}
