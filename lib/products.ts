import { unstable_cache } from 'next/cache'
import { getServiceClient } from './supabase'
import productsJson from '@/app/utils/products.json'

export interface Product {
  id: string
  name: string
  subtitle: string
  description: string
  category: string
  price: number
  oldPrice?: number
  images: string[]
  in_stock?: boolean
  is_featured?: boolean
}

function rowToProduct(row: Record<string, unknown>): Product {
  return {
    id: row.id as string,
    name: row.name as string,
    subtitle: (row.subtitle as string) ?? '',
    description: (row.description as string) ?? '',
    category: row.category as string,
    price: Number(row.price),
    oldPrice: row.old_price != null ? Number(row.old_price) : undefined,
    images: (row.images as string[]) ?? [],
    in_stock: row.in_stock as boolean,
    is_featured: row.is_featured as boolean,
  }
}

/** All products — Supabase with JSON fallback. Cached 60s. */
export const getAllProducts = unstable_cache(
  async (): Promise<Product[]> => {
    try {
      const supabase = getServiceClient()
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .order('created_at', { ascending: false })
      if (error || !data?.length) return productsJson as Product[]
      return data.map(rowToProduct)
    } catch {
      return productsJson as Product[]
    }
  },
  ['all-products'],
  { revalidate: 60, tags: ['products'] }
)

/** Single product by ID — Supabase with JSON fallback. */
export async function getProductById(id: string): Promise<Product | null> {
  try {
    const supabase = getServiceClient()
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('id', id)
      .single()
    if (error || !data) {
      return (productsJson as Product[]).find((p) => p.id === id) ?? null
    }
    return rowToProduct(data)
  } catch {
    return (productsJson as Product[]).find((p) => p.id === id) ?? null
  }
}
