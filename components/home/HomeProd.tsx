'use client'

import { useState, useEffect } from 'react'
import type { Product } from '@/lib/products'
import productsJson from '@/app/utils/products.json'
import ProductCard from '@/components/product/ProductCard'
import '@/styles/components/HomeProd.css'

interface HomeProdProps {
  /** Pre-fetched products from a server component parent. If omitted, fetches from /api/products. */
  initialProducts?: Product[]
}

export default function HomeProd({ initialProducts }: HomeProdProps) {
  const [notification, setNotification] = useState<string | null>(null)
  // Seed with JSON so the section renders instantly (zero layout shift)
  const [products, setProducts] = useState<Product[]>(
    initialProducts ?? (productsJson as Product[]).slice(0, 8)
  )

  useEffect(() => {
    // If a parent already provided fresh products, skip the fetch
    if (initialProducts) return
    fetch('/api/products')
      .then((r) => r.json())
      .then((data: Product[]) => {
        const featured = data.filter((p) => p.is_featured)
        setProducts(featured.length >= 4 ? featured.slice(0, 8) : data.slice(0, 8))
      })
      .catch(() => {
        /* keep JSON seed on error */
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const showNotification = (message: string) => {
    setNotification(message)
    setTimeout(() => setNotification(null), 1500)
  }

  return (
    <section className="home-products-section">
      {notification && <div className="notification">{notification}</div>}
      <h2 className="featured-heading">Featured Products</h2>
      <p className="featured-subheading">Handpicked jewelry for every occasion</p>
      <div className="home-products-grid">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} onAddToCart={showNotification} />
        ))}
      </div>
    </section>
  )
}
