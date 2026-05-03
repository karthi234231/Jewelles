import { getAllProducts } from '@/lib/products'
import CategoryClient from './CategoryClient'

export const revalidate = 60

export async function generateStaticParams(): Promise<{ category: string }[]> {
  const products = await getAllProducts()
  const categories = [
    ...new Set(
      products
        .map((p) => p.category)
        .filter((c): c is string => Boolean(c))
    ),
  ]
  return categories.map((category) => ({ category }))
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ category: string }>
}) {
  const { category } = await params
  const allProducts = await getAllProducts()

  const products = allProducts.filter(
    (p) => p.category?.toLowerCase() === category.toLowerCase()
  )

  return <CategoryClient category={category} products={products} />
}
