import fs from 'fs'
import path from 'path'
import Link from 'next/link'
import { requireAdmin } from '@/lib/admin-auth'
import '@/styles/admin/products.css'

interface Product {
  id: string
  name: string
  subtitle?: string
  category: string
  price: number
  oldPrice?: number
  images?: string[]
  description?: string
}

export default async function ProductsPage() {
  await requireAdmin()

  const filePath = path.join(process.cwd(), 'app/utils/products.json')
  const raw = fs.readFileSync(filePath, 'utf-8')
  const products: Product[] = JSON.parse(raw)

  return (
    <div>
      <div className="admin-page-header">
        <h1 className="admin-page-title">Products</h1>
        <Link href="/products/new" className="admin-btn-primary">
          <span>+</span>
          Add New Product
        </Link>
      </div>

      <p className="admin-summary">{products.length} product{products.length !== 1 ? 's' : ''} total</p>

      {products.length === 0 ? (
        <div className="admin-empty">
          No products yet. Click &ldquo;+ Add New Product&rdquo; to get started.
        </div>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Image</th>
                <th>Name</th>
                <th>Category</th>
                <th>Price (₹)</th>
                <th>Old Price (₹)</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => {
                const thumb = product.images && product.images.length > 0 ? product.images[0] : null
                return (
                  <tr key={product.id}>
                    <td data-label="Image">
                      {thumb ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={thumb}
                          alt={product.name}
                          className="admin-product-thumb"
                          width={48}
                          height={48}
                        />
                      ) : (
                        <div className="admin-product-no-img" aria-label="No image">
                          &#9673;
                        </div>
                      )}
                    </td>
                    <td data-label="Name">
                      <div style={{ fontWeight: 600 }}>{product.name}</div>
                      {product.subtitle && (
                        <div style={{ fontSize: 12, color: '#888', marginTop: 2 }}>{product.subtitle}</div>
                      )}
                    </td>
                    <td data-label="Category" style={{ textTransform: 'capitalize' }}>
                      {product.category.replace(/-/g, ' ')}
                    </td>
                    <td data-label="Price">₹{product.price.toLocaleString('en-IN')}</td>
                    <td data-label="Old Price">
                      {product.oldPrice ? `₹${product.oldPrice.toLocaleString('en-IN')}` : '—'}
                    </td>
                    <td data-label="Actions">
                      <div className="admin-table-actions">
                        <button className="admin-btn-outline" type="button">Edit</button>
                        <button className="admin-btn-danger" type="button">Delete</button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
