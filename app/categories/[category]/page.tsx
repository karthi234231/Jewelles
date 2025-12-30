import Link from "next/link";
import products from "@/app/utils/products.json";
import "@/styles/pages/products.css";

export default async function CategoryPage({
    params,
}: {
    params: Promise<{ category: string }>;
}) {
    const { category } = await params;

    const filteredProducts = products.filter(
        (p) => p.category.toLowerCase() === category.toLowerCase()
    );

    return (
        <div className="category-page flex flex-col min-h-screen max-w-[720px] mx-auto bg-background-light dark:bg-background-dark text-gray-900 dark:text-white font-display">

            {/* ================= Header ================= */}
            <header className="luxury-header sticky top-0 z-50 px-4 pt-4 pb-3 flex flex-col gap-3">

                {/* Breadcrumb */}
                <nav className="flex items-center text-xs font-medium gap-1">
                    <span className="text-gray-500 cursor-pointer">Home</span>
                    <span className="material-symbols-outlined text-[10px] text-gray-400">
                        chevron_right
                    </span>
                    <span className="font-semibold capitalize">
                        {category.replace("-", " ")}
                    </span>
                </nav>

                {/* Title */}
                <div className="flex items-center justify-between">
                    <h1 className="text-2xl font-bold tracking-tight capitalize">
                        {category.replace("-", " ")}
                    </h1>
                    <span className="text-sm font-semibold text-primary">
                        {filteredProducts.length} Results
                    </span>
                </div>

                {/* Filters */}
                <div className="flex gap-3 pt-3 overflow-x-auto scrollbar-hide">
                    <button className="btn-secondary flex items-center gap-2">
                        <span className="material-symbols-outlined text-lg">tune</span>
                        Filter
                    </button>
                    <button className="btn-secondary flex items-center gap-2">
                        <span className="material-symbols-outlined text-lg">sort</span>
                        Sort
                    </button>
                </div>
            </header>

            {/* ================= Products ================= */}
            <main className="flex-1 p-5">
                <div className="products-grid">

                    {filteredProducts.map((product) => (
                        <Link
                            key={product.id}
                            href={`/product/${product.id}`}
                            className="product-card flex flex-col gap-3 p-3 cursor-pointer"
                        >

                            {/* Image */}
                            <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-gray-100 dark:bg-gray-800">
                                <img
                                    src={product.images[0]}
                                    alt={product.name}
                                    className="h-full w-full object-cover"
                                />
                            </div>

                            {/* Info */}
                            <div className="flex flex-col gap-1 px-1">
                                <h3 className="line-clamp-2 font-medium">
                                    {product.name}
                                </h3>

                                <p className="price">
                                    <span>₹</span>
                                    {product.price}
                                </p>
                            </div>

                            {/* Actions */}
                            <div className="actions">
                                <button className="btn-secondary">
                                    View Details
                                </button>
                                <button className="btn-add-cart">
                                    Add to Cart
                                </button>
                            </div>

                        </Link>
                    ))}

                </div>

                <div className="h-24" />
            </main>
        </div>
    );
}
