"use client";

import ProductCard from "@/components/product/ProductCard";

export default function ProductGrid({ products }: { products: any[] }) {
  return (
    <div className="grid gap-6 grid-cols-2">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
