import { getAllProducts } from '@/lib/products'
import CollectionsClient from './CollectionsClient'

export const revalidate = 60

export default async function CollectionsPage() {
  const products = await getAllProducts()

  const allCategories = [
    ...new Set(
      products
        .map((p) => p.category)
        .filter((c): c is string => Boolean(c))
    ),
  ]

  return <CollectionsClient products={products} allCategories={allCategories} />
}
