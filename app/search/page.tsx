import { getAllProducts } from '@/lib/products'
import SearchContent from './SearchContent'

export const revalidate = 60

export default async function SearchPage() {
  const allProducts = await getAllProducts()
  return <SearchContent allProducts={allProducts} />
}
