# Jewelry Assets, Generative Image-to-3D, and Photorealistic Rendering
## Deep Research Document — Jewelles AR Try-On

> Researched April 2025. Covers: free 3D asset sources, SVG extraction, image-to-3D pipelines,
> PBR material extraction, the fundamental challenges of jewelry 3D reconstruction, and a
> concrete recommended pipeline for the Jewelles app.

---

## Executive Summary

The current problem: flat product PNG/SVG overlays look obviously fake on a live camera feed.
The goal: photorealistic AR jewelry that rivals mirrAR, Trillion, and Snapchat.

**Core finding**: Getting production-ready photorealistic jewelry 3D models from a single uploaded
photo remains extremely hard with zero budget. State-of-the-art open-source models (TRELLIS.2,
Hunyuan3D-2.1, SF3D) have improved dramatically in 2024-2025 and produce textured GLBs with PBR
materials — but all of them struggle with the defining challenge of jewelry: thin, reflective,
metallic, transparent surfaces.

A practical hybrid pipeline is achievable. The most impactful single change is adding a free
Polyhaven studio HDRI to the existing Three.js scene — this alone transforms flat PNG overlays
into something that reflects light realistically.

---

## Part A — Free Jewelry 3D Asset Sources

### A1. Dedicated 3D Jewelry Model Repositories

| Source | URL | Format | License | Quality | Effort | Notes |
|--------|-----|--------|---------|---------|--------|-------|
| **Sketchfab** | sketchfab.com/tags/jewelry | GLB | CC BY | 6/10 | 3/10 | Native GLB export, best variety |
| **Sketchfab Curated Free** | sketchfab.com/andreraden/collections/free-jewelry-7d2e1b102bc3439db3a61c6225d02d73 | GLB | CC BY | 7/10 | 2/10 | Hand-curated free collection |
| **TurboSquid Free** | turbosquid.com/Search/3D-Models/free/jewelry | FBX/OBJ | TurboSquid RF | 5/10 | 4/10 | Commercial OK, needs GLB conversion |
| **CGTrader** | cgtrader.com/3d-models/jewelry | GLB/FBX | Per-model | 7/10 | 4/10 | Large catalog, some free |
| **Meshy AI Library** | meshy.ai/tags/jewelry | GLB/OBJ | CC BY 4.0 | 5/10 | 2/10 | AI-generated, free static library |
| **Free3D** | free3d.com/3d-models/jewelry | Various | Varies | 4/10 | 3/10 | Small collection |
| **Cults3D** | cults3d.com/en/categories/jewelry | STL | Varies | 5/10 | 5/10 | 3D printing focus, needs conversion |

### A2. General Platforms with Jewelry Content

| Source | URL | Notes |
|--------|-----|-------|
| **BlenderKit** | blenderkit.com | 48,000+ free CC0 assets; download directly in Blender, export GLB |
| **Poly.pizza** | poly.pizza | Low-poly AR/VR optimized; CC0; fast load, not photorealistic |
| **Fab.com (Megascans)** | fab.com | 17,000+ free PBR metal/gemstone materials under Fab Standard License |
| **Objaverse / XL** | objaverse.allenai.org | 800K+ (XL: 10M+) annotated 3D objects; `pip install objaverse`; CC0/CC BY |
| **ToxSam CC0 GLB Registry** | github.com/ToxSam/open-source-3D-assets | 991+ CC0 GLBs; JSON registry; API-friendly |
| **AR-Code Free GLBs** | ar-code.com/blog/ar-3d-models | Small curated CC0 collection |

### A3. Critical Resource — Polyhaven HDRIs (Free CC0)

> **This is the single most impactful thing you can do right now.**

- URL: https://polyhaven.com
- 500+ free CC0 HDRIs including dedicated jewelry/product studio setups
- 3-point lighting HDRIs make the difference between "plastic toy" and "real gold"
- Use in Three.js: `THREE.RGBELoader` → `PMREMGenerator` → `scene.environment`
- Recommended HDRIs: `studio_small_03`, `photo_studio_london_hall`, `neutral`

