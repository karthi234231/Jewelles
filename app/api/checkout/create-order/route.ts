import { NextRequest, NextResponse } from 'next/server'
import Razorpay from 'razorpay'
import { getServiceClient } from '@/lib/supabase'

interface CreateOrderBody {
  items: Array<{
    id: string
    name: string
    price: number
    qty: number
    image?: string
    giftWrap?: boolean
  }>
  customer: {
    name: string
    email: string
    phone: string
  }
  address: {
    line1: string
    city: string
    state: string
    pincode: string
  }
  totals: {
    subtotalPaise: number
    giftWrapPaise: number
    taxPaise: number
    shippingPaise: number
    totalPaise: number
  }
}

export async function POST(request: NextRequest) {
  let body: CreateOrderBody

  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  // Validate required fields
  if (!body.items || body.items.length === 0) {
    return NextResponse.json({ error: 'Order must contain at least one item' }, { status: 400 })
  }

  if (!body.customer?.name || !body.customer?.email || !body.customer?.phone) {
    return NextResponse.json(
      { error: 'Customer name, email, and phone are required' },
      { status: 400 }
    )
  }

  if (!body.totals?.totalPaise || body.totals.totalPaise <= 0) {
    return NextResponse.json({ error: 'Total amount must be greater than 0' }, { status: 400 })
  }

  // Create Razorpay order
  // Use a minimal interface — ReturnType<> resolves to void due to the callback overload
  interface RzpCreatedOrder { id: string; amount: number | string; currency: string }
  let rzpOrder: RzpCreatedOrder

  try {
    const razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID!,
      key_secret: process.env.RAZORPAY_KEY_SECRET!,
    })

    rzpOrder = (await razorpay.orders.create({
      amount: body.totals.totalPaise,
      currency: 'INR',
      receipt: `rcpt_${Date.now()}`,
    })) as unknown as RzpCreatedOrder
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create Razorpay order'
    return NextResponse.json({ error: message }, { status: 500 })
  }

  // Insert order into Supabase
  try {
    const supabase = getServiceClient()

    const { data, error } = await supabase
      .from('orders')
      .insert({
        customer_name: body.customer.name,
        customer_email: body.customer.email,
        customer_phone: body.customer.phone,
        shipping_address: body.address,
        items: body.items,
        amount_paise: body.totals.totalPaise,
        subtotal_paise: body.totals.subtotalPaise,
        gift_wrap_paise: body.totals.giftWrapPaise,
        tax_paise: body.totals.taxPaise,
        shipping_paise: body.totals.shippingPaise,
        razorpay_order_id: rzpOrder.id,
        status: 'pending',
        payment_status: 'unpaid',
      })
      .select('id')
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({
      razorpay_order_id: rzpOrder.id,
      amount: body.totals.totalPaise,
      key_id: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
      order_id: data.id,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to save order'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
