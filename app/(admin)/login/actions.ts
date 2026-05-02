'use server'

import { createSupabaseServerClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'

export async function signIn(
  prevState: string | null,
  formData: FormData
): Promise<string | null> {
  const email = (formData.get('email') as string)?.trim().toLowerCase()
  const password = formData.get('password') as string

  if (!email || !password) return 'Email and password are required.'

  if (email !== process.env.ADMIN_EMAIL?.toLowerCase()) {
    return 'Access denied.'
  }

  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) return 'Invalid credentials. Please try again.'

  redirect('/admin/dashboard')
}

export async function signOut() {
  const supabase = await createSupabaseServerClient()
  await supabase.auth.signOut()
  redirect('/admin/login')
}