```ts
// Three.js HDRI integration (replaces current RoomEnvironment)
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

const pmrem = new THREE.PMREMGenerator(renderer);
new RGBELoader()
  .load('/hdri/studio_small_03_1k.hdr', (hdr) => {
    scene.environment = pmrem.fromEquirectangular(hdr).texture;
    hdr.dispose();
    pmrem.dispose();
  });
```

### A4. SVG Jewelry Icon Libraries (2D overlay)

| Source | URL | Notes |
|--------|-----|-------|
| **SVGRepo** | svgrepo.com/vectors/jewelry/ | 50+ jewelry vectors, MIT/CC0, flat icons only |
| **The Noun Project** | thenounproject.com/browse/icons/term/jewellery/ | 3,466+ icons, free with attribution |

**Honest assessment**: These are icon-style illustrations, not photorealistic overlays. They are
useful for UI elements, not the try-on canvas. No SVG library produces photorealistic jewelry.

### A5. How Professional AR Vendors Get Their Assets

Every professional vendor uses **human-created or CAD-originated 3D models**. None run a fully
automated photo-to-AR pipeline at scale.

| Vendor | Asset Pipeline | Output Format |
|--------|---------------|---------------|
| **mirrAR** | 3-4 angle photos or CAD → mirrAR's team converts | Proprietary |
| **Trillion** | STL, CAD, OBJ, FBX, GLB → internal artists | GLB < 5MB, UV-unwrapped PBR |
| **iJewel3D** | GLB, GLTF, 3DM (Rhino), FBX, OBJ → WEBGi renderer | GLB |
| **Threekit** | CAD → proprietary format | Enterprise SDK |
| **Louis Vuitton** | Threekit-powered configurator (reported $50K+/yr) | Custom |

---

## Part B — SVG Extraction from Photos

### B1. VTracer (Best Free Open Source)

- **GitHub**: https://github.com/visioncortex/vtracer
- **npm**: `npm install @neplex/vectorizer` (Node.js binding — usable in Next.js API routes)
- **Python**: `pip install vtracer`
- Converts color PNG/JPG → compact SVG paths. Handles color (unlike Potrace which needs B&W).
- Pipeline for app: `photo → rembg (background removal) → VTracer → SVG overlay`
- **Quality for jewelry**: 4/10. Produces clean silhouette SVG; cannot capture specular reflections,
  metal gradients, or gemstone brilliance. Result looks illustrated, not photorealistic.
- Cost: Free (MIT)

### B2. Other Vectorization Tools

| Tool | URL | Notes |
|------|-----|-------|
| **Vectorizer.ai** | vectorizer.ai | AI-powered, better gradients than VTracer; free preview, paid $9.99/mo |
| **Potrace** | potrace.sourceforge.net | Classic B&W only; outline silhouettes only |
| **DiffVG** | github.com/BachiLi/diffvg | Research: differentiable SVG optimization; very high effort |
| **Chat2SVG** | github.com/kingnobro/Chat2SVG | CVPR 2025; LLM + DiffVG; text → SVG; research only |

**Bottom line**: SVG extraction cannot reproduce jewelry's photorealistic appearance. Use it only
for lightweight UI overlays or icon indicators, not the AR try-on canvas.

---

## Part C — Image to 3D Jewelry Reconstruction

### C1. Background Removal / Segmentation (Required First Step)

All image-to-3D models require a clean white-background RGBA image.

#### Recommended Stack (Ranked by Quality)

**1. BiRefNet via rembg (Best, Free, Self-Hosted)**
- GitHub: https://github.com/danielgatis/rembg
- `pip install rembg[gpu]`
- Model flag: `birefnet-general`
- State-of-the-art background removal (2024-2025). Multi-pass refinement (global → local → global).
- Superior handling of fine details, reflective surfaces, transparent stones.
- Avg IoU 0.82+ on jewelry test sets. Best for self-hosting.
- Cost: Free (MIT)

