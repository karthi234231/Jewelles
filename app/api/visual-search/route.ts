import { NextRequest, NextResponse } from "next/server";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Product {
  id: string;
  name: string;
  subtitle?: string;
  category?: string;
  price: number;
  oldPrice?: number;
  images: string[];
  description?: string;
}

interface VisualMatch {
  product: Product;
  confidence: number;
  matchReason: string;
}

// ---------------------------------------------------------------------------
// POST /api/visual-search
//
// AI-ready endpoint. Currently returns a curated / shuffled set of products
// as simulated matches. The response contract is identical to what a real
// ML model (Google Vision API, CLIP, etc.) would return — swap the
// simulation block for a real inference call without changing the client.
// ---------------------------------------------------------------------------

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const formData = await req.formData();
    const file = formData.get("image") as File | null;

    // --- Validate ---
    if (!file) {
      return NextResponse.json(
        { error: "No image provided" },
        { status: 400 }
      );
    }

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      return NextResponse.json(
        { error: "Invalid file type. Please upload a JPEG, PNG, or WebP image." },
        { status: 400 }
      );
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json(
        { error: "File too large. Maximum size is 5 MB." },
        { status: 400 }
      );
    }

    // --- Load products ---
    // NOTE: In production, send the image bytes to Google Vision API or a CLIP
    // model here. The response contract below is identical to what a real ML
    // model would return — swap this block without changing the client at all.
    const { default: products } = (await import(
      "@/app/utils/products.json"
    )) as { default: Product[] };

    const MATCH_REASONS = [
      "Similar style",
      "Same category",
      "Similar design",
      "Matching metal",
      "Close price range",
    ] as const;

    // Simulate visual matching: shuffle and pick 4–6 products with descending
    // mock confidence scores that mirror what a real model would emit.
    const shuffled = [...products].sort(() => Math.random() - 0.5).slice(0, 6);

    const matches: VisualMatch[] = shuffled.map((p, i) => ({
      product: p,
      // Confidence decreases: 0.95 → 0.87 → 0.79 → 0.71 → 0.63 → 0.55
      confidence: Math.round((0.95 - i * 0.08) * 100) / 100,
      matchReason: MATCH_REASONS[i % MATCH_REASONS.length],
    }));

    return NextResponse.json(
      { matches },
      {
        headers: {
          // Images must never be cached — each request is unique
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error: unknown) {
    console.error("[VisualSearch] Error:", error);
    return NextResponse.json(
      { error: "Search failed. Please try again." },
      { status: 500 }
    );
  }
}
