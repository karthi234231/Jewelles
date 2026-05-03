import { NextRequest, NextResponse } from 'next/server'
import { getServiceClient } from '@/lib/supabase'
import productsJson from '@/app/utils/products.json'

// One-time migration: seeds products.json → Supabase products table
// GET /api/admin/seed-products
// Protected: only works when ADMIN_SEED_SECRET matches query param ?secret=

export async function GET(request: NextRequest) {
  const secret = request.nextUrl.searchParams.get('secret')
  if (!secret || secret !== process.env.ADMIN_EMAIL) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = getServiceClient()

  // De-duplicate by ID (keep first occurrence)
  const seen = new Set<string>()
  const unique = (productsJson as Array<{
    id: string; name: string; subtitle?: string; category: string;
    price: number; oldPrice?: number; images: string[]; description?: string
  }>).filter((p) => {
    if (seen.has(p.id)) return false
    seen.add(p.id)
    return true
  })

  const rows = unique.map((p) => ({
    id: p.id,
    name: p.name,
    subtitle: p.subtitle ?? '',
    description: p.description ?? '',
    category: p.category,
    price: p.price,
    old_price: p.oldPrice ?? null,
    images: p.images ?? [],
    in_stock: true,
    is_featured: false,
  }))

  const { error } = await supabase
    .from('products')
    .upsert(rows, { onConflict: 'id' })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ success: true, count: rows.length })
}
