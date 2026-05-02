'use server'

import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/admin-auth'
import { getServiceClient } from '@/lib/supabase'

export async function approveReview(reviewId: string): Promise<void> {
  await requireAdmin()
  const supabase = getServiceClient()
  await supabase.from('reviews').update({ is_approved: true }).eq('id', reviewId)
  revalidatePath('/reviews')
}

export async function deleteReview(reviewId: string): Promise<void> {
  await requireAdmin()
  const supabase = getServiceClient()
  await supabase.from('reviews').delete().eq('id', reviewId)
  revalidatePath('/reviews')
}
