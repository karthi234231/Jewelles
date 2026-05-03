import { NextRequest, NextResponse } from 'next/server'
import { getServiceClient } from '@/lib/supabase'

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')?.trim()
  const phone = searchParams.get('phone')?.trim()

  if (!id && !phone) {
    return NextResponse.json({ error: 'Provide order id or phone' }, { status: 400 })
  }

  const supabase = getServiceClient()

  if (id) {
    const { data, error } = await supabase
      .from('orders')
      .select(
        'id, status, payment_status, created_at, tracking_number, courier_name, estimated_delivery, items, amount_paise, subtotal_paise, gift_wrap_paise, tax_paise, shipping_paise'
      )
      .eq('id', id)
      .single()

    if (error || !data) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 })
    }

    return NextResponse.json(data)
  }

  // Phone lookup — returns multiple orders (no customer details for privacy)
  const { data, error } = await supabase
    .from('orders')
    .select(
      'id, status, payment_status, created_at, tracking_number, courier_name, estimated_delivery, items, amount_paise'
    )
    .eq('customer_phone', phone)
    .order('created_at', { ascending: false })
    .limit(10)

  if (error) {
    return NextResponse.json({ error: 'Lookup failed' }, { status: 500 })
  }

  return NextResponse.json({ orders: data ?? [] })
}
