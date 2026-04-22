// lib/supabase.ts
// Supabase client stub — configure when @supabase/supabase-js is installed
// and NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY env vars are set.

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

/**
 * Returns null always in stub mode.
 * When @supabase/supabase-js is installed and env vars are configured,
 * replace this body with:
 *   import { createClient } from '@supabase/supabase-js';
 *   const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
 *   const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
 *   return createClient(url, key);
 */
export function getSupabaseClient(): null {
  return null;
}

/**
 * True when Supabase env vars are both present.
 * When the package is installed, replace getSupabaseClient() stub above
 * and flip this to:
 *   export const SUPABASE_CONFIGURED =
 *     !!(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
 */
export const SUPABASE_CONFIGURED = false as const;

export const REVIEWS_TABLE = 'reviews' as const;
