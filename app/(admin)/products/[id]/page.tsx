'use client'

import Link from 'next/link'
import { useParams, useSearchParams } from 'next/navigation'
import { useActionState, useEffect, useState, Suspense } from 'react'
import { updateProduct, deleteProduct } from './actions'
import '@/styles/admin/products.css'

const CATEGORIES = [
  { value: 'gold-chains', label: 'Gold Chains' },
  { value: 'silver-idols', label: 'Silver Idols' },
  { value: 'earrings', label: 'Earrings' },
  { value: 'jhumkas', label: 'Jhumkas' },
  { value: 'bangles', label: 'Bangles' },
  { value: 'rings', label: 'Rings' },
  { value: 'necklaces', label: 'Necklaces' },
  { value: 'bracelets', label: 'Bracelets' },
  { value: 'pendants', label: 'Pendants' },
  { value: 'festive', label: 'Festive' },
  { value: 'other', label: 'Other' },
]

interface Product {
  id: string
  name: string
  subtitle: string
  description: string
  category: string
  price: number
  old_price?: number
  images: string[]
  in_stock: boolean
  is_featured: boolean
}

function EditProductInner() {
  const params = useParams()
  const searchParams = useSearchParams()
  const id = params.id as string
  const urlError = searchParams.get('error')

  const [product, setProduct] = useState<Product | null>(null)
  const [loading, setLoading] = useState(true)

  const boundUpdate = updateProduct.bind(null, id)
  const [state, formAction, isPending] = useActionState(boundUpdate, null)

  useEffect(() => {
    fetch(`/api/admin/product?id=${id}`)
      .then((r) => r.json())
      .then((data) => { setProduct(data); setLoading(false) })
      .catch(() => setLoading(false))
  }, [id])

  if (loading) return <div style={{ padding: 32, color: '#888' }}>Loading...</div>
  if (!product) return <div style={{ padding: 32, color: '#dc2626' }}>Product not found.</div>

  const isSuccess = state === 'success'
  const isError = state !== null && state !== 'success'

  return (
    <div>
      <Link href="/products" className="admin-back-link">&#8592; Products</Link>
      <h1 className="admin-page-title" style={{ marginBottom: 24 }}>Edit Product</h1>

      {isSuccess && <div className="admin-success-msg">Product updated successfully!</div>}
      {isError && <div className="admin-error-msg">{state}</div>}
      {urlError && <div className="admin-error-msg">Delete failed: {urlError}</div>}

      <div className="admin-form-card">
        <form action={formAction}>
          <div className="admin-form-group">
            <label className="admin-label" htmlFor="name">
              Product Name <span style={{ color: '#dc2626' }}>*</span>
            </label>
            <input id="name" name="name" type="text" className="admin-input" required defaultValue={product.name} />
          </div>

          <div className="admin-form-group">
            <label className="admin-label" htmlFor="subtitle">
              Subtitle <span className="admin-label-hint">(optional)</span>
            </label>
            <input id="subtitle" name="subtitle" type="text" className="admin-input" defaultValue={product.subtitle} />
          </div>

          <div className="admin-form-group">
            <label className="admin-label" htmlFor="category">Category</label>
            <select id="category" name="category" className="admin-select" defaultValue={product.category}>
              {CATEGORIES.map((cat) => (
                <option key={cat.value} value={cat.value}>{cat.label}</option>
              ))}
            </select>
          </div>

          <div className="admin-form-group">
            <label className="admin-label" htmlFor="price">
              Price &#8377; <span style={{ color: '#dc2626' }}>*</span>
            </label>
            <input id="price" name="price" type="number" className="admin-input" required min={1} step="0.01" defaultValue={product.price} />
          </div>

          <div className="admin-form-group">
            <label className="admin-label" htmlFor="oldPrice">
              Original Price &#8377; <span className="admin-label-hint">(optional)</span>
            </label>
            <input id="oldPrice" name="oldPrice" type="number" className="admin-input" min={1} step="0.01" defaultValue={product.old_price ?? ''} />
          </div>

          <div className="admin-form-group">
            <label className="admin-label" htmlFor="imageUrls">
              Image URLs <span className="admin-label-hint">(one per line)</span>
            </label>
            <textarea id="imageUrls" name="imageUrls" className="admin-textarea" defaultValue={product.images.join('\n')} />
          </div>

          <div className="admin-form-group">
            <label className="admin-label" htmlFor="description">
              Description <span className="admin-label-hint">(optional)</span>
            </label>
            <textarea id="description" name="description" className="admin-textarea" defaultValue={product.description} />
          </div>

          <div className="admin-form-group" style={{ display: 'flex', gap: 24 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 500, cursor: 'pointer' }}>
              <input type="hidden" name="in_stock" value="false" />
              <input type="checkbox" name="in_stock" value="true" defaultChecked={product.in_stock} style={{ width: 16, height: 16 }} />
              In Stock
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 500, cursor: 'pointer' }}>
              <input type="hidden" name="is_featured" value="false" />
              <input type="checkbox" name="is_featured" value="true" defaultChecked={product.is_featured} style={{ width: 16, height: 16 }} />
              Featured
            </label>
          </div>

          <div className="admin-form-actions">
            <button type="submit" className="admin-btn-primary" disabled={isPending}>
              {isPending ? 'Saving...' : 'Save Changes'}
            </button>
            <Link href="/products" className="admin-btn-outline">Cancel</Link>
          </div>
        </form>
      </div>

      {/* Danger zone */}
      <div style={{ marginTop: 32, padding: '20px 24px', background: '#fff', border: '1px solid #fecaca', borderRadius: 12 }}>
        <p style={{ fontSize: 14, fontWeight: 600, color: '#dc2626', marginBottom: 8 }}>Danger Zone</p>
        <p style={{ fontSize: 13, color: '#888', marginBottom: 16 }}>Permanently delete this product. This cannot be undone.</p>
        <form action={deleteProduct.bind(null, id)}>
          <button type="submit" className="admin-btn-danger" onClick={(e) => { if (!confirm('Delete this product?')) e.preventDefault() }}>
            Delete Product
          </button>
        </form>
      </div>
    </div>
  )
}

export default function EditProductPage() {
  return (
    <Suspense fallback={<div style={{ padding: 32, color: '#888' }}>Loading...</div>}>
      <EditProductInner />
    </Suspense>
  )
}