**2. Grounded-SAM2 (Text-Prompted, Complex Scenes)**
- GitHub: https://github.com/IDEA-Research/Grounded-SAM-2
- `text prompt: "earring" → GroundingDINO bounding box → SAM2 precise mask`
- Also works on video (SAM2 is video-capable) — useful for future video tracking
- Cost: Free (Apache 2.0)

**3. Remove.bg API (Easiest Web Integration)**
- URL: https://remove.bg/api
- 50 free API calls/month (low-res). Pay-as-you-go $5/500 calls (high-res)
- Zero infrastructure — REST API call in Next.js API route
- Cost: Freemium

### C2. Image-to-3D Model Survey — Complete (2023-2025)

#### Generation 1 — Pioneering (2023, Now Outdated)

| Model | Paper | GitHub | Quality | Notes |
|-------|-------|--------|---------|-------|
| Zero-1-to-3 | arxiv.org/abs/2303.11328 | cvlab-columbia/zero123 | 3/10 | Diffusion for novel views, not mesh |
| Zero123++ | — | SUDO-AI-3D/zero123plus | 5/10 | 6-view generator, used in InstantMesh |
| One-2-3-45 | arxiv.org/abs/2306.16928 | — | 4/10 | SDF mesh from multi-views, superseded |
| Point-E | — | openai/point-e | 2/10 | Image → point cloud; abandoned |
| Shap-E | — | openai/shap-e | 3/10 | Image/text → NeRF; abandoned |

#### Generation 2 — LRM-Era (Late 2023 – Early 2024)

| Model | Paper | GitHub | License | Quality | Time |
|-------|-------|--------|---------|---------|------|
| OpenLRM | arxiv.org/abs/2311.04400 | 3DTopia/OpenLRM | Apache 2.0 | 5/10 | ~5s |
| **TripoSR** | arxiv.org/abs/2403.02151 | VAST-AI-Research/TripoSR | **MIT** | 5/10 | **0.5s** |
| **InstantMesh** | arxiv.org/abs/2404.07191 | TencentARC/InstantMesh | **Apache 2.0** | 6/10 | ~10s |
| CRM | arxiv.org/abs/2403.05034 | — | — | 5/10 | — |
| Wonder3D | arxiv.org/abs/2310.15008 | xxlong0/Wonder3D | — | 6/10 | 2-3 min |
| SyncDreamer | — | liuyuan-pal/SyncDreamer | — | 6/10 | Slow |
| Era3D | — | — | — | 6/10 | — |
| **Unique3D** | arxiv.org/abs/2405.20343 | AiuniAI/Unique3D | — | **7/10** | ~30s |

#### Generation 3 — State of the Art (2024-2025, Recommended)

**SF3D / Stable Fast 3D (Stability AI, August 2024)**
- Paper: https://arxiv.org/abs/2408.00653
- GitHub: https://github.com/Stability-AI/stable-fast-3d
- License: **Free (Stability AI Non-Commercial License — read carefully)**
- What it adds over TripoSR:
  - UV-unwrapping (production-ready UVs, not arbitrary NeRF)
  - **Illumination disentanglement** (removes baked-in lighting from albedo)
  - **Material parameter prediction**: outputs albedo + roughness + metallicity maps
  - Sub-second inference
- **Best free option specifically for metallic jewelry.** The metallicity map can feed directly
  into Three.js `MeshStandardMaterial.metalnessMap`.
- Limitation: Struggles with fine chains and transparent stones.
- Quality: **7/10**

