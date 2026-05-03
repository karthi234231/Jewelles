'use server'

import { requireAdmin } from '@/lib/admin-auth'
import { getServiceClient } from '@/lib/supabase'
import { redirect } from 'next/navigation'
import { sendOrderShipped } from '@/lib/email'

export async function updateOrder(id: string, formData: FormData) {
  await requireAdmin()

  const status = formData.get('status') as string
  const tracking_number = (formData.get('tracking_number') as string)?.trim() || null
  const courier_name = (formData.get('courier_name') as string)?.trim() || null
  const estimated_delivery = (formData.get('estimated_delivery') as string) || null
  const internal_notes = (formData.get('internal_notes') as string)?.trim() || null

  const supabase = getServiceClient()
  const { error } = await supabase
    .from('orders')
    .update({
      status,
      tracking_number,
      courier_name,
      estimated_delivery: estimated_delivery || null,
      internal_notes,
    })
    .eq('id', id)

  if (error) {
    redirect(`/orders/${id}?error=${encodeURIComponent(error.message)}`)
  }

  // Send shipped email when admin marks order as shipped (non-blocking)
  if (status === 'shipped') {
    await sendOrderShipped(id)
  }

  redirect(`/orders/${id}?updated=true`)
}
