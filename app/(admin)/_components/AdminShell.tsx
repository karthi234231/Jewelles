'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import AdminSidebar from './AdminSidebar'

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const isLogin = pathname === '/login'
  const [sidebarOpen, setSidebarOpen] = useState(false)

  useEffect(() => {
    setSidebarOpen(false)
  }, [pathname])

  if (isLogin) return <>{children}</>

  return (
    <div className="admin-shell">
      {/* Mobile top header */}
      <header className="admin-mobile-header">
        <button
          className="admin-hamburger"
          onClick={() => setSidebarOpen(true)}
          aria-label="Open menu"
        >
          <span className="admin-hamburger-line" />
          <span className="admin-hamburger-line" />
          <span className="admin-hamburger-line" />
        </button>
        <div className="admin-mobile-brand">
          <span className="admin-brand-je">Je</span>
          <span className="admin-brand-welles">welles</span>
        </div>
        <div style={{ width: 40 }} />
      </header>

      {/* Overlay (mobile only) */}
      {sidebarOpen && (
        <div className="admin-sidebar-overlay" onClick={() => setSidebarOpen(false)} />
      )}

      <AdminSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <main className="admin-main">{children}</main>
    </div>
  )
}