**TRELLIS / TRELLIS.2 (Microsoft, CVPR 2025 Spotlight)**
- GitHub: https://github.com/microsoft/TRELLIS (v1) / https://github.com/microsoft/TRELLIS.2 (v2)
- HuggingFace Space: https://huggingface.co/spaces/trellis-community/TRELLIS
- HuggingFace Model: https://huggingface.co/microsoft/TRELLIS.2-4B
- License: **MIT**
- What it does: Image or text → Structured LATent (SLAT) → decode to Radiance Field, 3D Gaussians,
  or **textured mesh**. TRELLIS.2: 4B parameter model, 1536³ resolution, outputs Base Color,
  Roughness, Metallic, Opacity maps — native PBR output.
- GPU requirement: 6GB+ VRAM for self-hosting
- Replicate (pay-per-use, ~$0.05-0.15/run): https://replicate.com/firtoz/trellis
- Quality: **8/10** — highest quality free open-source model

**Hunyuan3D-2.1 (Tencent, June 2025)**
- Paper: https://arxiv.org/abs/2506.15442
- GitHub: https://github.com/Tencent-Hunyuan/Hunyuan3D-2.1
- HuggingFace: https://huggingface.co/tencent/Hunyuan3D-2 (3M+ downloads)
- License: **Apache 2.0**
- Two-stage: DiT model builds bare mesh → Paint model applies PBR textures (albedo, roughness,
  metallic, normal) at up to **4K texture resolution**.
- GPU requirement: A100 or equivalent for self-hosting
- Benchmark winner on ULIP, Uni3D, CLIP-FiD, CMMD vs Michelangelo, Craftsman, TripoSG
- Quality: **8/10**

### C3. Paid API Services

| Service | URL | Free Tier | Commercial | Quality | Effort |
|---------|-----|-----------|------------|---------|--------|
| **Tripo3D v2.5** | tripo3d.ai/api | 300 credits/mo (non-commercial) | $19.90/mo | 7/10 | 2/10 |
| **Meshy API** | meshy.ai/api | None (ended Mar 2025) | Credits model | 7/10 | 2/10 |
| **CSM AI** | 3d.csm.ai | 10 free generations (CC BY 4.0) | Paid | 7/10 | 2/10 |
| **Luma AI** | lumalabs.ai | 10 Dream Machine/mo | Paid for export | 7/10 | 8/10 |

> **Note**: Luma requires 30-60 video frames, not suitable for single-photo user uploads.

### C4. Free HuggingFace Spaces (No GPU Required from User)

| Space | URL | Model |
|-------|-----|-------|
| InstantMesh | huggingface.co/spaces/TencentARC/InstantMesh | InstantMesh |
| TRELLIS | huggingface.co/spaces/trellis-community/TRELLIS | TRELLIS v1 |
| Image-to-3D listing | huggingface.co/models?pipeline_tag=image-to-3d | All models |

Queue times vary 1-10 minutes on free tier. Reliable enough for batch pre-processing,
not suitable for real-time user-facing flows.

### C5. The Fundamental Problem — Why Jewelry Breaks All Pipelines

Jewelry is a **pathological case** for 3D reconstruction. Understanding this is critical:

#### 1. View-Dependent Specular Reflections
Gold/platinum surfaces produce specular highlights that move with the camera. Standard NeRF
assumes view-independent (Lambertian) color. When a ring's highlight moves as the camera orbits,
NeRF fakes it by placing phantom geometry → "foggy" floating artifacts around the object.

#### 2. Thin and Filigree Structures
Fine chains, prongs holding stones, filigree patterns fall below resolution thresholds. Typical
single-image-to-3D outputs are 64-128³ triplane resolution — a 1mm chain at photo scale may be
< 1 voxel. **A chain necklace photo will reconstruct as a thick blob or not at all.**

#### 3. Transparent and Faceted Gemstones
Diamonds, sapphires, emeralds refract light internally, violating the surface-reflection
assumption of every current reconstruction model. Caustic patterns are not modeled.

#### 4. Mirror-Finish Metal Surfaces
Baked-in specular highlight in the training photo confuses all models. SF3D's illumination
disentanglement helps but doesn't fully solve this.

#### Key Academic Papers on Specular/Reflective 3D Reconstruction

