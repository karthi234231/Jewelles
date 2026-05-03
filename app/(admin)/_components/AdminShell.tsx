'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { usePathname } from 'next/navigation'
import AdminSidebar from './AdminSidebar'
import { signOut } from '../login/actions'

const IDLE_MS = 30 * 60 * 1000   // 30 minutes of inactivity → auto-logout
const WARN_MS = 2 * 60 * 1000    // show warning at 2 minutes remaining

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const isLogin = pathname === '/login'

  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [warnSecs, setWarnSecs] = useState<number | null>(null)

  const idleRef  = useRef<ReturnType<typeof setTimeout> | null>(null)
  const warnRef  = useRef<ReturnType<typeof setTimeout> | null>(null)
  const tickRef  = useRef<ReturnType<typeof setInterval> | null>(null)
  const formRef  = useRef<HTMLFormElement>(null)   // hidden form for programmatic sign-out

  const clearTimers = useCallback(() => {
    if (idleRef.current) clearTimeout(idleRef.current)
    if (warnRef.current) clearTimeout(warnRef.current)
    if (tickRef.current) clearInterval(tickRef.current)
  }, [])

  // Trigger sign-out by submitting the hidden server-action form
  const doLogout = useCallback(() => {
    clearTimers()
    formRef.current?.requestSubmit()
  }, [clearTimers])

  const resetIdle = useCallback(() => {
    clearTimers()
    setWarnSecs(null)

    // Start warning at (IDLE_MS - WARN_MS) = 28 min
    warnRef.current = setTimeout(() => {
      let secs = WARN_MS / 1000
      setWarnSecs(secs)
      tickRef.current = setInterval(() => {
        secs -= 1
        if (secs <= 0) {
          clearInterval(tickRef.current!)
          setWarnSecs(null)
        } else {
          setWarnSecs(secs)
        }
      }, 1000)
    }, IDLE_MS - WARN_MS)

    // Auto-logout at IDLE_MS = 30 min
    idleRef.current = setTimeout(doLogout, IDLE_MS)
  }, [clearTimers, doLogout])

  // Attach activity listeners
  useEffect(() => {
    if (isLogin) return
    const events = ['click', 'keydown', 'mousemove', 'touchstart'] as const
    const handle = () => resetIdle()
    events.forEach(e => window.addEventListener(e, handle, { passive: true }))
    resetIdle()
    return () => {
      events.forEach(e => window.removeEventListener(e, handle))
      clearTimers()
    }
  }, [isLogin, resetIdle, clearTimers])

  // Close drawer on navigation
  useEffect(() => { setSidebarOpen(false) }, [pathname])

  if (isLogin) return <>{children}</>

  return (
    <div className="admin-shell">

      {/* ── Hidden form used by programmatic doLogout (auto-timeout) ── */}
      <form ref={formRef} action={signOut} style={{ display: 'none' }}>
        <button type="submit" />
      </form>

      {/* ── Idle-timeout warning banner ── */}
      {warnSecs !== null && (
        <div className="admin-idle-banner">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
            <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
          <span className="admin-idle-msg">
            Session expires in <strong>{warnSecs}s</strong> due to inactivity.
          </span>
          <button className="admin-idle-stay" onClick={resetIdle}>Stay Logged In</button>
          <button className="admin-idle-out" onClick={doLogout}>Log Out Now</button>
        </div>
      )}

      {/* ── Mobile top header ── */}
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
        <form action={signOut}>
          <button type="submit" className="admin-mobile-signout" aria-label="Sign out">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            <span className="admin-signout-label">Sign Out</span>
          </button>
        </form>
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
