const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://jewelles.netlify.app'

interface OrderItem {
  name: string
  qty: number
  price: number
  image?: string
  giftWrap?: boolean
}

interface OrderEmailData {
  orderId: string          // Supabase UUID
  customerName: string
  customerEmail: string
  items: OrderItem[]
  subtotalPaise: number
  giftWrapPaise: number
  taxPaise: number
  shippingPaise: number
  totalPaise: number
  trackingNumber?: string | null
  courierName?: string | null
  estimatedDelivery?: string | null
  shippingAddress?: {
    line1: string
    city: string
    state: string
    pincode: string
  } | null
}

function fmt(paise: number) {
  return `₹${(paise / 100).toLocaleString('en-IN')}`
}

function shortId(id: string) {
  return id.slice(0, 8).toUpperCase()
}

// ─── Shared layout wrapper ──────────────────────────────────────────────────

function layout(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background:#f5f5f0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f0;padding:32px 16px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">

          <!-- HEADER -->
          <tr>
            <td style="background:#832729;border-radius:12px 12px 0 0;padding:28px 36px;text-align:center;">
              <h1 style="margin:0;font-size:26px;font-weight:800;color:#fff;letter-spacing:0.05em;">Jewelles</h1>
              <p style="margin:4px 0 0;font-size:13px;color:rgba(255,255,255,0.75);letter-spacing:0.08em;text-transform:uppercase;">Timeless Elegance</p>
            </td>
          </tr>

          <!-- BODY -->
          <tr>
            <td style="background:#fff;padding:36px;border-radius:0 0 12px 12px;box-shadow:0 2px 12px rgba(0,0,0,0.07);">
              ${bodyHtml}
            </td>
          </tr>

          <!-- FOOTER -->
          <tr>
            <td style="padding:24px 0 8px;text-align:center;">
              <p style="margin:0;font-size:12px;color:#aaa;">
                Questions? Chat with us on
                <a href="https://wa.me/919963489861" style="color:#832729;text-decoration:none;font-weight:600;">WhatsApp</a>
                or call
                <a href="tel:+919963489861" style="color:#832729;text-decoration:none;">+91 9963489861</a>
              </p>
              <p style="margin:8px 0 0;font-size:11px;color:#bbb;">
                © 2026 Jewelles, Visakhapatnam. All rights reserved.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

// ─── Button helper ──────────────────────────────────────────────────────────

function ctaButton(text: string, href: string): string {
  return `<div style="text-align:center;margin:28px 0;">
    <a href="${href}" style="display:inline-block;background:#832729;color:#fff;text-decoration:none;padding:14px 32px;border-radius:10px;font-size:15px;font-weight:700;letter-spacing:0.01em;">${text}</a>
  </div>`
}

// ─── Items table ────────────────────────────────────────────────────────────

function itemsTable(items: OrderItem[]): string {
  const rows = items.map((item) => `
    <tr>
      <td style="padding:12px 0;border-bottom:1px solid #f0f0f0;font-size:14px;color:#333;">
        <strong>${item.name}</strong>
        ${item.giftWrap ? '<span style="font-size:11px;color:#832729;margin-left:6px;">+ Gift Wrap</span>' : ''}
        <br/>
        <span style="color:#888;font-size:12px;">Qty: ${item.qty}</span>
      </td>
      <td style="padding:12px 0;border-bottom:1px solid #f0f0f0;text-align:right;font-size:14px;font-weight:600;color:#222;white-space:nowrap;">
        ${fmt(item.price * item.qty * 100)}
      </td>
    </tr>`).join('')

  return `<table width="100%" cellpadding="0" cellspacing="0">${rows}</table>`
}

// ─── Price summary ──────────────────────────────────────────────────────────

function priceSummary(data: OrderEmailData): string {
  const rows: string[] = [
    `<tr><td style="padding:5px 0;font-size:13px;color:#666;">Subtotal</td><td style="padding:5px 0;text-align:right;font-size:13px;color:#666;">${fmt(data.subtotalPaise)}</td></tr>`,
  ]
  if (data.giftWrapPaise > 0) {
    rows.push(`<tr><td style="padding:5px 0;font-size:13px;color:#666;">Gift Wrap</td><td style="padding:5px 0;text-align:right;font-size:13px;color:#666;">${fmt(data.giftWrapPaise)}</td></tr>`)
  }
  rows.push(
    `<tr><td style="padding:5px 0;font-size:13px;color:#666;">GST (5%)</td><td style="padding:5px 0;text-align:right;font-size:13px;color:#666;">${fmt(data.taxPaise)}</td></tr>`,
    `<tr><td style="padding:5px 0;font-size:13px;color:#666;">Shipping</td><td style="padding:5px 0;text-align:right;font-size:13px;color:#666;">${data.shippingPaise === 0 ? 'Free' : fmt(data.shippingPaise)}</td></tr>`,
    `<tr><td style="padding:12px 0 0;font-size:16px;font-weight:700;color:#111;border-top:2px solid #f0f0f0;">Total</td><td style="padding:12px 0 0;text-align:right;font-size:16px;font-weight:700;color:#832729;border-top:2px solid #f0f0f0;">${fmt(data.totalPaise)}</td></tr>`,
  )
  return `<table width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;">${rows.join('')}</table>`
}

// ─── ORDER CONFIRMATION EMAIL ────────────────────────────────────────────────

export function orderConfirmationHtml(data: OrderEmailData): string {
  const trackUrl = `${BASE_URL}/track-order?id=${data.orderId}`

  const addressBlock = data.shippingAddress
    ? `<div style="background:#faf8f5;border-radius:10px;padding:16px 20px;margin:20px 0;font-size:13px;color:#555;line-height:1.7;">
        <strong style="display:block;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#aaa;margin-bottom:8px;">Shipping To</strong>
        ${data.shippingAddress.line1}<br/>
        ${data.shippingAddress.city}, ${data.shippingAddress.state} — ${data.shippingAddress.pincode}
      </div>`
    : ''

  const body = `
    <h2 style="margin:0 0 6px;font-size:22px;font-weight:700;color:#1a1a1a;">Order Confirmed!</h2>
    <p style="margin:0 0 24px;font-size:15px;color:#555;line-height:1.6;">
      Hi ${data.customerName}, thank you for shopping with Jewelles. Your order has been placed successfully.
    </p>

    <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:14px 18px;margin-bottom:24px;font-size:13px;color:#15803d;">
      <strong>Order ID:</strong> #${shortId(data.orderId)}<br/>
      <span style="font-size:11px;color:#888;margin-top:2px;display:block;">Keep this for tracking — ${data.orderId}</span>
    </div>

    <p style="margin:0 0 12px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#aaa;">Items Ordered</p>
    ${itemsTable(data.items)}

    <div style="margin-top:16px;">
      ${priceSummary(data)}
    </div>

    ${addressBlock}

    ${ctaButton('Track Your Order', trackUrl)}

    <div style="background:#fff7ed;border-radius:10px;padding:14px 18px;font-size:13px;color:#92400e;line-height:1.6;margin-top:4px;">
      We'll keep you updated on WhatsApp. Expect delivery within 4–7 business days.
    </div>
  `

  return layout(`Order Confirmed — Jewelles #${shortId(data.orderId)}`, body)
}

export function orderConfirmationSubject(data: OrderEmailData): string {
  return `Your Jewelles order is confirmed! #${shortId(data.orderId)}`
}

// ─── ORDER SHIPPED EMAIL ─────────────────────────────────────────────────────

export function orderShippedHtml(data: OrderEmailData): string {
  const trackUrl = `${BASE_URL}/track-order?id=${data.orderId}`

  const shippingDetails = (data.trackingNumber || data.courierName || data.estimatedDelivery)
    ? `<div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;padding:16px 20px;margin:20px 0;font-size:13px;color:#1d4ed8;line-height:1.8;">
        ${data.courierName ? `<strong>Courier:</strong> ${data.courierName}<br/>` : ''}
        ${data.trackingNumber ? `<strong>Tracking Number:</strong> ${data.trackingNumber}<br/>` : ''}
        ${data.estimatedDelivery ? `<strong>Estimated Delivery:</strong> ${new Date(data.estimatedDelivery).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}
      </div>`
    : `<div style="background:#eff6ff;border-radius:10px;padding:14px 18px;margin:20px 0;font-size:13px;color:#1d4ed8;">
        Your order is on the way! Tracking details will be shared on WhatsApp.
      </div>`

  const body = `
    <div style="text-align:center;margin-bottom:24px;">
      <div style="display:inline-block;background:#eff6ff;border-radius:50%;width:60px;height:60px;line-height:60px;font-size:28px;">📦</div>
    </div>

    <h2 style="margin:0 0 6px;font-size:22px;font-weight:700;color:#1a1a1a;text-align:center;">Your order is on the way!</h2>
    <p style="margin:0 0 24px;font-size:15px;color:#555;line-height:1.6;text-align:center;">
      Hi ${data.customerName}, great news — your Jewelles order has been shipped.
    </p>

    <div style="background:#faf8f5;border-radius:10px;padding:12px 18px;margin-bottom:8px;font-size:13px;color:#888;">
      Order ID: <strong style="color:#333;">#${shortId(data.orderId)}</strong>
      &nbsp;&nbsp;·&nbsp;&nbsp;
      Total: <strong style="color:#832729;">${fmt(data.totalPaise)}</strong>
    </div>

    ${shippingDetails}

    ${ctaButton('Track Your Order', trackUrl)}

    <p style="margin:20px 0 0;font-size:13px;color:#888;line-height:1.6;text-align:center;">
      If you have any questions about your shipment, reply to this email or reach us on WhatsApp.
    </p>
  `

  return layout(`Your Jewelles order has been shipped! #${shortId(data.orderId)}`, body)
}

export function orderShippedSubject(data: OrderEmailData): string {
  return `Your order has been shipped — Jewelles #${shortId(data.orderId)}`
}

export type { OrderEmailData }
