"use client";

import products from "@/app/utils/products.json";
import ProductGallery from "@/components/product/ProductGallery";
import ProductInfo from "@/components/product/ProductInfo";
import ProductBottomBar from "@/components/product/ProductBottomBar";
import { useParams } from "next/navigation";

export default function ProductPage() {
    const { id } = useParams();
    const product = products.find((p) => p.id === id);

    if (!product) {
        return <div className="pt-24 text-center">Product not found</div>;
    }

    return (
        <main className="pt-[72px] min-h-screen bg-background-light dark:bg-background-dark">
            <section className="max-w-md mx-auto px-4 flex flex-col h-full gap-5">
                <ProductGallery images={product.images} />
                <ProductInfo product={product} />
            </section>

            <ProductBottomBar {...product} />

        </main>
    );
}
