import Link from 'next/link'
import { requireAdmin } from '@/lib/admin-auth'
import { getServiceClient } from '@/lib/supabase'
import { deleteProduct } from './[id]/actions'
import '@/styles/admin/products.css'

interface Product {
  id: string
  name: string
  subtitle?: string
  category: string
  price: number
  old_price?: number
  images?: string[]
  in_stock?: boolean
}

export default async function ProductsPage() {
  await requireAdmin()

  const supabase = getServiceClient()
  const { data } = await supabase
    .from('products')
    .select('id, name, subtitle, category, price, old_price, images, in_stock')
    .order('created_at', { ascending: false })

  const products: Product[] = data ?? []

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
        <>
          {/* ── Desktop table ── */}
          <div className="admin-table-wrap admin-desktop-table">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Image</th>
                  <th>Name</th>
                  <th>Category</th>
                  <th>Price (₹)</th>
                  <th>Old Price (₹)</th>
                  <th>Stock</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => {
                  const thumb = product.images?.[0] ?? null
                  const deleteAction = deleteProduct.bind(null, product.id)
                  return (
                    <tr key={product.id}>
                      <td>
                        {thumb ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={thumb} alt={product.name} className="admin-product-thumb" width={48} height={48} />
                        ) : (
                          <div className="admin-product-no-img" aria-label="No image">&#9673;</div>
                        )}
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{product.name}</div>
                        {product.subtitle && <div style={{ fontSize: 12, color: '#888', marginTop: 2 }}>{product.subtitle}</div>}
                      </td>
                      <td style={{ textTransform: 'capitalize' }}>{product.category.replace(/-/g, ' ')}</td>
                      <td>₹{product.price.toLocaleString('en-IN')}</td>
                      <td>{product.old_price ? `₹${product.old_price.toLocaleString('en-IN')}` : '—'}</td>
                      <td>
                        <span className={`admin-stock-badge ${product.in_stock ? 'in' : 'out'}`}>
                          {product.in_stock ? 'In Stock' : 'Out of Stock'}
                        </span>
                      </td>
                      <td>
                        <div className="admin-table-actions">
                          <Link href={`/products/${product.id}`} className="admin-btn-outline">Edit</Link>
                          <form action={deleteAction} style={{ display: 'inline' }}>
                            <button className="admin-btn-danger" type="submit">Delete</button>
                          </form>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* ── Mobile product cards ── */}
          <div className="admin-product-cards">
            {products.map((product) => {
              const thumb = product.images?.[0] ?? null
              const deleteAction = deleteProduct.bind(null, product.id)
              return (
                <div key={product.id} className="admin-pcard">
                  <div className="admin-pcard-top">
                    {thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={thumb} alt={product.name} className="admin-pcard-img" />
                    ) : (
                      <div className="admin-pcard-noimg">
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ccc" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/>
                          <polyline points="21 15 16 10 5 21"/>
                        </svg>
                      </div>
                    )}
                    <div className="admin-pcard-info">
                      <p className="admin-pcard-name">{product.name}</p>
                      {product.subtitle && <p className="admin-pcard-sub">{product.subtitle}</p>}
                      <p className="admin-pcard-cat">{product.category.replace(/-/g, ' ')}</p>
                      <div className="admin-pcard-prices">
                        <span className="admin-pcard-price">₹{product.price.toLocaleString('en-IN')}</span>
                        {product.old_price ? (
                          <span className="admin-pcard-old">₹{product.old_price.toLocaleString('en-IN')}</span>
                        ) : null}
                      </div>
                      <span className={`admin-stock-badge ${product.in_stock ? 'in' : 'out'}`}>
                        {product.in_stock ? 'In Stock' : 'Out of Stock'}
                      </span>
                    </div>
                  </div>
                  <div className="admin-pcard-actions">
                    <Link href={`/products/${product.id}`} className="admin-btn-outline admin-pcard-btn">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                      </svg>
                      Edit Product
                    </Link>
                    <form action={deleteAction}>
                      <button type="submit" className="admin-btn-danger admin-pcard-btn">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="3 6 5 6 21 6"/>
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
                        </svg>
                        Delete
                      </button>
                    </form>
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
