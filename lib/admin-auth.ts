import { createSupabaseServerClient } from './supabase-server'
import { redirect } from 'next/navigation'

export async function requireAdmin() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/admin/login')

  if (user.email !== process.env.ADMIN_EMAIL) {
    await supabase.auth.signOut()
    redirect('/admin/login')
  }

  return user
}