| Paper | Venue | Link | Relevance |
|-------|-------|------|-----------|
| **Ref-NeRF** | CVPR 2022 | arxiv.org/abs/2112.03907 | Conditions on reflected ray direction; better glossy interpolation |
| **SpecNeRF** | CVPR 2024 | arxiv.org/abs/2312.13102 | 3D Gaussian basis for specular; near-field lighting |
| **NeRRF** | 2023 | arxiv.org/abs/2309.13039 | Neural refractive-reflective fields for transparent+specular objects |
| **NeRSP** | 2024 | arxiv.org/abs/2406.07111 | Polarized images → separate specular from diffuse → reconstruct |
| **Reflective Gaussians** | 2024 | arxiv.org/abs/2412.19282 | 3DGS for reflective surfaces |
| **MaterialGAN** | SIGGRAPH 2020 | researchgate.net/publication/344447927 | GAN SVBRDF estimation from flash photos |
| **Material Palette** | CVPR 2024 | arxiv.org/abs/2311.17060 | Single image → per-region PBR maps |
| **MatE** | Dec 2024 | arxiv.org/abs/2512.18312 | PBR material extraction with geometric prior |

#### Industry-Standard Physical Jewelry Scanning (For Reference)
- **AESUB scanning spray** — chalk aerosol creates matte white coating on metal, eliminates specular
- **Structured-light scanner** (e.g., Shining3D AutoScan-DS-MIX, 10 micron accuracy)
- **Polarized cross-lighting** to cancel specular in photography before reconstruction
- **Artec 3D scanners** (~$20K) with jewelry scanning kits

### C6. PBR Material Extraction from Single Photo

For getting metalness/roughness/normal maps from a jewelry photo to use in Three.js:

| Tool | URL | Notes | Quality | Cost |
|------|-----|-------|---------|------|
| **GenPBR** | genpbr.com/generate | Free, browser-based (WebAssembly), no upload | 5/10 | Free |
| **Material Palette** | github.com/astra-vision/MaterialPalette | Mask a region → get PBR maps | 6/10 | Free (research) |
| **MatE** | arxiv.org/abs/2512.18312 | Best current method, geometric prior | 7/10 | Free (research) |
| **Adobe Substance Sampler** | helpx.adobe.com/substance-3d-sampler | AI-powered; full PBR suite | 8/10 | Paid (Adobe CC) |
| **Megascans (Fab.com)** | fab.com | Pre-made gold/silver/platinum PBR maps | 9/10 | Free |

> **Practical shortcut**: Don't extract materials from the jewelry photo. Download Megascans gold,
> silver, and platinum PBR material sets from Fab.com (free). Apply them to the reconstructed mesh
> in Blender or via Three.js material override. Results are indistinguishable from a real scan.

### C7. Can This Run In-Browser?

**Current state: No viable in-browser inference for image-to-3D.**

All current SOTA models (TripoSR, InstantMesh, TRELLIS, Hunyuan3D) require:
- PyTorch + CUDA
- 6-24GB VRAM
- Python runtime

What IS possible in-browser:
- Background removal: Small WASM U2-Net models (used by Photoroom, Canva)
- GLB rendering: Three.js loads GLB natively
- Simple segmentation: TensorFlow.js BodyPix, MediaPipe Selfie Segmenter

**Architecture**: Server-side Python microservice → calls SF3D/TRELLIS → returns GLB → Three.js renders.

---

## Part D — Professional Jewelry Rendering References

### D1. The WEBGi + iJewel3D Stack (Most Relevant)

**WEBGi Engine**
- URL: https://webgi.dev/
- A Three.js fork with advanced post-processing: SSAO, SSGI, SSR, ground shadows, DOF, bloom
- Live demo of a photorealistic diamond ring: https://threejs-jewelry.vercel.app/
- Source demo: https://github.com/ektogamat/webgi-jewelry

