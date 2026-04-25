// lib/supabase.ts
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

export const SUPABASE_CONFIGURED = !!(url && anonKey);

// Browser/client-side client (uses anon key + RLS)
// Guard prevents createClient throwing during build when env vars aren't set
export const supabase = SUPABASE_CONFIGURED
  ? createClient(url, anonKey)
  : (null as unknown as ReturnType<typeof createClient>);

// Server-side client (bypasses RLS) — only use in API routes / server components
export function getServiceClient() {
  if (!serviceKey) throw new Error('SUPABASE_SERVICE_ROLE_KEY not set');
  return createClient(url, serviceKey);
}

export const REVIEWS_TABLE = 'reviews' as const;
export const TRYON_ASSETS_TABLE = 'tryon_assets' as const;
export const TRYON_BUCKET = 'tryon-assets' as const;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ReviewRow {
  id: string;           // UUID
  product_id: string;
  reviewer_name: string;
  rating: number;       // 1–5
  body: string;
  verified_purchase: boolean;
  helpful_count: number;
  created_at: string;   // ISO timestamp
  image_urls: string[]; // optional uploaded photos
}

export type ReviewInsert = Omit<ReviewRow, 'id' | 'created_at' | 'helpful_count'>;

export interface TryOnAssetRow {
  id: string;
  name: string;
  type: 'earring' | 'ring' | 'necklace' | 'bangle';
  image_url: string;
  thumbnail_url: string | null;
  price: number | null;
  product_id: string | null;
  weight_grams: number | null;
  metal: 'gold' | 'silver' | 'rose-gold' | null;
  /** Activates PBR gem sparkle + MeshPhysicalMaterial transmission in renderer. */
  gem_type: 'diamond' | 'ruby' | 'emerald' | 'sapphire' | 'pearl' | null;
  /** Real-world height in mm — enables iris-depth absolute scaling for earrings. */
  physical_height_mm: number | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
}
