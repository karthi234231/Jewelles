'use client'

import { Suspense, useState, useEffect } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import '@/styles/track-order.css'

type LookupMode = 'id' | 'phone'

interface OrderItem {
  name: string
  qty: number
  image?: string
}

interface TrackResult {
  id: string
  status: string
  payment_status: string
  created_at: string
  tracking_number: string | null
  courier_name: string | null
  estimated_delivery: string | null
  items: OrderItem[]
  amount_paise: number
  subtotal_paise?: number
  gift_wrap_paise?: number
  tax_paise?: number
  shipping_paise?: number
}

const TIMELINE_STEPS = ['pending', 'paid', 'processing', 'shipped', 'delivered']

const STATUS_CLASS: Record<string, string> = {
  pending: 'track-status-pending',
  paid: 'track-status-paid',
  processing: 'track-status-processing',
  shipped: 'track-status-shipped',
  delivered: 'track-status-delivered',
  cancelled: 'track-status-cancelled',
}

function formatCurrency(paise: number) {
  return `₹${(paise / 100).toLocaleString('en-IN')}`
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function OrderCard({ order }: { order: TrackResult }) {
  const timelineIdx = TIMELINE_STEPS.indexOf(order.status)
  const items = Array.isArray(order.items) ? order.items : []

  return (
    <div className="track-result">
      {/* Header */}
      <div className="track-result-header">
        <div>
          <p className="track-order-id">Order #{order.id.slice(0, 8).toUpperCase()}</p>
          <p className="track-order-date">Placed on {formatDate(order.created_at)}</p>
        </div>
        <span className={`track-status-badge ${STATUS_CLASS[order.status] ?? ''}`}>
          {order.status}
        </span>
      </div>

      {/* Timeline — only for non-cancelled orders */}
      {order.status !== 'cancelled' && (
        <div className="track-timeline">
          {TIMELINE_STEPS.map((step, i) => {
            const done = i <= timelineIdx
            const active = i === timelineIdx
            return (
              <div key={step} style={{ display: 'flex', alignItems: 'flex-start', flex: 1 }}>
                <div
                  className={`track-timeline-step${done ? ' done' : ''}${active ? ' active' : ''}`}
                >
                  <div className="track-timeline-dot" />
                  <span className="track-timeline-label">
                    {step.charAt(0).toUpperCase() + step.slice(1)}
                  </span>
                </div>
                {i < TIMELINE_STEPS.length - 1 && (
                  <div
                    className={`track-timeline-connector${done && i < timelineIdx ? ' done' : ''}`}
                    style={{ flex: 1, height: 2, marginTop: 9 }}
                  />
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Tracking info */}
      {(order.tracking_number || order.courier_name || order.estimated_delivery) && (
        <div className="track-shipping-info">
          {order.courier_name && (
            <span>
              Courier: <strong>{order.courier_name}</strong>
            </span>
          )}
          {order.tracking_number && (
            <span>
              Tracking: <strong>{order.tracking_number}</strong>
            </span>
          )}
          {order.estimated_delivery && (
            <span>
              Est. delivery: <strong>{formatDate(order.estimated_delivery)}</strong>
            </span>
          )}
        </div>
      )}

      {/* Items */}
      {items.length > 0 && (
        <div className="track-items">
          <p className="track-items-title">Items</p>
          {items.map((item, i) => (
            <div key={i} className="track-item">
              {item.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.image} alt={item.name} className="track-item-img" />
              )}
              <span className="track-item-name">{item.name}</span>
              <span className="track-item-qty">×{item.qty}</span>
            </div>
          ))}
        </div>
      )}

      {/* Total */}
      <div className="track-amount-footer">
        <span>Order Total</span>
        <span>{formatCurrency(order.amount_paise)}</span>
      </div>
    </div>
  )
}

function TrackOrderPage() {
  const searchParams = useSearchParams()
  const [mode, setMode] = useState<LookupMode>('id')
  const [value, setValue] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<TrackResult | null>(null)
  const [multiResults, setMultiResults] = useState<TrackResult[] | null>(null)

  // Auto-track if order ID is in URL (coming from checkout success screen)
  useEffect(() => {
    const id = searchParams.get('id')
    if (!id) return
    setValue(id)
    setMode('id')
    setLoading(true)
    fetch(`/api/orders/track?id=${encodeURIComponent(id)}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) setError(data.error)
        else setResult(data)
      })
      .catch(() => setError('Could not load order details.'))
      .finally(() => setLoading(false))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!value.trim()) return

    setLoading(true)
    setError('')
    setResult(null)
    setMultiResults(null)

    try {
      const param = mode === 'id' ? `id=${encodeURIComponent(value.trim())}` : `phone=${encodeURIComponent(value.trim())}`
      const res = await fetch(`/api/orders/track?${param}`)
      const data = await res.json()

      if (!res.ok) {
        setError(data?.error ?? 'Order not found. Please check your details.')
      } else if (mode === 'phone') {
        if (!data.orders || data.orders.length === 0) {
          setError('No orders found for this phone number.')
        } else {
          setMultiResults(data.orders)
        }
      } else {
        setResult(data)
      }
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="track-page">
      <div className="track-inner">
        <Link
          href="/"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            fontSize: 13,
            fontWeight: 600,
            color: '#832729',
            textDecoration: 'none',
            marginBottom: 20,
          }}
        >
          ← Back to Home
        </Link>

        <h1 className="track-title">Track Your Order</h1>
        <p className="track-sub">Enter your Order ID or phone number to check your order status.</p>

        {/* Search form */}
        <div className="track-form-card">
          <div className="track-tabs">
            <button
              type="button"
              className={`track-tab${mode === 'id' ? ' active' : ''}`}
              onClick={() => { setMode('id'); setValue(''); setResult(null); setMultiResults(null); setError('') }}
            >
              Order ID
            </button>
            <button
              type="button"
              className={`track-tab${mode === 'phone' ? ' active' : ''}`}
              onClick={() => { setMode('phone'); setValue(''); setResult(null); setMultiResults(null); setError('') }}
            >
              Phone Number
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            {mode === 'id' ? (
              <>
                <label className="track-label" htmlFor="track-input">
                  Order ID
                </label>
                <input
                  id="track-input"
                  className="track-input"
                  type="text"
                  placeholder="e.g. a1b2c3d4-e5f6-..."
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  required
                  autoComplete="off"
                />
              </>
            ) : (
              <>
                <label className="track-label" htmlFor="track-input">
                  Phone Number
                </label>
                <input
                  id="track-input"
                  className="track-input"
                  type="tel"
                  placeholder="e.g. 9876543210"
                  pattern="[6-9][0-9]{9}"
                  maxLength={10}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  required
                  autoComplete="tel"
                />
              </>
            )}

            {error && <div className="track-error">{error}</div>}

            <button type="submit" className="track-btn" disabled={loading}>
              {loading ? 'Searching…' : 'Track Order'}
            </button>
          </form>
        </div>

        {/* Single result */}
        {result && <OrderCard order={result} />}

        {/* Multiple results (phone lookup) */}
        {multiResults && (
          <div className="track-orders-list">
            {multiResults.map((o) => (
              <OrderCard key={o.id} order={o} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// Suspense wrapper — required because useSearchParams needs it
export default function TrackOrderPageWrapper() {
  return (
    <Suspense fallback={null}>
      <TrackOrderPage />
    </Suspense>
  )
}
