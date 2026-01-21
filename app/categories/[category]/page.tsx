import products from "@/app/utils/products.json";
import ProductCard from "@/components/product/ProductCard";
import "@/styles/IndividualCategories.css";
export default async function CategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;

  const filteredProducts = products.filter(
    (p) =>
      p.category &&
      category &&
      p.category.toLowerCase() === category.toLowerCase()
  );

  return (
    

    <div className="category-page mt-20 flex flex-col min-h-screen max-w-[1200px] mx-auto bg-background-light dark:bg-background-dark text-gray-900 dark:text-white font-display">
     
      <h1 className="category-title">{category}</h1>

      <main className="flex-1 p-5 bg-gray-100">
        <div className="grid gap-5 grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-4">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
        <div style={{ height: "96px" }} />
      </main>
    </div>
  );
}
