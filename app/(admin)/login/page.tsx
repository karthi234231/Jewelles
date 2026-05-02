'use client'

import { useActionState } from 'react'
import { signIn } from './actions'
import '@/styles/admin/login.css'

export default function AdminLoginPage() {
  const [error, action, pending] = useActionState(signIn, null)

  return (
    <div className="admin-login-bg">
      <div className="admin-login-card">

        {/* Logo */}
        <div className="admin-login-logo">
          <span className="admin-login-logo-je">Je</span>
          <span className="admin-login-logo-welles">welles</span>
        </div>
        <p className="admin-login-subtitle">Admin Panel</p>

        {/* Error */}
        {error && (
          <div className="admin-login-error" role="alert">
            {error}
          </div>
        )}

        {/* Form */}
        <form action={action} className="admin-login-form">
          <div className="admin-field">
            <label htmlFor="email" className="admin-label">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              className="admin-input"
              placeholder="you@example.com"
            />
          </div>

          <div className="admin-field">
            <label htmlFor="password" className="admin-label">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              className="admin-input"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={pending}
            className="admin-login-btn"
          >
            {pending ? 'Signing in…' : 'Sign In'}
          </button>
        </form>

      </div>
    </div>
  )
}
