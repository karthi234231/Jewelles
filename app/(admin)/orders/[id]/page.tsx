import { requireAdmin } from '@/lib/admin-auth'
import { getServiceClient } from '@/lib/supabase'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { updateOrder } from './actions'
import '@/styles/admin/orders.css'
import '@/styles/admin/products.css'

interface OrderItem {
  id: string
  name: string
  price: number
  qty: number
  image?: string
  giftWrap?: boolean
}

interface ShippingAddress {
  line1: string
  city: string
  state: string
  pincode: string
}

interface Order {
  id: string
  customer_name: string
  customer_email: string
  customer_phone: string
  shipping_address: ShippingAddress
  items: OrderItem[]
  amount_paise: number
  subtotal_paise: number
  gift_wrap_paise: number
  tax_paise: number
  shipping_paise: number
  razorpay_order_id: string | null
  razorpay_payment_id: string | null
  status: string
  payment_status: string
  tracking_number: string | null
  courier_name: string | null
  estimated_delivery: string | null
  internal_notes: string | null
  created_at: string
}

const STATUS_OPTIONS = ['pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled']

const STATUS_COLORS: Record<string, string> = {
  pending: 'status-pending',
  paid: 'status-paid',
  processing: 'status-processing',
  shipped: 'status-shipped',
  delivered: 'status-delivered',
  cancelled: 'status-cancelled',
}

const TIMELINE_STEPS = ['pending', 'paid', 'processing', 'shipped', 'delivered']

