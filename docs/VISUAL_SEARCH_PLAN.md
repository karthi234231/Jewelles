# Visual Search — Master Implementation Plan

**Feature:** Search jewellery by uploading a photo (find visually similar products)  
**Status:** 🚧 In Development — UI shell exists, backend not built  
**Priority:** 🟢 Innovation · Revenue + Trust  
**Estimated effort:** 3–5 days (backend + AI integration + polish)

---

## What It Does (End Goal)

User uploads or takes a photo of any jewellery piece →  
AI analyzes the image (shape, material, style, color) →  
Returns ranked matches from JOJEWELLS product catalogue →  
User taps a match and buys it directly.

---

## Architecture Overview

```
Browser (VisualSearch.tsx)
        │ POST /api/visual-search  (multipart/form-data)
        ▼
Next.js API Route (app/api/visual-search/route.ts)
        │ 1. Validate file (type, size)
        │ 2. Convert to base64
        │ 3. Call Vision AI
        ▼
Vision AI Provider (Claude / GPT-4 Vision / Google Vision)
        │ Returns: detected category, material, style tags
        ▼
Matching Engine (product catalogue search)
        │ Score each product against AI tags
        ▼
Response: top 5 matches with confidence + match reason
```

---

## Phase 1 — Backend API Route

**File to create:** `app/api/visual-search/route.ts`

### Steps

1. **Accept the upload**
   ```ts
   export async function POST(req: Request) {
     const formData = await req.formData();
     const file = formData.get("image") as File;
     // validate: type (jpg/png/webp), size (< 5MB)
   }
   ```

2. **Convert to base64**
   ```ts
   const bytes = await file.arrayBuffer();
   const base64 = Buffer.from(bytes).toString("base64");
   const mediaType = file.type; // "image/jpeg" | "image/png" | "image/webp"
   ```

3. **Call Claude Vision API** (recommended — already have Anthropic SDK)
   ```ts
   import Anthropic from "@anthropic-ai/sdk";
   const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

   const response = await client.messages.create({
     model: "claude-opus-4-6",
     max_tokens: 256,
     messages: [{
       role: "user",
       content: [
         {
           type: "image",
           source: { type: "base64", media_type: mediaType, data: base64 }
         },
         {
           type: "text",
           text: `You are a jewellery expert AI. Analyze this image and return JSON only:
   {
     "category": "rings|earrings|necklaces|bracelets|anklets|bangles|pendants|chains|idols|other",
     "material": "gold|silver|platinum|mixed|unknown",
     "style": ["traditional", "modern", "antique", "minimal", ...],
     "colors": ["gold", "silver", "rose-gold", ...],
     "occasion": ["wedding", "casual", "festive", "daily", "gift"]
   }
   Return ONLY valid JSON, no explanation.`
         }
       ]
     }]
   });
   ```

4. **Parse AI response and match products**
   ```ts
   import products from "@/app/utils/products.json";

   function scoreProduct(product, aiTags) {
     let score = 0;
     if (product.category === aiTags.category) score += 50;
     if (product.name.toLowerCase().includes(aiTags.material)) score += 20;
     for (const style of aiTags.style) {
       if (product.description?.toLowerCase().includes(style)) score += 10;
     }
     return score;
   }

   const matches = products
     .map(p => ({ product: p, score: scoreProduct(p, aiTags) }))
     .filter(({ score }) => score > 20)
     .sort((a, b) => b.score - a.score)
     .slice(0, 5)
     .map(({ product, score }) => ({
       product,
       confidence: Math.min(score / 100, 0.95),
       matchReason: buildMatchReason(product, aiTags)
     }));
   ```

5. **Return response**
   ```ts
   return Response.json({ matches });
   ```

---

## Phase 2 — Environment Setup

Add to `.env.local` and Netlify environment variables:
```
ANTHROPIC_API_KEY=sk-ant-...
```

Install SDK if not present:
```bash
npm install @anthropic-ai/sdk
```

---

## Phase 3 — Re-enable the UI

In `components/search/VisualSearch.tsx`:
- Remove all `{false && ...}` guards added during development freeze
- Re-enable file inputs, drag-drop, loading states, results grid
- The UI is fully built — just needs the `{false &&}` gates removed

---

## Phase 4 — Matching Quality Improvements

Once basic version works, improve accuracy:

| Improvement | Effort | Impact |
|-------------|--------|--------|
| Pass product descriptions to AI for reranking | Low | High |
| Store product "visual embeddings" (CLIP/OpenAI) in Supabase | High | Very High |
| Use Google Vision API for jewelry-specific labels | Medium | High |
| Allow user to refine by category after search | Low | Medium |

---

## Phase 5 — Rate Limiting & Cost Control

- Add Redis or Upstash rate limit: max 5 visual searches per IP per hour
- Log each search to Supabase for analytics (query_time, num_results, confidence)
- Cache results by image hash (md5) — same photo = same result, no API call

---

## Fallback Strategy

If AI call fails or quota exceeded:
- Fall back to text search using the most recent text query
- Show "Visual search unavailable, showing text results" message

---

## Cost Estimate (Claude API)

- Each visual search: ~1,500 input tokens (image + prompt) + ~100 output tokens
- Cost per search: ~$0.002 (claude-opus-4-6) or ~$0.0003 (claude-haiku-4-5)
- At 100 searches/day: $0.20/day or $0.03/day (Haiku)
- **Recommendation:** Use Haiku for visual tag extraction (fast, cheap), Opus only for complex reranking

---

## Files Involved

| File | Action |
|------|--------|
| `app/api/visual-search/route.ts` | **Create** — API handler |
| `components/search/VisualSearch.tsx` | **Update** — remove `{false &&}` guards |
| `.env.local` | **Update** — add `ANTHROPIC_API_KEY` |
| `app/utils/products.json` | **Read-only** — product catalogue source |

---

## Definition of Done

- [ ] Upload photo → returns ≥1 match within 5 seconds
- [ ] Confidence score shown on result cards
- [ ] Error states handled (invalid file, API timeout, no matches)
- [ ] Rate limiting prevents abuse
- [ ] Works on mobile camera upload
- [ ] Tested with 10+ jewellery photos
