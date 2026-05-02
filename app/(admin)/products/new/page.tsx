'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import { addProduct } from './actions'
import '@/styles/admin/products.css'

const CATEGORIES = [
  { value: 'gold-chains', label: 'Gold Chains' },
  { value: 'earrings', label: 'Earrings' },
  { value: 'bangles', label: 'Bangles' },
  { value: 'rings', label: 'Rings' },
  { value: 'necklaces', label: 'Necklaces' },
  { value: 'bracelets', label: 'Bracelets' },
  { value: 'pendants', label: 'Pendants' },
  { value: 'other', label: 'Other' },
]

export default function AddProductPage() {
  const [state, formAction, isPending] = useActionState(addProduct, null)

  const isSuccess = state === 'success'
  const isError = state !== null && state !== 'success'

  return (
    <div>
      <Link href="/products" className="admin-back-link">
        &#8592; Products
      </Link>

      <h1 className="admin-page-title" style={{ marginBottom: 24 }}>
        Add New Product
      </h1>

      {isSuccess && (
        <div className="admin-success-msg">
          Product added successfully!
        </div>
      )}

      {isError && (
        <div className="admin-error-msg">
          {state}
        </div>
      )}

      <div className="admin-form-card">
        <form action={formAction}>
          <div className="admin-form-group">
            <label className="admin-label" htmlFor="name">
              Product Name <span style={{ color: '#dc2626' }}>*</span>
            </label>
            <input
              id="name"
              name="name"
              type="text"
              className="admin-input"
              required
              placeholder="e.g. Gold Rope Chain"
            />
          </div>

          <div className="admin-form-group">
            <label className="admin-label" htmlFor="subtitle">
              Subtitle
              <span className="admin-label-hint">(optional)</span>
            </label>
            <input
              id="subtitle"
              name="subtitle"
              type="text"
              className="admin-input"
              placeholder="e.g. 22K Hallmarked Gold"
            />
          </div>

          <div className="admin-form-group">
            <label className="admin-label" htmlFor="category">
              Category
            </label>
            <select id="category" name="category" className="admin-select" defaultValue="gold-chains">
              {CATEGORIES.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="admin-form-group">
            <label className="admin-label" htmlFor="price">
              Price &#8377; <span style={{ color: '#dc2626' }}>*</span>
            </label>
            <input
              id="price"
              name="price"
              type="number"
              className="admin-input"
              required
              min={1}
              step="0.01"
              placeholder="e.g. 4999"
            />
          </div>

          <div className="admin-form-group">
            <label className="admin-label" htmlFor="oldPrice">
              Original Price &#8377;
              <span className="admin-label-hint">(optional — for showing discount)</span>
            </label>
            <input
              id="oldPrice"
              name="oldPrice"
              type="number"
              className="admin-input"
              min={1}
              step="0.01"
              placeholder="e.g. 6999"
            />
          </div>

          <div className="admin-form-group">
            <label className="admin-label" htmlFor="imageUrls">
              Image URLs
              <span className="admin-label-hint">(optional)</span>
            </label>
            <textarea
              id="imageUrls"
              name="imageUrls"
              className="admin-textarea"
              placeholder="One URL per line"
            />
            <p className="admin-field-hint">
              Paste one image URL per line. The first URL will be used as the thumbnail.
            </p>
          </div>

          <div className="admin-form-group">
            <label className="admin-label" htmlFor="description">
              Description
              <span className="admin-label-hint">(optional)</span>
            </label>
            <textarea
              id="description"
              name="description"
              className="admin-textarea"
              placeholder="Describe the product..."
            />
          </div>

          <div className="admin-form-actions">
            <button
              type="submit"
              className="admin-btn-primary"
              disabled={isPending}
            >
              {isPending ? 'Adding...' : 'Add Product'}
            </button>
            <Link href="/products" className="admin-btn-outline">
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </div>
  )
}