function formatCurrency(paise: number) {
  return `₹${(paise / 100).toLocaleString('en-IN')}`
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default async function OrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ updated?: string; error?: string }>
}) {
  await requireAdmin()

  const { id } = await params
  const { updated, error: updateError } = await searchParams

  const supabase = getServiceClient()
  const { data } = await supabase.from('orders').select('*').eq('id', id).single()

  if (!data) notFound()

  const order = data as Order
  const items = Array.isArray(order.items) ? (order.items as OrderItem[]) : []
  const address = order.shipping_address as ShippingAddress
  const timelineIdx = TIMELINE_STEPS.indexOf(order.status)

  return (
    <div>
      <Link href="/orders" className="admin-back-link">
        ← Orders
      </Link>

      {/* Header */}
      <div className="order-detail-header">
        <div>
          <h1 className="admin-page-title" style={{ marginBottom: 4 }}>
            Order #{order.id.slice(0, 8).toUpperCase()}
          </h1>
          <p style={{ fontSize: 13, color: '#888' }}>{formatDate(order.created_at)}</p>
        </div>
        <span
          className={`admin-status ${STATUS_COLORS[order.status] ?? ''}`}
          style={{ fontSize: 14, padding: '6px 18px' }}
        >
          {order.status}
        </span>
      </div>

      {/* Feedback banners */}
      {updated && (
        <div className="admin-success-msg" style={{ marginBottom: 20 }}>
          Order updated successfully.
        </div>
      )}
      {updateError && (
        <div className="admin-error-msg" style={{ marginBottom: 20 }}>
          {decodeURIComponent(updateError)}
        </div>
      )}

      {/* Status timeline */}
      <div className="order-timeline">
        {TIMELINE_STEPS.map((step, i) => {
          const done = i <= timelineIdx
          const active = i === timelineIdx
          return (
            <div key={step} style={{ display: 'flex', alignItems: 'center', flex: 1 }}>
              <div
                className={`order-timeline-step${done ? ' done' : ''}${active ? ' active' : ''}`}
              >
                <div className="order-timeline-dot" />
                <span className="order-timeline-label">
                  {step.charAt(0).toUpperCase() + step.slice(1)}
                </span>
              </div>
              {i < TIMELINE_STEPS.length - 1 && (
                <div className={`order-timeline-connector${done && i < timelineIdx ? ' done' : ''}`} />
              )}
            </div>
          )
        })}
      </div>

      {/* Two-column layout */}
      <div className="order-detail-grid">
        {/* LEFT — info */}
        <div className="order-detail-left">
          {/* Customer */}
          <div className="order-detail-card">
            <p className="order-detail-card-title">Customer</p>
            <div className="order-detail-row">
              <span>Name</span>
              <strong>{order.customer_name}</strong>
            </div>
            <div className="order-detail-row">
              <span>Email</span>
              <strong>{order.customer_email}</strong>
            </div>
            <div className="order-detail-row">
              <span>Phone</span>
              <strong>{order.customer_phone}</strong>
            </div>
          </div>

          {/* Address */}
          <div className="order-detail-card">
            <p className="order-detail-card-title">Shipping Address</p>
            <p style={{ fontSize: 14, color: '#333', lineHeight: 1.7 }}>
              {address?.line1}
              <br />
              {address?.city}, {address?.state} — {address?.pincode}
            </p>
          </div>

          {/* Payment */}
          <div className="order-detail-card">
            <p className="order-detail-card-title">Payment</p>
            <div className="order-detail-row">
              <span>Payment status</span>
              <span
                className={`admin-status ${
                  order.payment_status === 'paid' ? 'status-paid' : 'status-pending'
                }`}
              >
                {order.payment_status}
              </span>
            </div>
            {order.razorpay_order_id && (
              <div className="order-detail-row">
                <span>Razorpay order</span>
                <code style={{ fontSize: 11, color: '#555' }}>{order.razorpay_order_id}</code>
              </div>
            )}
            {order.razorpay_payment_id && (
              <div className="order-detail-row">
                <span>Payment ID</span>
                <code style={{ fontSize: 11, color: '#555' }}>{order.razorpay_payment_id}</code>
              </div>
            )}
          </div>

          {/* Items */}
          <div className="order-detail-card">
            <p className="order-detail-card-title">Items</p>
            <ul className="order-items-list">
              {items.map((item, i) => (
                <li key={i} className="order-item-row">
                  {item.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.image} alt={item.name} className="order-item-img" />
                  )}
                  <div className="order-item-info">
                    <div style={{ fontWeight: 600, color: '#222' }}>{item.name}</div>
                    <div style={{ color: '#888', fontSize: 13 }}>
                      Qty: {item.qty}
                      {item.giftWrap ? ' · Gift Wrap' : ''}
                    </div>
                  </div>
                  <div style={{ fontWeight: 600, color: '#333' }}>
                    {formatCurrency(item.price * item.qty * 100)}
                  </div>
                </li>
              ))}
            </ul>
            <div className="order-items-totals">
              <div className="order-items-total-row">
                <span>Subtotal</span>
                <span>{formatCurrency(order.subtotal_paise)}</span>
              </div>
              {order.gift_wrap_paise > 0 && (
                <div className="order-items-total-row">
                  <span>Gift Wrap</span>
                  <span>{formatCurrency(order.gift_wrap_paise)}</span>
                </div>
              )}
              <div className="order-items-total-row">
                <span>GST (5%)</span>
                <span>{formatCurrency(order.tax_paise)}</span>
              </div>
              <div className="order-items-total-row">
                <span>Shipping</span>
                <span>
                  {order.shipping_paise === 0 ? 'Free' : formatCurrency(order.shipping_paise)}
                </span>
              </div>
              <div className="order-items-total-row order-grand-total">
                <span>Total</span>
                <span>{formatCurrency(order.amount_paise)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT — update form */}
        <div className="order-detail-right">
          <div className="order-detail-card">
            <p className="order-detail-card-title">Update Order</p>
            <form action={updateOrder.bind(null, id)}>
              <div className="admin-form-group">
                <label className="admin-label" htmlFor="status">
                  Order Status
                </label>
                <select
                  id="status"
                  name="status"
                  className="admin-select"
                  defaultValue={order.status}
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s.charAt(0).toUpperCase() + s.slice(1)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="admin-form-group">
                <label className="admin-label" htmlFor="tracking_number">
                  Tracking Number
                </label>
                <input
                  id="tracking_number"
                  name="tracking_number"
                  type="text"
                  className="admin-input"
                  placeholder="e.g. DTDC123456789"
                  defaultValue={order.tracking_number ?? ''}
                />
              </div>

              <div className="admin-form-group">
                <label className="admin-label" htmlFor="courier_name">
                  Courier Name
                </label>
                <input
                  id="courier_name"
                  name="courier_name"
                  type="text"
                  className="admin-input"
                  placeholder="e.g. DTDC, Delhivery, BlueDart"
                  defaultValue={order.courier_name ?? ''}
                />
              </div>

              <div className="admin-form-group">
                <label className="admin-label" htmlFor="estimated_delivery">
                  Estimated Delivery
                </label>
                <input
                  id="estimated_delivery"
                  name="estimated_delivery"
                  type="date"
                  className="admin-input"
                  defaultValue={order.estimated_delivery ?? ''}
                />
              </div>

              <div className="admin-form-group">
                <label className="admin-label" htmlFor="internal_notes">
                  Internal Notes
                </label>
                <textarea
                  id="internal_notes"
                  name="internal_notes"
                  className="admin-textarea"
                  rows={4}
                  placeholder="Notes visible only to admin..."
                  defaultValue={order.internal_notes ?? ''}
                />
              </div>

              <button type="submit" className="admin-btn-primary" style={{ width: '100%' }}>
                Save Changes
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}
