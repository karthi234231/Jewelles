import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { getServiceClient } from '@/lib/supabase'
import { sendOrderConfirmation } from '@/lib/email'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  // Read raw body for HMAC verification
  const body = await request.text()

  // Verify Razorpay webhook signature
  const signature = request.headers.get('x-razorpay-signature')

  if (!signature) {
    return NextResponse.json({ error: 'Missing signature' }, { status: 400 })
  }

  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET!)
    .update(body)
    .digest('hex')

  let valid: boolean
  try {
    valid = crypto.timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(expected, 'hex'))
  } catch {
    // timingSafeEqual throws if buffers have different lengths (i.e. malformed signature)
    valid = false
  }

  if (!valid) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  // Parse the verified event payload
  let event: {
    event: string
    payload: {
      payment?: {
        entity: {
          id: string
          order_id: string
        }
      }
      order?: {
        entity: {
          id: string
        }
      }
    }
  }

  try {
    event = JSON.parse(body)
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 })
  }

  const supabase = getServiceClient()

  try {
    switch (event.event) {
      case 'payment.captured': {
        const payment = event.payload.payment?.entity
        if (!payment) break

        const { error } = await supabase
          .from('orders')
          .update({
            payment_status: 'paid',
            status: 'paid',
            razorpay_payment_id: payment.id,
          })
          .eq('razorpay_order_id', payment.order_id)

        if (error) {
          return NextResponse.json({ error: error.message }, { status: 500 })
        }

        // Send order confirmation email (non-blocking — failure won't break the webhook)
        await sendOrderConfirmation(payment.order_id)
        break
      }

      case 'payment.failed': {
        const payment = event.payload.payment?.entity
        if (!payment) break

        const { error } = await supabase
          .from('orders')
          .update({
            payment_status: 'failed',
            status: 'pending',
          })
          .eq('razorpay_order_id', payment.order_id)

        if (error) {
          return NextResponse.json({ error: error.message }, { status: 500 })
        }
        break
      }

      case 'order.paid': {
        // Secondary confirmation — update only if not already marked paid
        const payment = event.payload.payment?.entity
        if (!payment) break

        const { error } = await supabase
          .from('orders')
          .update({
            payment_status: 'paid',
            status: 'paid',
            razorpay_payment_id: payment.id,
          })
          .eq('razorpay_order_id', payment.order_id)
          .neq('payment_status', 'paid')

        if (error) {
          return NextResponse.json({ error: error.message }, { status: 500 })
        }
        break
      }

      default:
        // Unknown event — return 200 so Razorpay does not retry
        break
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal server error'
    return NextResponse.json({ error: message }, { status: 500 })
  }

  return NextResponse.json({ received: true })
}
