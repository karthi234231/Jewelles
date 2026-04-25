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

// Static fallback assets — transparent PNG product shots from pngimg.com (CC0).
// Transparent background = no white rectangle on AR camera overlay.
// thumbnailUrl = Wikimedia photo for a nicer selector grid preview.
// imageUrl     = pngimg.com transparent PNG for the actual AR canvas.
// Spot-check each pngimg URL at https://pngimg.com/image/{ID} before swapping
// for a different piece — replace imageUrl with your own Supabase-hosted PNG
// once you've processed assets locally.
const STATIC_ASSETS: TryOnAsset[] = [
  {
    id: 's1', name: 'Chandelier Earrings', type: 'earring',
    imageUrl:      'https://pngimg.com/uploads/jewelry/jewelry_PNG6708.png',
    thumbnailUrl:  'https://upload.wikimedia.org/wikipedia/commons/thumb/4/40/Chandbali_Earrings.jpg/300px-Chandbali_Earrings.jpg',
    price: 4500, metal: 'gold',
  },
  {
    id: 's2', name: 'Diamond Drops', type: 'earring',
    imageUrl:      'https://pngimg.com/uploads/jewelry/jewelry_PNG6729.png',
    thumbnailUrl:  'https://upload.wikimedia.org/wikipedia/commons/thumb/2/24/BeadSetting.jpg/300px-BeadSetting.jpg',
    price: 8900, metal: 'gold', gemType: 'diamond',
  },
  {
    id: 's3', name: 'Diamond Studs', type: 'earring',
    imageUrl:      'https://pngimg.com/uploads/jewelry/jewelry_PNG6823.png',
    thumbnailUrl:  'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2f/White_gold_earrings.jpg/300px-White_gold_earrings.jpg',
    price: 2200, metal: 'gold', gemType: 'diamond',
  },
  {
    id: 's4', name: 'Gold Hoops', type: 'earring',
    imageUrl:      'https://pngimg.com/uploads/jewelry/jewelry_PNG6759.png',
    thumbnailUrl:  'https://upload.wikimedia.org/wikipedia/commons/thumb/d/de/Pair_of_gold_hoop_earrings_with_Erotes_riding_doves_MET_262372.jpg/300px-Pair_of_gold_hoop_earrings_with_Erotes_riding_doves_MET_262372.jpg',
    price: 3400, metal: 'gold',
  },
  {
    id: 's5', name: 'Solitaire Ring', type: 'ring',
    imageUrl:      'https://pngimg.com/uploads/jewelry/jewelry_PNG6793.png',
    thumbnailUrl:  'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c7/Anita-bespoke-custom_made-salt_and_pepper_diamond-engagement_ring-rose-gold-Sydney-jeweller-Lizunova_Fine_Jewels-Chifley-Square.jpg/300px-Anita-bespoke-custom_made-salt_and_pepper_diamond-engagement_ring-rose-gold-Sydney-jeweller-Lizunova_Fine_Jewels-Chifley-Square.jpg',
    price: 12000, metal: 'gold', gemType: 'diamond',
  },
  {
    id: 's6', name: 'Gold Band', type: 'ring',
    imageUrl:      'https://pngimg.com/uploads/jewelry/jewelry_PNG6712.png',
    thumbnailUrl:  'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3d/Polaris_-_gold_ring.jpg/300px-Polaris_-_gold_ring.jpg',
    price: 6800, metal: 'gold',
  },
  {
    id: 's7', name: 'Diamond Ring', type: 'ring',
    imageUrl:      'https://pngimg.com/uploads/jewelry/jewelry_PNG6770.png',
    thumbnailUrl:  'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a8/3_diamond_rings.JPG/300px-3_diamond_rings.JPG',
    price: 18500, metal: 'gold', gemType: 'diamond',
  },
  {
    id: 's8', name: 'Gold Pendant', type: 'necklace',
    imageUrl:      'https://pngimg.com/uploads/necklace/necklace_PNG69.png',
    thumbnailUrl:  'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4a/Indian_traditional_necklace.jpg/300px-Indian_traditional_necklace.jpg',
    price: 9200, metal: 'gold',
  },
  {
    id: 's9', name: 'Gold Chain', type: 'necklace',
    imageUrl:      'https://pngimg.com/uploads/necklace/necklace_PNG43.png',
    thumbnailUrl:  'https://upload.wikimedia.org/wikipedia/commons/thumb/c/ce/Locket_and_Chain_MET_269017.jpg/300px-Locket_and_Chain_MET_269017.jpg',
    price: 6800, metal: 'gold',
  },
  {
    id: 's10', name: 'Statement Necklace', type: 'necklace',
    imageUrl:      'https://pngimg.com/uploads/necklace/necklace_PNG79.png',
    thumbnailUrl:  'https://upload.wikimedia.org/wikipedia/commons/thumb/f/fc/Necklace_LACMA_M.85.286.6.jpg/300px-Necklace_LACMA_M.85.286.6.jpg',
    price: 14500, metal: 'gold',
  },
  {
    id: 's11', name: 'Gold Bangle', type: 'bangle',
    imageUrl:      'https://pngimg.com/uploads/jewelry/jewelry_PNG6775.png',
    thumbnailUrl:  'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d8/Roman_Solid_Gold_Medallion_Bracelet.jpg/300px-Roman_Solid_Gold_Medallion_Bracelet.jpg',
    price: 5500, metal: 'gold',
  },
  {
    id: 's12', name: 'Diamond Bangle', type: 'bangle',
    imageUrl:      'https://pngimg.com/uploads/jewelry/jewelry_PNG6820.png',
    thumbnailUrl:  'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/A_platinum_bangle_with_diamonds.jpg/300px-A_platinum_bangle_with_diamonds.jpg',
    price: 12000, metal: 'gold', gemType: 'diamond',
  },
  {
    id: 's13', name: 'Decorative Bangle', type: 'bangle',
    imageUrl:      'https://pngimg.com/uploads/jewelry/jewelry_PNG6839.png',
    thumbnailUrl:  'https://upload.wikimedia.org/wikipedia/commons/thumb/1/11/ACM-Bangles-Elephant_head_bangles-03558.jpg/300px-ACM-Bangles-Elephant_head_bangles-03558.jpg',
    price: 3800, metal: 'gold',
  },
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
              id:               r.id,
              name:             r.name,
              type:             r.type as JewelryType,
              imageUrl:         r.image_url,
              thumbnailUrl:     r.thumbnail_url,
              price:            r.price,
              productId:        r.product_id,
              metal:            r.metal,
              gemType:          r.gem_type  ?? undefined,
              physicalHeightMM: r.physical_height_mm ?? undefined,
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
