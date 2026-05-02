import '@/styles/admin/layout.css'
import AdminShell from './_components/AdminShell'

export const metadata = { title: 'Admin — Jewelles' }

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>
}
