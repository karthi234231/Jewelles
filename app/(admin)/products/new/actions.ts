'use server'

import { requireAdmin } from '@/lib/admin-auth'
import { getServiceClient } from '@/lib/supabase'
import { revalidateTag } from 'next/cache'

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

    if (!name) return 'Product name is required.'

    const price = parseFloat(priceRaw)
    if (!priceRaw || isNaN(price) || price <= 0) return 'Price must be a positive number.'

    const oldPrice = oldPriceRaw ? parseFloat(oldPriceRaw) : null
    if (oldPriceRaw && (isNaN(oldPrice!) || oldPrice! <= 0)) {
      return 'Original price must be a positive number if provided.'
    }

    const images = imageUrlsRaw
      .split('\n')
      .map((url) => url.trim())
      .filter((url) => url.length > 0)

    const id = `${category}-${Date.now()}`

    const supabase = getServiceClient()
    const { error } = await supabase.from('products').insert({
      id,
      name,
      subtitle,
      category,
      price,
      old_price: oldPrice,
      images,
      description,
      in_stock: true,
      is_featured: false,
    })

    if (error) return error.message

    revalidateTag('products', {})
    return 'success'
  } catch (err) {
    console.error('[addProduct]', err)
    return err instanceof Error ? err.message : 'An unexpected error occurred.'
  }
}
