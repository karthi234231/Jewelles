'use client';
// components/tryon/TryOnSelector.tsx
// Jewelry picker — shows categories + items from Supabase or static fallback.

import { useEffect, useState } from 'react';
import Image from 'next/image';
import type { TryOnAsset, JewelryType } from '@/lib/tryon/types';
import styles from '@/styles/tryon/tryon.module.css';

const CATEGORY_LABELS: Record<JewelryType, string> = {
  earring: 'Earrings',
  ring: 'Rings',
  necklace: 'Necklaces',
  bangle: 'Bangles',
};

// Static fallback assets — used when Supabase is not configured
const STATIC_ASSETS: TryOnAsset[] = [
  { id: 's1', name: 'Chandelier Earrings', type: 'earring', imageUrl: '/tryon/earrings/chandelier-gold.svg', price: 4500, metal: 'gold' },
  { id: 's2', name: 'Diamond Drops', type: 'earring', imageUrl: '/tryon/earrings/drops-diamond.svg', price: 8900, metal: 'gold' },
  { id: 's3', name: 'Diamond Studs', type: 'earring', imageUrl: '/tryon/earrings/studs-diamond.svg', price: 2200, metal: 'gold' },
  { id: 's4', name: 'Gold Hoops', type: 'earring', imageUrl: '/tryon/earrings/hoops-gold.svg', price: 3400, metal: 'gold' },
  { id: 's5', name: 'Solitaire Ring', type: 'ring', imageUrl: '/tryon/rings/solitaire-gold.svg', price: 12000, metal: 'gold' },
  { id: 's6', name: 'Gold Band', type: 'ring', imageUrl: '/tryon/rings/band-gold.svg', price: 6800, metal: 'gold' },
  { id: 's7', name: 'Diamond Ring', type: 'ring', imageUrl: '/tryon/rings/diamond-ring.svg', price: 18500, metal: 'gold' },
  { id: 's8', name: 'Gold Pendant', type: 'necklace', imageUrl: '/tryon/necklaces/pendant-gold.svg', price: 9200, metal: 'gold' },
  { id: 's9', name: 'Gold Chain', type: 'necklace', imageUrl: '/tryon/necklaces/chain-gold.svg', price: 6800, metal: 'gold' },
  { id: 's10', name: 'Statement Pendant', type: 'necklace', imageUrl: '/tryon/necklaces/pendant-large.svg', price: 14500, metal: 'gold' },
  { id: 's11', name: 'Gold Bangle', type: 'bangle', imageUrl: '/tryon/bangles/bangle-gold.svg', price: 5500, metal: 'gold' },
  { id: 's12', name: 'Diamond Bangle', type: 'bangle', imageUrl: '/tryon/bangles/bangle-diamond.svg', price: 12000, metal: 'gold' },
  { id: 's13', name: 'Beaded Bangle', type: 'bangle', imageUrl: '/tryon/bangles/bangle-beaded.svg', price: 3800, metal: 'gold' },
];

const CATEGORIES: JewelryType[] = ['earring', 'ring', 'necklace', 'bangle'];

interface Props {
  activeItems: Map<JewelryType, TryOnAsset>;
  onSelect: (asset: TryOnAsset) => void;
}

export default function TryOnSelector({ activeItems, onSelect }: Props) {
  const [assets, setAssets] = useState<TryOnAsset[]>(STATIC_ASSETS);
  const [activeCategory, setActiveCategory] = useState<JewelryType>('earring');

  // Try loading from Supabase
  useEffect(() => {
    async function load() {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (!url || !key) return;
      try {
        const { createClient } = await import('@supabase/supabase-js');
        const sb = createClient(url, key);
        const { data } = await sb
          .from('tryon_assets')
          .select('*')
          .eq('is_active', true)
          .order('sort_order');
        if (data?.length) {
          setAssets(
            data.map(r => ({
              id: r.id,
              name: r.name,
              type: r.type as JewelryType,
              imageUrl: r.image_url,
              thumbnailUrl: r.thumbnail_url,
              price: r.price,
              productId: r.product_id,
              metal: r.metal,
            }))
          );
        }
      } catch {
        // Keep static fallback
      }
    }
    load();
  }, []);

  const filtered = assets.filter(a => a.type === activeCategory);

  return (
    <div className={styles.selector}>
      {/* Category tabs */}
      <div className={styles.selectorTabs}>
        {CATEGORIES.map(cat => (
          <button
            key={cat}
            className={`${styles.selectorTab} ${activeCategory === cat ? styles.selectorTabActive : ''}`}
            onClick={() => setActiveCategory(cat)}
          >
            {CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      {/* Item grid */}
      <div className={styles.selectorGrid}>
        {filtered.map(asset => {
          const isActive = activeItems.get(asset.type)?.id === asset.id;
          return (
            <button
              key={asset.id}
              className={`${styles.selectorItem} ${isActive ? styles.selectorItemActive : ''}`}
              onClick={() => onSelect(asset)}
              aria-label={`Try on ${asset.name}`}
            >
              <div className={styles.selectorThumb}>
                {isActive && (
                  <div className={styles.selectorCheckmark} aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#C5A059" strokeWidth="3">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                  </div>
                )}
                <Image
                  src={asset.thumbnailUrl ?? asset.imageUrl}
                  alt={asset.name}
                  width={80}
                  height={80}
                  style={{ objectFit: 'contain' }}
                  unoptimized
                />
              </div>
              <span className={styles.selectorName}>{asset.name}</span>
              {asset.price && (
                <span className={styles.selectorPrice}>
                  ₹{asset.price.toLocaleString('en-IN')}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