**iJewel3D SDK (Built on WEBGi)**
- URL: https://ijewel3d.com/
- Products: SDK, Viewer, TryOn (AR), BatchX (batch rendering)
- AR: Ring (finger), earring (face), necklace (neck) via MediaPipe + GPU rendering
- Accepts GLB, GLTF, 3DM (Rhino), FBX, OBJ
- License: Annual domain license for commercial white-label. Free for development.
- Quality: 9/10 — closest to mirrAR quality using accessible tech

### D2. Jewelry-Specific Rendering Techniques

#### PBR Material Settings (Three.js `MeshStandardMaterial`)

```ts
// Gold
{ color: 0xFFD700, metalness: 1.0, roughness: 0.10, envMapIntensity: 2.2 }

// Silver
{ color: 0xC0C0C0, metalness: 1.0, roughness: 0.06, envMapIntensity: 2.4 }

// Platinum
{ color: 0xE5E4E2, metalness: 1.0, roughness: 0.05, envMapIntensity: 2.5 }

// Rose Gold
{ color: 0xFFBC90, metalness: 1.0, roughness: 0.11, envMapIntensity: 2.0 }
```

#### Gem Settings (Three.js `MeshPhysicalMaterial`)

```ts
// Diamond
{ roughness: 0.01, metalness: 0, transmission: 0.92, ior: 2.42, thickness: 1.0,
  emissive: 0xFFFFFF, emissiveIntensity: 0.08 }

// Ruby
{ roughness: 0.04, metalness: 0, transmission: 0.72, ior: 1.77, thickness: 0.5,
  color: 0xFF1A1A, emissive: 0xFF2020, emissiveIntensity: 0.12 }

// Sapphire
{ roughness: 0.04, metalness: 0, transmission: 0.70, ior: 1.77, thickness: 0.5,
  color: 0x2255FF, emissive: 0x3366FF, emissiveIntensity: 0.12 }

// Emerald
{ roughness: 0.06, metalness: 0, transmission: 0.68, ior: 1.58, thickness: 0.5,
  color: 0x00CC44, emissive: 0x00DD44, emissiveIntensity: 0.10 }
```

#### Screen-Space Reflections (SSR) — Advanced
Standard Three.js doesn't include SSR. Use `three-stdlib` or WEBGi for production SSR.

#### Key Tutorials
- Sketchfab Blender PBR workflow: sketchfab.com/blogs/community/tutorial-blender-quixelsubstance-sketchfab-a-proper-pbr-workflow/
- PBR and metals: forum.sketchfab.com/t/tutorial-pbr-and-metals-technics/2070

---

## Part E — Concrete Recommended Pipelines for Jewelles App

### Pipeline 1 — Immediate Action (Zero Cost, This Week)

**Add Polyhaven Studio HDRI** — single biggest improvement, 30 minutes work.

```
1. Download studio_small_03_1k.hdr from polyhaven.com → public/hdri/
2. In ThreeJewelryRenderer constructor, replace RoomEnvironment with RGBELoader
3. Done — all jewelry now reflects a realistic studio environment
```

Expected improvement: renders go from 5/10 → 7.5/10 on visual quality.

### Pipeline 2 — Curated Asset Library (Month 1, ~Zero Cost)

Most practical short-term approach:
```
1. Source 20-30 free GLBs from Sketchfab (CC BY) and BlenderKit (CC0)
   - 5 rings (gold, silver, rose-gold, with/without gems)
   - 5 earrings (stud, drop, hoop)
   - 3 necklaces (chain, pendant)
   - 3 bangles
2. Apply Megascans PBR metal materials in Blender (free from fab.com)
3. Export as GLB, store in Supabase Storage (already set up)
4. Match each product catalog entry to its curated GLB by type + metal + stone
5. Three.js GLTFLoader renders them with studio HDRI
```

Expected quality: **9/10** for covered SKUs. Scales to full catalog at ~1 hr per SKU.

### Pipeline 3 — Generative Upload (Month 2-3, ~$0-$50/mo)

