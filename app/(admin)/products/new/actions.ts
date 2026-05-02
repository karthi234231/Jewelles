'use server'

import fs from 'fs'
import path from 'path'
import { requireAdmin } from '@/lib/admin-auth'

interface Product {
  id: string
  name: string
  subtitle: string
  category: string
  price: number
  oldPrice?: number
  images: string[]
  description: string
}

export async function addProduct(prevState: string | null, formData: FormData): Promise<string> {
  try {
    await requireAdmin()

    const name = (formData.get('name') as string | null)?.trim() ?? ''
    const subtitle = (formData.get('subtitle') as string | null)?.trim() ?? ''
    const category = (formData.get('category') as string | null)?.trim() ?? 'other'
    const priceRaw = (formData.get('price') as string | null)?.trim() ?? ''
    const oldPriceRaw = (formData.get('oldPrice') as string | null)?.trim() ?? ''
    const imageUrlsRaw = (formData.get('imageUrls') as string | null) ?? ''
    const description = (formData.get('description') as string | null)?.trim() ?? ''

    if (!name) {
      return 'Product name is required.'
    }

    const price = parseFloat(priceRaw)
    if (!priceRaw || isNaN(price) || price <= 0) {
      return 'Price must be a positive number.'
    }

    const oldPrice = oldPriceRaw ? parseFloat(oldPriceRaw) : undefined
    if (oldPriceRaw && (isNaN(oldPrice!) || oldPrice! <= 0)) {
      return 'Original price must be a positive number if provided.'
    }

    const images = imageUrlsRaw
      .split('\n')
      .map((url) => url.trim())
      .filter((url) => url.length > 0)

    const id = `${category}-${Date.now()}`

    const newProduct: Product = {
      id,
      name,
      subtitle,
      category,
      price,
      ...(oldPrice !== undefined && { oldPrice }),
      images,
      description,
    }

    const filePath = path.join(process.cwd(), 'app/utils/products.json')
    const raw = fs.readFileSync(filePath, 'utf-8')
    const products: Product[] = JSON.parse(raw)

    products.push(newProduct)

    fs.writeFileSync(filePath, JSON.stringify(products, null, 2), 'utf-8')

    return 'success'
  } catch (err) {
    console.error('[addProduct]', err)
    return err instanceof Error ? err.message : 'An unexpected error occurred. Please try again.'
  }
}
