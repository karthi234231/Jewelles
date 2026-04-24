-- Run this in your Supabase SQL Editor (Dashboard → SQL Editor)

-- ── TRY-ON ASSETS TABLE ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS tryon_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('earring', 'ring', 'necklace', 'bangle', 'bracelet')),
  image_url TEXT NOT NULL,
  thumbnail_url TEXT,
  price NUMERIC(10,2),
  product_id TEXT,
  weight_grams NUMERIC(6,2),
  metal TEXT DEFAULT 'gold' CHECK (metal IN ('gold', 'silver', 'rose-gold', 'platinum')),
  is_active BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE tryon_assets ENABLE ROW LEVEL SECURITY;

-- Public can read active assets
CREATE POLICY "Public read active assets" ON tryon_assets
  FOR SELECT USING (is_active = true);

-- Service role can do everything (for admin uploads)
CREATE POLICY "Service role full access" ON tryon_assets
  USING (auth.role() = 'service_role');

-- ── STORAGE BUCKET ──────────────────────────────────────────
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'tryon-assets',
  'tryon-assets',
  true,
  5242880, -- 5MB max per file
  ARRAY['image/png', 'image/webp', 'image/jpeg']
)
ON CONFLICT (id) DO NOTHING;

-- Public read storage
CREATE POLICY "Public read tryon assets" ON storage.objects
  FOR SELECT USING (bucket_id = 'tryon-assets');

-- Service role upload
CREATE POLICY "Service role upload tryon assets" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'tryon-assets' AND auth.role() = 'service_role');

-- ── SEED DATA (sample assets using public image URLs) ────────
INSERT INTO tryon_assets (name, type, image_url, price, metal, sort_order) VALUES
  ('Gold Jhumka', 'earring', '/tryon/earrings/jhumka-gold.png', 4500.00, 'gold', 1),
  ('Diamond Drops', 'earring', '/tryon/earrings/drops-diamond.png', 8900.00, 'gold', 2),
  ('Gold Studs', 'earring', '/tryon/earrings/studs-gold.png', 2200.00, 'gold', 3),
  ('Gold Solitaire Ring', 'ring', '/tryon/rings/solitaire-gold.png', 12000.00, 'gold', 1),
  ('Diamond Band', 'ring', '/tryon/rings/band-diamond.png', 18500.00, 'gold', 2),
  ('Gold Chain Necklace', 'necklace', '/tryon/necklaces/chain-gold.png', 6800.00, 'gold', 1),
  ('Pendant Necklace', 'necklace', '/tryon/necklaces/pendant-gold.png', 9200.00, 'gold', 2)
ON CONFLICT DO NOTHING;