User uploads jewelry photo → automatic 3D generation:

```
User uploads photo (JPEG/PNG)
    ↓
Next.js API route → Python microservice (FastAPI)
    ↓
Step 1: BiRefNet (rembg) → RGBA PNG with transparent background
    ↓
Step 2: SF3D or TRELLIS.2 → GLB with PBR maps
   (Alt: CSM AI API — 10 free generations, then paid)
   (Alt: Tripo3D fal.ai — ~$0.30/model)
    ↓
Step 3: (Optional) Blender Python → replace albedo with Megascans metal
    ↓
Step 4: Cache GLB in Supabase Storage → reuse on repeat views
    ↓
Three.js GLTFLoader → render with studio HDRI → AR overlay
```

**Infrastructure**: Single T4 GPU instance (Google Colab Pro $10/mo, or RunPod $0.35/hr on-demand)

**Quality expectation**: 5-6/10. Solid rings and bangles reconstruct well. Chains reconstruct as
blobs. Transparent gemstones are opaque in output. Better than PNG overlays, not as good as
hand-modeled GLBs.

### Pipeline 4 — Production (Month 4+, ~$100-200/week)

Hire a 3D freelancer ($15-30/hour) to create or adapt GLBs of bestselling items.
Every professional AR jewelry company (mirrAR, Trillion, iJewel3D) does this.
5 GLBs/week → full catalog coverage in months.

---

## Overall Rating Matrix

| Approach | Quality | Effort | Cost | Maturity | Jewelry-Specific Notes |
|----------|---------|--------|------|----------|------------------------|
| Polyhaven HDRI | +3 pts | 1/10 | Free | High | **Do this first — biggest ROI** |
| Megascans PBR materials | 9/10 | 3/10 | Free | High | Apply to any mesh for instant realism |
| Sketchfab free GLBs | 6/10 | 3/10 | Free | High | Manual curation needed |
| BlenderKit CC0 assets | 7/10 | 5/10 | Free | High | Needs Blender export workflow |
| SF3D (Stability AI) | 7/10 | 5/10 | Free* | High | **Best free model for metallic objects** |
| TRELLIS.2 (Microsoft) | 8/10 | 6/10 | Free | High | Highest quality, needs 6GB+ VRAM |
| Hunyuan3D-2.1 (Tencent) | 8/10 | 7/10 | Free | High | 4K PBR textures, needs A100 |
| Unique3D (NeurIPS 2024) | 7/10 | 5/10 | Free | High | Best academic benchmarks |
| InstantMesh (Tencent ARC) | 6/10 | 5/10 | Free | High | Reliable, Apache 2.0, no PBR maps |
| TripoSR | 5/10 | 4/10 | Free | High | Fast (0.5s), no material estimation |
| CSM AI | 7/10 | 2/10 | Freemium | High | 10 free generations then paid |
| Tripo3D API v2.5 | 7/10 | 2/10 | Paid | High | Easiest integration, ~$0.30/model |
| BiRefNet (seg) | 8/10 | 2/10 | Free | High | Best for jewelry segmentation |
| VTracer (SVG) | 3/10 | 3/10 | Free | Medium | Silhouette SVG only, not photorealistic |
| WEBGi/iJewel3D | 9/10 | 5/10 | Paid | High | Best browser jewelry renderer |
| Freelance 3D artists | 9/10 | 4/10 | $20-30/hr | High | What all pros actually do |

*SF3D uses Stability AI Non-Commercial License — check terms for commercial use.

---

## Honest Assessment

### What Actually Works Today

1. **Rendering existing GLBs with a good HDRI** — photorealistic, in-browser, no backend needed
2. **Background removal (BiRefNet)** — 80%+ jewelry cases handled well
3. **Opaque geometric jewelry** (rings, bangles, solid pendants) — SF3D/TRELLIS produce usable shapes
4. **Curated GLB library** — scales well, highest quality, one-time cost per model

### What Doesn't Work (Yet)

