import { Resend } from 'resend'
import { getServiceClient } from './supabase'
import {
  orderConfirmationHtml,
  orderConfirmationSubject,
  orderShippedHtml,
  orderShippedSubject,
  type OrderEmailData,
} from './email-templates'

// Resend is instantiated lazily so missing API key doesn't crash the app at import time
function getResend() {
  const key = process.env.RESEND_API_KEY
  if (!key) throw new Error('RESEND_API_KEY is not set')
  return new Resend(key)
}

const FROM = process.env.RESEND_FROM_EMAIL ?? 'Jewelles <onboarding@resend.dev>'

// ─── Fetch order data from Supabase ─────────────────────────────────────────

async function fetchOrderData(supabaseOrderId: string): Promise<OrderEmailData | null> {
  const supabase = getServiceClient()
  const { data, error } = await supabase
    .from('orders')
    .select(
      'id, customer_name, customer_email, items, subtotal_paise, gift_wrap_paise, tax_paise, shipping_paise, amount_paise, tracking_number, courier_name, estimated_delivery, shipping_address'
    )
    .eq('id', supabaseOrderId)
    .single()

  if (error || !data) return null

  return {
    orderId: data.id,
    customerName: data.customer_name,
    customerEmail: data.customer_email,
    items: Array.isArray(data.items) ? data.items : [],
    subtotalPaise: data.subtotal_paise ?? 0,
    giftWrapPaise: data.gift_wrap_paise ?? 0,
    taxPaise: data.tax_paise ?? 0,
    shippingPaise: data.shipping_paise ?? 0,
    totalPaise: data.amount_paise ?? 0,
    trackingNumber: data.tracking_number,
    courierName: data.courier_name,
    estimatedDelivery: data.estimated_delivery,
    shippingAddress: data.shipping_address,
  }
}

async function fetchOrderByRazorpayId(razorpayOrderId: string): Promise<OrderEmailData | null> {
  const supabase = getServiceClient()
  const { data, error } = await supabase
    .from('orders')
    .select(
      'id, customer_name, customer_email, items, subtotal_paise, gift_wrap_paise, tax_paise, shipping_paise, amount_paise, tracking_number, courier_name, estimated_delivery, shipping_address'
    )
    .eq('razorpay_order_id', razorpayOrderId)
    .single()

  if (error || !data) return null

  return {
    orderId: data.id,
    customerName: data.customer_name,
    customerEmail: data.customer_email,
    items: Array.isArray(data.items) ? data.items : [],
    subtotalPaise: data.subtotal_paise ?? 0,
    giftWrapPaise: data.gift_wrap_paise ?? 0,
    taxPaise: data.tax_paise ?? 0,
    shippingPaise: data.shipping_paise ?? 0,
    totalPaise: data.amount_paise ?? 0,
    trackingNumber: data.tracking_number,
    courierName: data.courier_name,
    estimatedDelivery: data.estimated_delivery,
    shippingAddress: data.shipping_address,
  }
}

// ─── Public send functions ───────────────────────────────────────────────────

/**
 * Send order confirmation email.
 * Called from the Razorpay webhook after payment.captured.
 * @param razorpayOrderId  The Razorpay order ID from the webhook payload
 */
export async function sendOrderConfirmation(razorpayOrderId: string): Promise<void> {
  if (!process.env.RESEND_API_KEY) {
    console.warn('[email] RESEND_API_KEY not set — skipping order confirmation email')
    return
  }

  try {
    const order = await fetchOrderByRazorpayId(razorpayOrderId)
    if (!order) {
      console.error('[email] Order not found for razorpay_order_id:', razorpayOrderId)
      return
    }

    const resend = getResend()
    const { error } = await resend.emails.send({
      from: FROM,
      to: order.customerEmail,
      subject: orderConfirmationSubject(order),
      html: orderConfirmationHtml(order),
    })

    if (error) {
      console.error('[email] Failed to send order confirmation:', error)
    } else {
      console.log('[email] Order confirmation sent to', order.customerEmail)
    }
  } catch (err) {
    // Non-fatal — log and continue so webhook still returns 200
    console.error('[email] sendOrderConfirmation error:', err)
  }
}

/**
 * Send order shipped email.
 * Called from the admin order update action when status changes to "shipped".
 * @param supabaseOrderId  The Supabase UUID of the order
 */
export async function sendOrderShipped(supabaseOrderId: string): Promise<void> {
  if (!process.env.RESEND_API_KEY) {
    console.warn('[email] RESEND_API_KEY not set — skipping shipped email')
    return
  }

  try {
    const order = await fetchOrderData(supabaseOrderId)
    if (!order) {
      console.error('[email] Order not found:', supabaseOrderId)
      return
    }

    const resend = getResend()
    const { error } = await resend.emails.send({
      from: FROM,
      to: order.customerEmail,
      subject: orderShippedSubject(order),
      html: orderShippedHtml(order),
    })

    if (error) {
      console.error('[email] Failed to send shipped email:', error)
    } else {
      console.log('[email] Shipped email sent to', order.customerEmail)
    }
  } catch (err) {
    console.error('[email] sendOrderShipped error:', err)
  }
}
