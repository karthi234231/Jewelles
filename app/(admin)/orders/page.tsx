import { requireAdmin } from '@/lib/admin-auth'
import { getServiceClient } from '@/lib/supabase'
import Link from 'next/link'
import '@/styles/admin/orders.css'

interface Order {
  id: string
  customer_name: string
  customer_phone: string
  amount_paise: number
  status: string
  created_at: string
  items: unknown
}

const STATUS_TABS = ['all', 'pending', 'paid', 'shipped', 'delivered', 'cancelled'] as const

const STATUS_COLORS: Record<string, string> = {
  pending:   'status-pending',
  paid:      'status-paid',
  shipped:   'status-shipped',
  delivered: 'status-delivered',
  cancelled: 'status-cancelled',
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

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>
}) {
  await requireAdmin()

  const { status } = await searchParams

  const supabase = getServiceClient()
  const { data: allOrders } = await supabase
    .from('orders')
    .select('id, customer_name, customer_phone, amount_paise, status, created_at, items')
    .order('created_at', { ascending: false })

  const orders = (allOrders ?? []) as Order[]

  const activeStatus = status?.toLowerCase() ?? 'all'
  const filtered =
    activeStatus === 'all'
      ? orders
      : orders.filter((o) => o.status === activeStatus)

  return (
    <div>
      <div className="admin-page-header">
        <h1 className="admin-page-title">
          Orders
          <span className="admin-count-badge">{orders.length}</span>
        </h1>
      </div>

      {/* Status filter tabs */}
      <div className="admin-tabs">
        {STATUS_TABS.map((tab) => {
          const isActive = activeStatus === tab
          return (
            <a
              key={tab}
              href={tab === 'all' ? '/orders' : `/orders?status=${tab}`}
              className={`admin-tab${isActive ? ' active' : ''}`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </a>
          )
        })}
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="admin-empty">No orders found.</div>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Customer Name</th>
                <th>Phone</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((order) => (
                <tr key={order.id}>
                  <td data-label="Order ID" className="admin-order-id">
                    #{order.id.slice(0, 8).toUpperCase()}
                  </td>
                  <td data-label="Customer">{order.customer_name}</td>
                  <td data-label="Phone">{order.customer_phone}</td>
                  <td data-label="Amount">{formatCurrency(order.amount_paise)}</td>
                  <td data-label="Status">
                    <span className={`admin-status ${STATUS_COLORS[order.status] ?? ''}`}>
                      {order.status}
                    </span>
                  </td>
                  <td data-label="Date" className="admin-date">{formatDate(order.created_at)}</td>
                  <td data-label="Actions">
                    <Link href={`/orders/${order.id}`} className="admin-btn-view">View</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