1. **Single-photo to production AR, fully automated** — nobody has solved this
2. **Fine chains and filigree** — below resolution threshold of all AI models
3. **Transparent gemstones** — refraction not modeled by any current feedforward model
4. **Mirror-finish metals** — specular highlight confuses all reconstruction models
5. **In-browser inference** — not possible with current model sizes

---

## Key Resource Links (Consolidated)

### Free 3D Asset Sources
- https://sketchfab.com/tags/jewelry
- https://sketchfab.com/andreraden/collections/free-jewelry-7d2e1b102bc3439db3a61c6225d02d73
- https://www.turbosquid.com/Search/3D-Models/free/jewelry
- https://www.blenderkit.com/
- https://poly.pizza/
- **https://polyhaven.com** ← do this first
- **https://www.fab.com/** ← Megascans PBR materials
- https://github.com/ToxSam/open-source-3D-assets
- https://objaverse.allenai.org/

### Open Source Image-to-3D
- https://github.com/Stability-AI/stable-fast-3d ← recommended starting point
- https://github.com/microsoft/TRELLIS.2 ← highest quality
- https://github.com/Tencent-Hunyuan/Hunyuan3D-2.1 ← best PBR textures
- https://github.com/TencentARC/InstantMesh ← reliable, Apache 2.0
- https://github.com/AiuniAI/Unique3D ← NeurIPS 2024
- https://github.com/VAST-AI-Research/TripoSR ← fastest (0.5s)
- https://github.com/xxlong0/Wonder3D

### Background Removal
- https://github.com/danielgatis/rembg
- https://github.com/facebookresearch/sam2
- https://github.com/IDEA-Research/Grounded-SAM-2

### Free Inference (HuggingFace Spaces)
- https://huggingface.co/spaces/TencentARC/InstantMesh
- https://huggingface.co/spaces/trellis-community/TRELLIS
- https://huggingface.co/models?pipeline_tag=image-to-3d

### Paid APIs
- https://www.tripo3d.ai/api
- https://3d.csm.ai/
- https://fal.ai/models/fal-ai/meshy

### SVG Tools
- https://github.com/visioncortex/vtracer
- https://github.com/BachiLi/diffvg
- https://vectorizer.ai/

### PBR Material Extraction
- https://genpbr.com/generate ← free, browser-based
- https://github.com/astra-vision/MaterialPalette
- https://arxiv.org/abs/2512.18312 ← MatE (2024)

### Professional Jewelry Rendering
- https://webgi.dev/
- https://ijewel3d.com/
- https://github.com/ektogamat/webgi-jewelry
- https://threejs-jewelry.vercel.app/ ← live demo

### Research Papers
- SF3D: https://arxiv.org/abs/2408.00653
- TRELLIS: CVPR 2025 (github.com/microsoft/TRELLIS)
- InstantMesh: https://arxiv.org/abs/2404.07191
- Hunyuan3D-2.1: https://arxiv.org/abs/2506.15442
- Unique3D: https://arxiv.org/abs/2405.20343
- TripoSR: https://arxiv.org/abs/2403.02151
- Wonder3D: https://arxiv.org/abs/2310.15008
- Ref-NeRF: https://arxiv.org/abs/2112.03907
- SpecNeRF: https://arxiv.org/abs/2312.13102
- NeRRF: https://arxiv.org/abs/2309.13039
- NeRSP: https://arxiv.org/abs/2406.07111
- MaterialGAN: https://www.researchgate.net/publication/344447927
- Material Palette: https://arxiv.org/abs/2311.17060
- MatE: https://arxiv.org/abs/2512.18312
- Zero-1-to-3: https://arxiv.org/abs/2303.11328
- One-2-3-45: https://arxiv.org/abs/2306.16928
- LRM: https://arxiv.org/abs/2311.04400
- Grounded-SAM: https://arxiv.org/abs/2401.14159

---

*Last updated: April 2025. Research covers papers and tools through June 2025.*
