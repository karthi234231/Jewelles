'use client'

import { approveReview, deleteReview } from '@/app/(admin)/reviews/actions'

interface ReviewActionsProps {
  reviewId: string
  isApproved: boolean
}

export default function ReviewActions({ reviewId, isApproved }: ReviewActionsProps) {
  return (
    <div className="admin-review-actions">
      {!isApproved && (
        <form action={approveReview.bind(null, reviewId)}>
          <button type="submit" className="admin-btn-approve">
            Approve
          </button>
        </form>
      )}
      <form action={deleteReview.bind(null, reviewId)}>
        <button type="submit" className="admin-btn-delete">
          Delete
        </button>
      </form>
    </div>
  )
}
