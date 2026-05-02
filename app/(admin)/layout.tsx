import '@/styles/admin/layout.css'
import AdminSidebar from './_components/AdminSidebar'

export const metadata = { title: 'Admin — Jewelles' }

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="admin-shell">
      <AdminSidebar />
      <main className="admin-main">
        {children}
      </main>
    </div>
  )
}
