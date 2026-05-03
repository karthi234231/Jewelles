import { requireAdmin } from '@/lib/admin-auth'
import { getServiceClient } from '@/lib/supabase'
import ReviewActions from '@/app/(admin)/_components/ReviewActions'
import '@/styles/admin/reviews.css'

interface Review {
  id: string
  product_id: string
  reviewer_name: string
  rating: number
  body: string
  is_approved: boolean
  created_at: string
}

const FILTER_TABS = ['all', 'pending', 'approved'] as const

function renderStars(rating: number) {
  return Array.from({ length: 5 }, (_, i) => (i < rating ? '★' : '☆')).join('')
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function truncate(text: string, max = 150) {
  return text.length > max ? text.slice(0, max) + '...' : text
}

export default async function ReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>
}) {
  await requireAdmin()

  const { status } = await searchParams

  const supabase = getServiceClient()
  const { data: allReviews } = await supabase
    .from('reviews')
    .select('*')
    .order('created_at', { ascending: false })

  const reviews = (allReviews ?? []) as Review[]
  const pendingCount = reviews.filter((r) => !r.is_approved).length

  const activeStatus = status?.toLowerCase() ?? 'all'
  const filtered =
    activeStatus === 'all'
      ? reviews
      : activeStatus === 'approved'
      ? reviews.filter((r) => r.is_approved)
      : reviews.filter((r) => !r.is_approved)

  return (
    <div>
      <div className="admin-page-header">
        <h1 className="admin-page-title">
          Reviews
          {pendingCount > 0 && (
            <span
              className="admin-count-badge"
              style={{ background: '#fef2f2', color: '#dc2626' }}
            >
              {pendingCount} pending
            </span>
          )}
        </h1>
      </div>

      {/* Filter tabs */}
      <div className="admin-tabs">
        {FILTER_TABS.map((tab) => {
          const isActive = activeStatus === tab
          return (
            <a
              key={tab}
              href={tab === 'all' ? '/reviews' : `/reviews?status=${tab}`}
              className={`admin-tab${isActive ? ' active' : ''}`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </a>
          )
        })}
      </div>

      {/* Review cards */}
      {filtered.length === 0 ? (
        <div className="admin-empty">No reviews found.</div>
      ) : (
        <div className="admin-reviews-grid">
          {filtered.map((review) => (
            <div key={review.id} className="admin-review-card">
              <div className="admin-review-header">
                <div>
                  <p className="admin-reviewer-name">{review.reviewer_name}</p>
                  <p className="admin-review-stars">{renderStars(review.rating)}</p>
                </div>
                <span
                  className={`admin-status-badge ${
                    review.is_approved ? 'admin-status-approved' : 'admin-status-pending'
                  }`}
                >
                  {review.is_approved ? 'Approved' : 'Pending'}
                </span>
              </div>

              <p className="admin-review-product">{review.product_id}</p>
              <p className="admin-review-body">{truncate(review.body)}</p>
              <p className="admin-review-date">{formatDate(review.created_at)}</p>

              <div className="admin-review-footer">
                <ReviewActions reviewId={review.id} isApproved={review.is_approved} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
