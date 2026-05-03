import Link from 'next/link'
import { requireAdmin } from '@/lib/admin-auth'
import { getServiceClient } from '@/lib/supabase'
import '@/styles/admin/dashboard.css'

interface RecentOrder {
  id: string
  customer_name: string
  amount_paise: number
  status: string
  created_at: string
}

async function getStats() {
  const supabase = getServiceClient()

  const [
    { count: totalProducts },
    { count: totalOrders },
    { count: pendingOrders },
    { count: pendingReviews },
    { data: revenueData },
    { data: recentOrders },
  ] = await Promise.all([
    supabase.from('products').select('*', { count: 'exact', head: true }),
    supabase.from('orders').select('*', { count: 'exact', head: true }),
    supabase.from('orders').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('reviews').select('*', { count: 'exact', head: true }).eq('is_approved', false),
    supabase.from('orders').select('amount_paise').eq('status', 'paid'),
    supabase.from('orders').select('id, customer_name, amount_paise, status, created_at').order('created_at', { ascending: false }).limit(5),
  ])

  const totalRevenue = (revenueData ?? []).reduce((sum, o) => sum + (o.amount_paise ?? 0), 0) / 100

  return {
    totalProducts: totalProducts ?? 0,
    totalOrders: totalOrders ?? 0,
    pendingOrders: pendingOrders ?? 0,
    pendingReviews: pendingReviews ?? 0,
    totalRevenue,
    recentOrders: (recentOrders ?? []) as RecentOrder[],
  }
}

function formatCurrency(amount: number) {
  return `₹${amount.toLocaleString('en-IN')}`
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

const STATUS_COLORS: Record<string, string> = {
  pending:   'status-pending',
  paid:      'status-paid',
  shipped:   'status-shipped',
  delivered: 'status-delivered',
  cancelled: 'status-cancelled',
}

export default async function DashboardPage() {
  await requireAdmin()
  const stats = await getStats()

  return (
    <div className="dash">
      <h1 className="dash-title">Dashboard</h1>

      {/* Stat Cards */}
      <div className="dash-cards">
        <div className="dash-card">
          <div className="dash-card-icon dash-card-icon--maroon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" /><line x1="3" y1="6" x2="21" y2="6" /><path d="M16 10a4 4 0 0 1-8 0" />
            </svg>
          </div>
          <div>
            <p className="dash-card-label">Total Products</p>
            <p className="dash-card-value">{stats.totalProducts}</p>
          </div>
        </div>

        <div className="dash-card">
          <div className="dash-card-icon dash-card-icon--gold">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" />
            </svg>
          </div>
          <div>
            <p className="dash-card-label">Total Orders</p>
            <p className="dash-card-value">{stats.totalOrders}</p>
          </div>
        </div>

        <div className="dash-card">
          <div className="dash-card-icon dash-card-icon--green">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="1" x2="12" y2="23" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
            </svg>
          </div>
          <div>
            <p className="dash-card-label">Revenue (Paid)</p>
            <p className="dash-card-value">{formatCurrency(stats.totalRevenue)}</p>
          </div>
        </div>

        <div className="dash-card">
          <div className="dash-card-icon dash-card-icon--orange">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </div>
          <div>
            <p className="dash-card-label">Pending Orders</p>
            <p className="dash-card-value">
              {stats.pendingOrders}
              {stats.pendingReviews > 0 && (
                <span className="dash-review-badge">{stats.pendingReviews} reviews</span>
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="dash-actions">
        <Link href="/products/new" className="dash-action-btn dash-action-btn--primary">
          Add New Product
        </Link>
        <Link href="/orders" className="dash-action-btn dash-action-btn--outline">
          View All Orders
        </Link>
        <Link href="/reviews" className="dash-action-btn dash-action-btn--outline">
          Manage Reviews
          {stats.pendingReviews > 0 && (
            <span className="dash-action-badge">{stats.pendingReviews}</span>
          )}
        </Link>
      </div>

      {/* Recent Orders */}
      <div className="dash-section">
        <h2 className="dash-section-title">Recent Orders</h2>

        {stats.recentOrders.length === 0 ? (
          <div className="dash-empty">No orders yet. Share your store link to get started!</div>
        ) : (
          <div className="dash-table-wrap">
            <table className="dash-table">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Customer</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {stats.recentOrders.map((order) => (
                  <tr key={order.id}>
                    <td data-label="Order ID" className="dash-order-id">#{order.id.slice(0, 8).toUpperCase()}</td>
                    <td data-label="Customer">{order.customer_name}</td>
                    <td data-label="Amount">{formatCurrency(order.amount_paise / 100)}</td>
                    <td data-label="Status">
                      <span className={`dash-status ${STATUS_COLORS[order.status] ?? ''}`}>
                        {order.status}
                      </span>
                    </td>
                    <td data-label="Date" className="dash-date">{formatDate(order.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
