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

-- ── SEED DATA (matches SVG assets in public/tryon/) ─────────
INSERT INTO tryon_assets (name, type, image_url, price, metal, sort_order) VALUES
  ('Chandelier Earrings', 'earring',  '/tryon/earrings/chandelier-gold.svg', 4500.00,  'gold', 1),
  ('Diamond Drops',       'earring',  '/tryon/earrings/drops-diamond.svg',   8900.00,  'gold', 2),
  ('Diamond Studs',       'earring',  '/tryon/earrings/studs-diamond.svg',   2200.00,  'gold', 3),
  ('Gold Hoops',          'earring',  '/tryon/earrings/hoops-gold.svg',      3400.00,  'gold', 4),
  ('Solitaire Ring',      'ring',     '/tryon/rings/solitaire-gold.svg',     12000.00, 'gold', 1),
  ('Gold Band',           'ring',     '/tryon/rings/band-gold.svg',          6800.00,  'gold', 2),
  ('Diamond Ring',        'ring',     '/tryon/rings/diamond-ring.svg',       18500.00, 'gold', 3),
  ('Gold Pendant',        'necklace', '/tryon/necklaces/pendant-gold.svg',   9200.00,  'gold', 1),
  ('Gold Chain',          'necklace', '/tryon/necklaces/chain-gold.svg',     6800.00,  'gold', 2),
  ('Statement Pendant',   'necklace', '/tryon/necklaces/pendant-large.svg',  14500.00, 'gold', 3)
ON CONFLICT DO NOTHING;
