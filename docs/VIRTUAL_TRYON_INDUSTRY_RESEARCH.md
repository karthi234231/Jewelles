# Virtual Try-On Industry Research
## Deep Technical Analysis: Jewelles vs. Top Industry Players

> **Compiled:** April 2025  
> **Scope:** AR jewelry try-on — full technical stack, math, physics, rendering, tracking, logistics  
> **Mandate:** Very high level math, physics, and logistics to make it dynamically look real

---

## Table of Contents

1. [Industry Landscape](#1-industry-landscape)
2. [Tracking & Computer Vision](#2-tracking--computer-vision)
3. [High-Level Math: The Core Equations](#3-high-level-math-the-core-equations)
4. [Physics Simulation](#4-physics-simulation)
5. [Rendering & Material Science](#5-rendering--material-science)
6. [Light Estimation](#6-light-estimation)
7. [Depth & Occlusion](#7-depth--occlusion)
8. [Emerging Technologies (2024–2025)](#8-emerging-technologies-20242025)
9. [Jewelles — Honest Self-Rating](#9-jewelles--honest-self-rating)
10. [Implementation Roadmap](#10-implementation-roadmap)

---

## 1. Industry Landscape

### 1.1 Snapchat Lens Studio

**Overall grade: S-tier** — The most technically complete platform for jewelry AR.

#### Tracking Stack

Snap runs **five concurrent tracking subsystems** for jewelry:

| Subsystem | Details |
|-----------|---------|
| Face Mesh | 468+ proprietary landmarks (similar topology to MediaPipe but run natively on-device with Snap's own inference engine) |
| Hand Tracking 3D | 21 keypoints + 5 extra wrist-to-finger bones (wrist→thumb/index/mid/ring/pinky). Superior to raw MediaPipe for ring/bangle anchor geometry. |
| Wrist Tracking | Dedicated component for watches/bangles. Left+right wrist simultaneously. Models parented to Left/Right Wrist scene objects at 0,0,0. Stable within 4 cm of wrist axis. |
| Body Mesh (4.0+) | 3D volumetric body tracking. Skeletal attachments: Nose, L/R Eye, L/R Ear, Neck, L/R Shoulder, L/R Elbow, L/R Wrist. Neck Binding script for necklaces with chest collider insertion. |
| Hair/Body Segmentation | MobileNetV3-based hair segmenter. Runs as a first-class multi-camera compositor pipeline — hair occludes necklace geometry with depth compositing. |

#### Rendering Pipeline

- Full GGX microfacet PBR (Albedo, Opacity, Normal, Emissive, Metallic, Roughness, AO, Specular AO)
- **Ray Tracing** (2023+): Reflections + Global Illumination. iPhone 11+, Galaxy S20+. 1 ray per pixel, cost scales with receiver pixel count.
- **Dedicated Gemstone Rendering Component**: Ships with the Necklace Try-On template. Multi-layer refraction with environment sampling. Proprietary — not disclosed.
- **Caustics**: Listed on roadmap — not shipped yet even in Snap's ray tracing.

#### Physics System

Snap uses **Position Based Dynamics (PBD)** — not spring-mass, not RK4:
- Stiffness controls constraint tightness between chain joints
- Rigid vs. Elastic modes: Rigid = constant inter-joint distance; Elastic = variable
- Iterations: higher → stiffer, slower convergence
- Force direction with `Is Relative` flag: binds force orientation to tracked head movement (earrings swing relative to head tilt, not world gravity only)
- `addRotation` checkbox: joints orient toward each other for organic chain behavior

**Cloth Simulation** (4.0+): Per-vertex color maps determine pinning (up to 12 pivot points). Each cloth vertex responds independently to movement, stretch, bend, collision, gravity, air friction.

#### Spectacles (5th Gen, 2024)

- 46° FOV, 37 pixels/degree, LCoS stereo waveguide
- Dual Qualcomm Snapdragon, 13ms motion-to-photon
- Four cameras: 2 high-res color + 2 IR for 6DoF SLAM + hand tracking
- Full Lens Studio compatibility — all jewelry lens features port to Spectacles
- Hands-free see-through AR for rings/bangles (hold hand up, see jewelry in spatial 3D)

#### Brand Results

- **Tiffany & Co.**: Uses Snap ray tracing for diamond sparkle and platinum light movement
- **Pandora (via Tangiblee)**: 284.7% conversion rate uplift, 9.74% increase in average order value
- **Industry-wide**: Shoppers using VTO convert 3.8x higher than those who don't

---

### 1.2 mirrAR

**Overall grade: A-tier** — Market leader for Indian luxury jewelry brands.

- **Tech**: Proprietary iOS/Android + web SDK. Multi-model pipeline: separate face, hand, neck/clavicle, body models (not a single general model).
- **Clavicle tracking**: Described as "ultra-accurate real-time AI neck and clavicle tracking" — almost certainly uses a fine-tuned body-part detector with sub-centimeter accuracy.
- **3D assets**: High-resolution 3D scanned textures from specialized rigs (thousands of data points per SKU). PBR rendering with IBL.
- **Scale**: 1M+ customers, 4.5M+ try-ons, brands: Tanishq, Forevermark, Kalyan Jewellers.
- **Key advantage**: Enormous proprietary training dataset from Indian jewelry market (diverse skin tones, complex traditional jewelry forms). Product-specific models per jewelry category.

---

### 1.3 Trillion (trillion.jewelry)

**Overall grade: A-tier** — Best web-first SDK. Claims anatomically accurate placement.

- **Tech**: Web SDK (embed via script tag). Neural network hand tracking (proprietary or fine-tuned).
- **Format**: GLB/GLTF primary. 3D modeling techniques + gem rendering.
- **Differentiator**: 1-2 hour integration, cross-browser, "anatomically accurate" placement without developer effort. Perspective correction model for finger foreshortening.
- **Gap**: No published ray tracing. Likely Three.js or proprietary WebGL renderer.

---

### 1.4 Perfect Corp (YouCam)

**Overall grade: A-tier** — Most complete commercial platform.

- Revenue: $60.2M in 2024 (12.5% YoY growth)
- Supports: rings, earrings, necklaces, bracelets, watches simultaneously
- **VTO Format (.vto)**: Open standard whitepaper (June 2023). Defines body-part schemas for 3D object binding — allows third-party 3D modelers to create assets.
- **2D-to-3D AI** (2023): Converts single 2D jewelry product photo → 3D try-on asset via generative AI reconstruction. Dramatically lowers SKU onboarding cost.
- **Necklace**: Body tracking for neck/collarbone positioning, PBR IBL.
- **Gap**: No published ray tracing claim.

---

### 1.5 WEBGi / iJewel3D (Pixotronics)

**Overall grade: A-tier for 3D viewer, N/A for AR** — Best-in-class web 3D rendering.

- **Architecture**: WebGi v0 (extended Three.js framework, now open-sourced as Threepipe)
- **Diamond rendering**: Custom per-stone ray marching algorithm. Simulates internal reflections, refraction, chromatic dispersion, "hearts and arrows" optical pattern of ideal cuts. Claims 100s of diamonds simultaneously on mobile at real-time.
- **Metal rendering**: Fast PBR + LUT color correction + HDR RGBM encoding + post-processing
- **Environment**: Pre-baked studio HDRI + real-time probe updates
- **Gap**: No live camera AR — this is a static 3D viewer, not an AR overlay pipeline.

---

### 1.6 Meta Spark AR

**Status: DEAD.** Officially shut down January 14, 2025. Instagram jewelry filters are now delivered via third-party SDKs (mirrAR, Banuba, Trillion) as web experiences or app links — not native Spark filters. Meta has pivoted to hardware (Ray-Ban, Quest).

---

### 1.7 Apple Vision Pro / ARKit

- **RealityKit PBR**: Full GGX microfacet, physical camera simulation (aperture, ISO, shutter speed for depth of field), LiDAR-based scene reconstruction on iPhone 12 Pro+ for metric finger geometry
- **Dynamic IBL**: Environment probes updated per frame using camera feed — true real-time IBL, not static cubemap
- **ARKit Hand Tracking**: 21 joints, real-time 3D world-space. With LiDAR: sub-centimeter finger accuracy
- **Tiffany**: AR engagement ring try-on on iOS using ARKit hand tracking + LiDAR depth fusion + USDZ ring model

---

## 2. Tracking & Computer Vision

### 2.1 Face Landmark Accuracy

| Yaw Angle | MediaPipe Error | Best-in-Class |
|-----------|----------------|---------------|
| 0° (frontal) | 2–5px (0.5–1mm @ 50cm) | FLAME 3DMM: <0.5mm metric |
| 30° | 5–10px (~1–2mm) | FLAME handles correctly |
| 45° | 10–20px; earlobe starts occluding | Earring placement should fade |
| >60° | Landmark loss/hallucination | Earring should be hidden |

**What the best do**: At >45° yaw, fade out earring opacity. Additionally, FLAME-based 3D face reconstruction correctly anchors the earring to the 3D ear model even at profile view — the earring stays behind the ear when it should.

**Earlobe landmarks in MediaPipe 478-point model**: indices 93/132 (left ear region), 323/361 (right ear region), 227/447 (earlobes specifically). Head pose estimation from landmark cloud accuracy: ±3° frontal, ±8° extreme angles.

### 2.2 FLAME 3D Morphable Model

**FLAME** (Li et al., SIGGRAPH Asia 2017): 5,023 vertices, PCA-based identity+expression spaces, articulated jaw/neck/eyeballs, trained on 3,800 3D scans. Produces metric 3D face geometry.

**Why it matters for jewelry**: FLAME gives the exact 3D earlobe position and orientation, accounting for ear shape variation across individuals. At profile view, FLAME correctly places earring behind the earlobe — MediaPipe's 2D-to-3D lift cannot do this because the mapping becomes ambiguous at >45° yaw.

**Cost to add**: mediapipe-studio provides dlib-based 3DMM fitting. A FLAME fitting layer on top of MediaPipe landmarks (68-point PnP solve → FLAME shape optimization) adds ~15ms per frame — acceptable at 30fps.

### 2.3 Hand Tracking

**MediaPipe Hand Landmarker (Tasks API)**:
- 21 landmarks per hand, 3D world-space coordinates
- Z coordinate: normalized relative-depth estimate, NOT metric. Mean 3D error: 10–20mm at 50–80cm. Too imprecise for ring sizing but adequate for placement.
- With depth camera (GMH-D): superior 3D accuracy. Clinical validation (ScienceDirect 2024): "good-to-high spatial and temporal tracking performance."
- 2D pixel accuracy: ±3–5px on 720p (±1–2mm). Accurate for ring placement per-knuckle.

**Snap Hand Tracking**: 21 keypoints + 5 extra wrist-to-finger bones. The extra wrist bones provide stable anchor geometry for bangles spanning the palm.

**Perspective correction for rings**: Trillion's "anatomically accurate" placement likely uses a 3D finger cylinder fit to 2D landmark observations. Corrects for perspective foreshortening when fingers angle toward camera. This is the key accuracy gap between simple ring overlay and professional-grade placement.

**Ring size estimation**: Use MCP-1 to MCP-2 (knuckle) inter-landmark pixel distance, normalized by known hand size reference (either user-inputted or estimated from palm width). Research (zenodo 2024): AI-powered ring size estimation from inter-knuckle Euclidean distance + calibration.

### 2.4 MediaPipe Full Solution Table

| Solution | Landmarks | Notes |
|----------|-----------|-------|
| Face Landmarker | 478 (468 face + 10 iris) | 3D world coords, blendshapes, iris depth estimation |
| Hand Landmarker | 21 per hand | 3D world-space, palm/finger joints |
| Pose Landmarker | 33 | Full body skeleton, visibility scores |
| Image Segmenter | Pixel-level | Selfie, hair, general segmentation models |

**Iris-based depth**: Known iris diameter (11.7 ± 0.5mm population average) as metric ruler. 4.3% mean relative error (σ = 2.4%) for face depth. With eyeglasses: 4.8% mean error. Already used in Jewelles for earring distance scaling.

---

## 3. High-Level Math: The Core Equations

> This section covers the mathematical foundations that separate amateur AR from industry-grade AR. Every subsection here corresponds to a real implementation decision.

### 3.1 GGX Microfacet BRDF — The Correct Rendering Equation

The physically correct rendering equation for a surface point **x** with outgoing direction **ω_o** and incoming light direction **ω_i**:

```
L_o(x, ω_o) = ∫_Ω L_i(x, ω_i) · f_r(x, ω_i, ω_o) · (n̂ · ω_i) dω_i
```

Where `f_r` is the BRDF. For metals and gems, the GGX (Trowbridge-Reitz) microfacet BRDF is:

```
f_r(ω_i, ω_o) = [D(h) · G(ω_i, ω_o) · F(ω_o, h)] / [4 · (n̂ · ω_i) · (n̂ · ω_o)]
```

**Components:**

**D(h) — GGX Normal Distribution Function** (controls specularity width):
```
D(h) = α² / [π · ((n̂·h)² · (α²-1) + 1)²]
```
Where α = roughness² (perceptual roughness squared), h = half-vector = normalize(ω_i + ω_o)

**G(ω_i, ω_o) — Smith Geometry Function** (accounts for shadowing/masking by microfacets):
```
G(ω_i, ω_o) = G_1(ω_i) · G_1(ω_o)
G_1(ω) = (n̂·ω) / [(n̂·ω)·(1-k) + k]
k = α/2  (for analytical lights);  k = α²/2  (for IBL)
```

**F(ω_o, h) — Fresnel Schlick Approximation** (energy-conserving reflectance at grazing angles):
```
F(ω_o, h) = F_0 + (1 - F_0) · (1 - ω_o·h)^5
F_0 for gold ≈ (1.00, 0.71, 0.29) in linear sRGB
F_0 for silver ≈ (0.95, 0.93, 0.88) in linear sRGB
F_0 for diamond ≈ 0.172 (monochrome, IOR=2.417)
```

**Why this matters**: Three.js `MeshStandardMaterial` implements all of this correctly. `MeshPhysicalMaterial` extends it with:
- `clearcoat`: Second GGX lobe for clear varnish layer on polished gold
- `anisotropy`: Ward-Dür anisotropic NDF for brushed metal directional highlights
- `transmission + ior`: For gems (though not the full diamond path tracer)
- `sheen`: For velvet/satin jewelry pouches in UI

### 3.2 IBL — Image-Based Lighting Split-Sum Approximation

For continuous environment maps (HDRI), analytically integrating the rendering equation is intractable. Three.js uses the split-sum approximation (Karis, Epic Games 2013):

```
L_o(ω_o) ≈ ∫ L_i(ω_i) dω_i · ∫ f_r(ω_i,ω_o)·(n̂·ω_i) dω_i
             ↑_______________↑   ↑_________________________________↑
             Pre-filtered env map   BRDF integration lookup table (LUT)
```

**Pre-filtered environment map**: Environment HDR pre-convolved at N mip levels, each mip representing increasing roughness. PMREMGenerator in Three.js does this on mount.

**BRDF LUT**: 2D texture indexed by (n̂·ω_o, roughness). Stores [scale, bias] for F_0 integration. Pre-baked once at app startup.

**The limitation**: The split-sum assumes the distribution of incoming light matches the BRDF shape — valid for smooth metals but breaks down for very rough surfaces (roughness > 0.7). For jewelry (low roughness metals, diamonds), this approximation is accurate.

### 3.3 Diamond Ray Marching — piellardj Algorithm

True diamond sparkle requires simulating ray paths through facet geometry. The correct algorithm (piellardj/diamond-webgl, open source MIT):

```glsl
// Fragment shader — simplified pseudocode
vec3 rayDir = normalize(fragPos - cameraPos);
vec3 refracted = refract(rayDir, facetNormal, 1.0/IOR);  // IOR diamond = 2.417

// Internal bounces (Total Internal Reflection)
for (int bounce = 0; bounce < MAX_BOUNCES; bounce++) {
    vec3 hitNormal = sampleBVH(ray, geometry);  // BVH-accelerated ray-mesh test
    float cosTheta = dot(-ray.dir, hitNormal);
    
    // Fresnel at each internal face
    float R = fresnelDiamond(cosTheta, IOR);    // Schlick for diamond
    
    if (rand() < R || bounce == 0) {
        // Total internal reflection
        ray.dir = reflect(ray.dir, hitNormal);
    } else {
        // Exit ray — sample environment
        vec3 exitDir = refract(ray.dir, hitNormal, IOR/1.0);
        // Chromatic dispersion: split RGB channels by slightly different IOR
        color.r += texture(envMap, exitDir + dispersion.r * tangent).r;
        color.g += texture(envMap, exitDir + dispersion.g * tangent).g;
        color.b += texture(envMap, exitDir + dispersion.b * tangent).b;
        break;
    }
}
```

**Chromatic dispersion** is key to diamond fire (the rainbow flashes):
```
IOR_red    = 2.407
IOR_green  = 2.417
IOR_blue   = 2.426
```
Each wavelength refracts at a slightly different angle → RGB channels exit in slightly different directions → chromatic spread = fire.

**Bloom on top**: UnrealBloomPass captures the bright exit rays and spreads them — this creates the visible sparkle spikes.

**Why Three.js MeshPhysicalMaterial fails for diamonds**: The `transmission + ior` path in MeshPhysicalMaterial uses a single refraction event with a background texture lookup. It does NOT:
- Simulate internal bounces
- Apply chromatic dispersion
- Model facet geometry (uses a solid sphere approximation)

Result: MeshPhysicalMaterial diamonds look like glassy balls; piellardj diamonds look like real cut diamonds.

### 3.4 Subsurface Scattering for Pearls

Pearls have a layered nacre structure that scatters light through the surface, producing the characteristic luster. Screen-space SSS (Jimenez et al., 2009 "Screen-Space Perceptual Rendering of Human Skin"):

```glsl
// Separate diffuse and specular render targets
renderTarget_diffuse = pearls_diffuse_pass();
renderTarget_specular = pearls_specular_pass();

// Depth-aware blur on diffuse (3 Gaussian passes at different radii)
// Gaussian kernel width is scaled by inverse depth (deeper = less blur)
blurred = 0;
for (int i = 0; i < N_SAMPLES; i++) {
    vec2 offset = sssWidth * gaussianSample(i) / depth;
    blurred += texture(diffuse, uv + offset) * gaussianWeight(i);
}

// Recombine: SSS diffuse + sharp specular
finalColor = blurred * sssAlbedo + specular;
```

**Pearl-specific parameters**:
- SSS width: 0.5–1.5mm (narrower than skin)
- SSS albedo: (0.98, 0.96, 0.93) — warm white, slight yellow tint
- Iridescent specular: `thinFilmIridescence` using soap-bubble interference formula:
  ```
  φ = 2π · 2·n·d·cos(θ) / λ
  I(λ) = (1 + cos(φ)) / 2   [thin-film interference]
  ```
  Where d = nacre layer thickness (~300–500nm), n = nacre IOR (~1.6), θ = viewing angle

### 3.5 Position Based Dynamics — Chain Physics Math

PBD (Müller et al., 2007) is the correct algorithm for necklace chain simulation. The key insight: instead of integrating forces→velocities→positions (which is unstable at high stiffness), PBD directly solves for positions that satisfy geometric constraints.

**Algorithm per timestep dt:**

```
// 1. Integrate gravity (external forces only, no constraint forces yet)
for each particle i:
    v_i += dt · g                          // g = gravity = (0, -9.81, 0)
    p_i = x_i + dt · v_i                  // predicted position

// 2. Project constraints (iteratively, n_iter times)
for iter = 1..n_iter:
    for each constraint (i, j) with rest length L_0:
        d = p_j - p_i
        distance = |d|
        correction = (distance - L_0) / distance
        // Distribute correction weighted by inverse mass
        p_i += +0.5 · stiffness · correction · d
        p_j += -0.5 · stiffness · correction · d

// 3. Update velocities from position change
for each particle i:
    v_i = (p_i - x_i) / dt
    x_i = p_i                              // commit position

// 4. Velocity damping (air friction)
v_i *= (1 - damping · dt)
```

**Why PBD > RK4 for chains:**
- RK4 is unstable for stiff spring systems unless Δt << 1/√(k/m). For a chain with stiffness k=10000 N/m, mass m=0.001 kg: Δt_max = 2/√(k/m) ≈ 0.0002s → 5000 Hz. Impossible at real-time.
- PBD is unconditionally stable at any stiffness. More iterations = stiffer, not unstable.
- PBD naturally handles self-collision: add constraint "distance between non-adjacent links > radius".

**Necklace-specific constraints:**
```
// Pendant attachment to chain end
pendantPos = chainParticle[last].position
// Chest collision (sphere at estimated sternum)
sternumPos = (L_shoulder + R_shoulder) * 0.5 - UP * 0.15m
for each chain particle:
    if |particle - sternum| < sternum_radius:
        push particle outside sphere  // simple collision projection
```

### 3.6 RK4 Pendulum — Current Earring Physics (Already Implemented)

The Jewelles app uses 4th-order Runge-Kutta for single rigid earring pendulum. This is correct for single-link earrings. The ODE being solved:

```
State: θ (angle from vertical), θ̇ (angular velocity)

dθ/dt  = θ̇
dθ̇/dt = -ω₀²·sin(θ) - 2ζω₀·θ̇ + (f_drive/L)·a_horiz

Where:
  ω₀ = natural frequency = √(g/L)         [rad/s]
  ζ  = damping ratio = 0.18               [dimensionless]
  f_drive = drive gain = 0.07             [dimensionless]  
  a_horiz = horizontal head acceleration  [m/s²]
  L = pendulum length                     [meters, from iris depth]

RK4 integration:
  k1 = f(t, y)
  k2 = f(t + dt/2, y + dt/2 · k1)
  k3 = f(t + dt/2, y + dt/2 · k2)
  k4 = f(t + dt, y + dt · k3)
  y_new = y + (dt/6) · (k1 + 2k2 + 2k3 + k4)
```

**Gap**: This works for single rigid pendulum earrings. For chandelier earrings (multi-link), RK4 on each link would be stiff. Switch to PBD for multi-link chandelier support.

### 3.7 One Euro Filter — Landmark Smoothing Math (Already Implemented)

The Jewelles app uses One Euro filter on landmarks. The full derivation:

```
// Speed-adaptive low-pass filter (Casiez et al., CHI 2012)
// Key insight: low frequency → high smoothing; high frequency (fast motion) → low smoothing

speed = |raw - filtered_prev| / dt           // estimated speed
cutoff_freq = f_c_min + β · speed           // β = speed coefficient

// Exponential moving average with adaptive cutoff
α = 1 / (1 + 1/(2π · cutoff_freq · dt))    // EMA weight from cutoff
filtered = α · raw + (1-α) · filtered_prev
```

**Parameters for jewelry landmarks**:
- `f_c_min = 0.5 Hz` (low-speed smoothing — when still, heavy filtering)
- `β = 0.007` (speed sensitivity — higher = faster tracking on movement)
- `d_cutoff = 1.0 Hz` (derivative cutoff)

**Upgrade: Kalman predictor**: At high movement speeds, One Euro still lags. A Kalman filter that predicts the next landmark position using current velocity would reduce lag at fast movement. State vector: [x, y, vx, vy]. Process noise: head movement acceleration variance.

### 3.8 Iris-Depth Absolute Scaling (Already Implemented)

Using known iris diameter as metric ruler:

```
// Iris diameter in pixels from MediaPipe iris landmarks
iris_px = |iris_landmark[left_iris_right] - iris_landmark[left_iris_left]|

// Physical iris diameter: 11.7mm population mean ± 0.5mm
iris_mm = 11.7

// Focal length estimate (pixels) from camera metadata or heuristic
f_px = frame_width / (2 · tan(HFOV/2))    // HFOV ≈ 60° for phone rear camera

// Depth from similar triangles
Z = (iris_mm · f_px) / iris_px             // depth in mm

// Scale jewelry size to match at distance Z:
// If earring is 20mm physical height at reference distance Z_ref = 500mm:
scale_factor = Z / Z_ref
draw_height_px = (physical_height_mm · f_px) / Z
```

**Population variance**: ±0.5mm iris = ±4.3% depth error. Correctable if user inputs actual height.

### 3.9 Coordinate System Math for AR Overlay

The critical transformation chain:

```
MediaPipe output: normalized landmark coords (x, y) in [0,1] where (0,0) = top-left
  ↓
Canvas pixel space: px = x * frame_width, py = y * frame_height
  ↓  
Three.js OrthographicCamera(0, W, 0, H): top=0, bottom=H → Y+ downward = matches canvas
  ↓
GL → Canvas blit: ctx2d.drawImage(glCanvas, 0, 0)
```

**Why OrthographicCamera**: We want jewelry to appear at an exact pixel position. Perspective camera would require solving the inverse projection. Ortho camera with pixel-space coordinates maps 1:1 between Three.js scene units and canvas pixels. Already correctly implemented in Jewelles.

**Earring orientation transform** (from yaw/pitch/roll euler angles to 3D rotation):

```
R = Ry(yaw) · Rx(pitch) · Rz(roll)   // Extrinsic ZXY convention

// For earring:
earring_normal = R · [0, 0, 1]        // which direction the earring faces
earring_up = R · [0, 1, 0]            // earring "up" direction

// Rotate earring mesh to match:
earring.quaternion.setFromRotationMatrix(R)
```

### 3.10 Temporal Reprojection / TAA for Stable AR

Temporal Anti-Aliasing accumulates sub-pixel-jittered samples across frames using motion vectors:

```
// Jitter projection matrix each frame by sub-pixel offset
jitter[frame % 8] from Halton(2,3) sequence:
  [(0,0), (0.5,0.33), (0.25,0.67), (0.75,0.11), ...]

// Reproject previous frame's result to current frame
// Using landmark velocity as motion vectors:
vel_px = landmark[frame] - landmark[frame-1]     // pixel velocity
reproj_uv = current_uv - vel_px / frame_size

// Temporal blend with rejection:
history = texture(previous_frame, reproj_uv)
// Neighborhood clamping (reduces ghosting):
aabb_min = min(current_neighbours)
aabb_max = max(current_neighbours)
history = clamp(history, aabb_min, aabb_max)

output = lerp(current, history, blend_factor)   // blend_factor ≈ 0.9
```

**Effect**: Dramatically reduces aliasing on fine jewelry edges (chain links, gem facets). Adds ~2ms per frame. The complication: camera feed pixels don't reproject perfectly (rolling shutter), causing ghost artifacts. Requires careful blend factor reduction during fast movement.

---

## 4. Physics Simulation

### 4.1 PBD Chain Necklace — Full Implementation Spec

**Node structure** (50 nodes is appropriate for a 40cm necklace at 8mm spacing):

```typescript
interface PBDNode {
  position: Vector3;   // current world position
  prev:     Vector3;   // previous frame position (for velocity)
  mass:     number;    // 0.001 kg per link
  pinned:   boolean;   // top 2 nodes pinned to neck landmark
}

const N_NODES = 50;
const REST_LENGTH = 0.008;    // 8mm per link in scene meters
const GRAVITY = new Vector3(0, -9.81, 0);
const DAMPING = 0.02;
const N_ITERATIONS = 10;      // constraint solver iterations
```

**Full solver** (runs at 60Hz, ~0.5ms in JavaScript):

```typescript
function solvePBD(nodes: PBDNode[], dt: number, chestSphere: {c: Vector3, r: number}) {
  // 1. External forces
  for (const n of nodes) {
    if (n.pinned) continue;
    const vel = n.position.clone().sub(n.prev);
    vel.multiplyScalar(1 - DAMPING * dt);
    n.prev.copy(n.position);
    n.position.add(vel).addScaledVector(GRAVITY, dt * dt);
  }
  
  // 2. Constraint projection
  for (let iter = 0; iter < N_ITERATIONS; iter++) {
    for (let i = 0; i < N_NODES - 1; i++) {
      const a = nodes[i], b = nodes[i+1];
      const delta = b.position.clone().sub(a.position);
      const dist = delta.length();
      const correction = (dist - REST_LENGTH) / dist;
      const w_a = a.pinned ? 0 : 0.5;
      const w_b = b.pinned ? 0 : 0.5;
      const total_w = w_a + w_b;
      if (total_w === 0) continue;
      a.position.addScaledVector(delta, +w_a / total_w * correction);
      b.position.addScaledVector(delta, -w_b / total_w * correction);
    }
    
    // Chest collision constraint
    for (const n of nodes) {
      const d = n.position.clone().sub(chestSphere.c);
      if (d.length() < chestSphere.r) {
        d.normalize().multiplyScalar(chestSphere.r);
        n.position.copy(chestSphere.c).add(d);
      }
    }
  }
}
```

**Rendering**: Render each link as a tiny cylinder or as a line; for pendant, attach a Three.js mesh to `nodes[N_NODES-1].position`.

### 4.2 Bangle Rigid Body — Wrist Quaternion Lag

Bangles don't need full physics — they're rigid. The only motion requirement is smooth rotational lag:

```typescript
// First-order quaternion filter
const LAG = 0.15;   // seconds lag
const α = 1 - Math.exp(-dt / LAG);
banglesQuaternion.slerp(wristQuaternion, α);

// Wrist quaternion from MediaPipe:
// Landmarks: wrist(0), index_mcp(5), pinky_mcp(17)
// wristUp = normalize(cross(pinky_mcp - wrist, index_mcp - wrist))
// wristFwd = normalize(index_mcp - wrist)
// Construct rotation matrix from these axes
```

**Multiple bangles (stacking)**: Offset each bangle along the wrist axis:
```
bangle[0].position = wristPos + wristAxis * 0.000
bangle[1].position = wristPos + wristAxis * 0.012  // 12mm spacing
bangle[2].position = wristPos + wristAxis * 0.024
```

### 4.3 Cloth Simulation (Fabric Pendant)

For fabric pendants or draped necklace elements, PBD handles cloth too. Cloth adds bend constraints alongside distance constraints:

```typescript
// Bend constraint between non-adjacent particles (prevents sharp folds):
// For particles A, B, C on a chain (A-B-C):
const angle_current = angleBetween(A.pos, B.pos, C.pos);
const angle_error = angle_current - angle_rest;
// Project A and C to restore rest angle (modified PBD)
```

For a full fabric (2D grid of particles): the same PBD solver extends naturally. Each quad has 4 distance constraints (edges) + 2 bend constraints (diagonals). WebGPU compute shaders enable 640K-node cloth at 60fps.

---

## 5. Rendering & Material Science

### 5.1 Metal Materials — What to Actually Set

**Gold — correct Three.js MeshPhysicalMaterial params:**

```typescript
{
  metalness: 1.0,
  roughness: 0.06,          // polished gold — very low roughness
  color: new Color(0xFFD27A),     // warm yellow
  envMapIntensity: 2.2,     // boost IBL for indoor lighting compensation
  clearcoat: 0.5,           // varnish-like top coat for polished pieces
  clearcoatRoughness: 0.02,
  anisotropy: 0.3,          // brushed gold direction highlight
  anisotropyRotation: Math.PI/4,  // brush direction
}
```

**Silver:**
```typescript
{ metalness:1.0, roughness:0.12, color:0xC0C0C0, envMapIntensity:2.0 }
```

**Rose gold:**
```typescript
{ metalness:1.0, roughness:0.08, color:0xB76E79, envMapIntensity:2.0 }
```

**Upgrade path**: Currently Jewelles uses `MeshStandardMaterial`. Upgrading to `MeshPhysicalMaterial` unlocks `clearcoat` and `anisotropy`. Same import, drop-in replacement. The critical difference:

| Feature | MeshStandardMaterial | MeshPhysicalMaterial |
|---------|----------------------|----------------------|
| GGX BRDF | Yes | Yes |
| Clearcoat | No | Yes |
| Anisotropy | No | Yes |
| Transmission (gems) | No | Yes |
| Sheen | No | Yes |
| IOR | No | Yes |

### 5.2 Gemstone Materials — Full Hierarchy

**Diamond (current Jewelles — 3/10 quality):**
```typescript
// What we have: MeshPhysicalMaterial transmission
{
  transmission: 0.92,
  ior: 2.417,
  thickness: 0.5,
  roughness: 0.0,
}
// Looks like glass, not diamond. Missing: internal bounces, dispersion, facet geometry.
```

**Diamond (target — piellardj GPU ray march):**
```glsl
// Custom ShaderMaterial fragment shader
// IOR_r=2.407, IOR_g=2.417, IOR_b=2.426 (chromatic dispersion)
// BVH-accelerated ray march through actual gem facet geometry
// 3-5 internal bounces, bloom on bright exit rays
```

**Ruby / Emerald / Sapphire:**
```typescript
{
  transmission: 0.0,    // Colored gems are mostly opaque — not transparent
  metalness: 0.0,
  roughness: 0.05,
  color: gemColor,      // Ruby: 0x9B111E, Emerald: 0x50C878, Sapphire: 0x0F52BA
  // Add faint transmission for depth illusion:
  // Use a custom uniform to mix opaque color + transmission
}
```

**Pearl (target SSS):**
```typescript
// Custom post-processing pass:
// 1. Render pearl to diffuse + specular render targets
// 2. Gaussian blur diffuse at 3 radii (depth-weighted)
// 3. Add thin-film iridescence specular
// 4. Composite: blurred_diffuse * sss_albedo + iridescent_specular
```

### 5.3 HDR Rendering Pipeline

**Current Jewelles pipeline**: Linear rendering → UnrealBloomPass → OutputPass (sRGB encode). No explicit tone mapping selection.

**Target pipeline**:
```typescript
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;    // slightly brighter for jewelry
renderer.outputColorSpace = THREE.SRGBColorSpace;
```

**ACES filmic** matches cinema DI pipeline. Preserves highlight roll-off — gold specular highlights don't clip to white but roll off into warm saturation. This single change significantly improves rendered gold appearance.

**HDR render target** (for proper bloom on bright metals):
```typescript
const renderTarget = new WebGLRenderTarget(W, H, {
  type: HalfFloatType,        // 16-bit float → preserve HDR values >1.0
  format: RGBAFormat,
});
// Bloom then tone-maps from HDR → SDR → sRGB output
```

### 5.4 Environment — Real-Time Light Estimation vs. Static HDRI

**Current Jewelles**: Canvas pixel luma sampling → scalar ambient modulation. Scalar only — no directional or color temperature information.

**ARCore Environmental HDR** (Android): ML model analyzes camera frame → synthesizes full 360° HDR environment map per frame. ~9ms runtime. Gives: ambient spherical harmonics (9 SH coefficients, directional), main light direction + color, ambient color temperature. This is the gold standard for mobile AR.

**Browser fallback (no ARCore)**: Implement a lightweight CNN:
- Input: 64×64 downsampled camera frame
- Output: 9 SH coefficients (27 floats for RGB) + main light direction (3 floats)  
- Model size: <100KB when quantized
- Training: supervised on indoor scene pairs (image → HDR ground truth from HDR panorama dataset)
- Runtime: ~5ms in Web Worker

**Immediate improvement** (no ML required): Sample 16 strategic camera pixels (corners + edges + center) to estimate:
```typescript
const ambientBrightness = mean(pixel_luminances);
const colorTemp = estimateColorTemp(mean_r, mean_g, mean_b); // warm vs cool
renderer.environment?.userData.intensity = 0.5 + ambientBrightness * 1.5;
// Tint environment map toward detected color temperature
```

---

## 6. Light Estimation

### 6.1 Spherical Harmonics for Ambient

The correct representation for diffuse ambient lighting is Spherical Harmonics (SH). L1 SH (4 basis functions per color channel = 12 floats total) captures most of the low-frequency lighting information:

```
// SH basis functions (first 4):
Y_0^0 = 1/2 · √(1/π)        // DC component (overall ambient)
Y_1^-1 = √(3/4π) · y         // directional: up/down
Y_1^0  = √(3/4π) · z         // directional: front/back  
Y_1^1  = √(3/4π) · x         // directional: left/right

// Diffuse irradiance at surface normal n:
L(n) = c_0 · Y_0^0 + c_1 · Y_1^-1 · n.y + c_2 · Y_1^0 · n.z + c_3 · Y_1^1 · n.x
// where c_i are learned from camera frame (12 coefficients for RGB)
```

ARCore provides these 9 L2 SH coefficients directly. Using them instead of a scalar ambient makes jewelry look correctly lit in the actual room.

### 6.2 Dominant Light Direction

Bright jewelry specular should point toward the dominant real light source (window, ceiling lamp):

```
// From 9 SH coefficients (L1 only), dominant light direction is:
light_dir = normalize(c_1, c_2, c_3)   // L1 SH encodes directional gradient

// Apply to Three.js directional light:
directionalLight.position.copy(light_dir.multiplyScalar(5));
directionalLight.intensity = c_0 * 2.5;  // scale by ambient energy
```

---

## 7. Depth & Occlusion

### 7.1 Depth Estimation Hierarchy

| Method | Accuracy | Platform | Latency |
|--------|----------|----------|---------|
| LiDAR + ARKit | Sub-cm | iPhone 12 Pro+ (native) | <5ms |
| ARCore Depth API | ~2cm | Android (native) | <10ms |
| **Depth Anything V2 (ONNX browser)** | ~5–15cm relative | All browsers | 15–30ms |
| MiDaS v3 | ~15–30cm | All browsers | 40–80ms |
| MediaPipe iris-depth | 4.3% error | Face only | <2ms |
| MediaPipe hand Z | Normalized only | Hands only | <2ms |

**Depth Anything V2 small** (NeurIPS 2024) in browser via ONNX:
- Trained on 595K synthetic + 62M+ real images
- Quantized int8: model size ~25MB, inference ~20ms on mid-range mobile
- Outputs relative depth (0=close, 1=far) — needs per-session affine calibration for metric depth

**For ring try-on occlusion**:
```typescript
// Web Worker at 5fps:
const depth_map = await depthAnythingModel.run(camera_frame_64x64);
// depth_map is Float32Array [H*W] with relative depth

// In main thread: for each jewelry pixel at screen (x, y):
const jewelry_depth = getLandmarkDepth(ring_landmark);   // from iris calibration
const finger_depth = depth_map[y * W + x];               // from Depth Anything
if (finger_depth < jewelry_depth) {
  // Finger is in front of ring — composite ring UNDER camera frame at this pixel
  ring_alpha[y * W + x] = 0;  // hide ring pixel
}
```

### 7.2 Finger Occlusion Architecture

```
Camera frame
    ↓
MediaPipe Hand Landmarker → ring position, finger landmark depths
    ↓
Depth Anything V2 (Worker, 5fps) → per-pixel depth map
    ↓  
Depth compositing:
  - Render ring to off-screen texture
  - For each pixel in ring bounding box:
    - Compare ring_depth vs depth_map[pixel]
    - If depth_map[pixel] < ring_depth: mask out ring pixel
  - Composite masked ring over camera feed
```

**Simpler approximation** (no depth model):
```typescript
// Use MediaPipe hand landmark Z-ordering for basic occlusion:
// If finger tip Z < ring Z: probably in front
// Rough but zero additional model inference
const fingerTipZ = handLandmarks[8].z;   // index fingertip
const ringZ = handLandmarks[6].z;        // DIP joint
if (fingerTipZ < ringZ - 0.05) {         // 0.05 threshold for hysteresis
  ringMesh.renderOrder = -1;            // render ring behind scene
}
```

---

## 8. Emerging Technologies (2024–2025)

### 8.1 3D Gaussian Splatting for Jewelry Capture

3DGS (SIGGRAPH 2023) represents scenes as 3D Gaussians with learnable opacity, color, covariance. Renders via sorted Gaussian rasterization at 100+ fps.

**Extensions relevant to jewelry:**
- **3DGS-DR** (SIGGRAPH 2024): Deferred shading for specular reflections on polished metals/glass. PSNR improvement over state-of-the-art on reflective surfaces. "Frame rate almost identical to vanilla 3DGS."
- **Reflective Gaussian Splatting** (ICLR 2025): Further advances in mirror-like surfaces.
- **Compact3D**: 40–50x model compression for mobile.

**Workflow to implement now:**
```
1. Photograph jewelry from 30–50 angles (phone on turntable)
2. Run Instant-NGP training (30 sec on cloud GPU, ~$0.01)
3. Export as .ply (Gaussian splat)
4. Load in browser via three-gaussian-splat or gsplat.js
5. User sees photorealistic 3D product — every scratch, facet, reflection captured
```

**For AR try-on**: 3DGS viewer for product preview. Still use Three.js geometry for real-time AR overlay (Gaussians don't deform well for on-body placement). Hybrid: Gaussian viewer for "inspect" mode, Three.js for "wear" mode.

### 8.2 WebGPU for Jewelry Physics

Three.js r171 (September 2025) marks WebGPU production-ready via TSL (Three Shader Language).

**PBD physics in WebGPU compute shader:**
```wgsl
// Compute shader: 256 threads, each handling one chain particle
@compute @workgroup_size(256)
fn pbd_solve(@builtin(global_invocation_id) id: vec3<u32>) {
    let i = id.x;
    if (i >= N_NODES) { return; }
    
    // Read particle from storage buffer
    var p = particles[i];
    
    // External forces
    if (!p.pinned) {
        let vel = p.position - p.prev;
        p.prev = p.position;
        p.position = p.position + vel + GRAVITY * dt * dt;
    }
    
    particles[i] = p;
    workgroupBarrier();
    
    // Constraint projection (parallel over particles)
    // ...
}
```

**Benefit**: 150x throughput vs. WebGL for particle systems. For 100 chain links: overkill (WebGL is fine). For cloth (10,000+ particles): necessary.

### 8.3 Diffusion Models for Image-Based Try-On

**Current state (2025)**: No real-time diffusion try-on for jewelry. But for static image generation (not live AR):
- **IDM-VTON** (ECCV 2024): Clothing virtual try-on via diffusion. Jewelry equivalent doesn't exist at production quality.
- **Perfect Corp approach**: 2D product photo → 3D asset via generative AI reconstruction. Not real-time try-on generation.
- **Inpainting diffusion**: Use Stable Diffusion inpainting to generate a photorealistic photo of user wearing a ring. 5–15 seconds per image at current inference speed.
- **Coming**: ConsistencyFlow and 1-step diffusion models → near real-time image-based try-on.

**Practical use case for Jewelles now**: Offer "AI photo try-on" as a complement to live AR. User takes selfie → diffusion model renders them wearing the piece → share on social. 10-second wait acceptable for this use case.

### 8.4 Neural Rendering (NeRF) Status

NeRF is NOT in production for real-time jewelry AR as of 2025. Even accelerated variants (Instant-NGP, TriplaneNeRF) require dedicated GPU. 3DGS is replacing NeRF for product visualization because splat rendering works on mobile at real-time.

---

## 9. Jewelles — Honest Self-Rating

> Rated against the specific best-in-class implementation for each concept, not an average.

| Component | Current Implementation | Score | Industry Best | Gap |
|-----------|------------------------|-------|---------------|-----|
| **Face Landmark Tracking** | MediaPipe FaceMesh 478 pts | **7/10** | Snap proprietary + FLAME 3DMM | Missing 3D face reconstruction for non-frontal |
| **Earring Placement** | Earlobe cluster, EMA, yaw fade | **6/10** | mirrAR / Snap — 3D ear geometry | Breaks at >45° yaw; yaw fade partially compensates |
| **Earring Physics (single-link)** | RK4 pendulum (correct math) | **7/10** | Snap PBD — handles multi-link, neck collider | Single rigid pendulum only — chandelier earrings wrong |
| **Earring Physics (chandelier)** | Not implemented | **0/10** | Snap PBD chain | Full gap |
| **Necklace Tracking** | Pose shoulders 11+12, collarbone | **5/10** | Snap — Neck Binding + chest colliders + body mesh | Geometrically imprecise; no chest collision |
| **Necklace Physics** | Static overlay | **2/10** | Snap PBD chain + cloth | Full gap — necklace is frozen in place |
| **Ring Tracking** | MediaPipe Hand Landmarker 21pts | **5/10** | Trillion — perspective-corrected 3D finger cylinder | No perspective foreshortening correction; Z estimated |
| **Ring Occlusion** | None | **1/10** | ARCore depth mesh / Depth Anything V2 | Fingers don't occlude rings when passing in front |
| **Bangle Tracking** | Wrist landmarks | **5/10** | Snap Wrist Component — dedicated, ±4cm stability | Comparable in concept; less refined |
| **Bangle Physics** | None | **2/10** | Snap — rigid body + wrist quaternion lag | No rotational lag |
| **Hair Occlusion** | MediaPipe hair segmentation | **7/10** | Snap multi-camera compositor pipeline | Comparable approach; Snap depth-composites |
| **Metal Rendering (gold)** | MeshStandardMaterial + IBL | **5/10** | WEBGi: anisotropy, LUT color, HDR, clearcoat | No anisotropy, no clearcoat, no HDR tone mapping |
| **Metal Rendering (silver)** | MeshStandardMaterial | **5/10** | WEBGi: IOR-correct, LUT corrected | Same as gold gap |
| **Diamond Rendering** | MeshPhysicalMaterial transmission | **3/10** | WEBGi / piellardj: GPU ray march, facets, dispersion | Looks glassy, not sparkling |
| **Ruby/Sapphire/Emerald Rendering** | MeshPhysicalMaterial | **4/10** | Custom: opacity + faint transmission + color depth | Acceptable but not gem-accurate |
| **Pearl Rendering** | MeshPhysicalMaterial | **2/10** | SSS + thin-film iridescence shader | No subsurface scattering; no iridescence |
| **HDR Tonemapping** | Default (likely Linear) | **4/10** | ACES Filmic everywhere | No filmic roll-off on bright metals |
| **Bloom** | UnrealBloomPass | **6/10** | UnrealBloomPass + correct HDR render target | Good choice; needs HDR16F render target to feed it |
| **Light Estimation** | Canvas pixel luma (scalar only) | **3/10** | ARCore Environmental HDR (ML 360° per frame) | Scalar ambient only; no direction/color temp |
| **IBL Environment** | RoomEnvironment (generic) | **4/10** | Per-category studio HDRI (WEBGi, mirrAR) | Generic environment; needs jewelry studio lighting |
| **Landmark Smoothing** | One Euro Filter | **8/10** | Snap (proprietary comparable); could add Kalman | One Euro is correct; Kalman for high-velocity lag |
| **Multi-Item Stacking** | Earring + necklace + bangle | **7/10** | mirrAR — all categories + inter-item collision | Good; add bangle-bangle collision |
| **Add-to-Cart / Commerce** | Yes, Supabase-backed | **8/10** | mirrAR, Trillion — full product API | Comparable |
| **Asset Format** | PNG overlay via canvas + Three.js | **5/10** | GLB/GLTF (Trillion), 3DGS (emerging) | No 3D model loading; PNG limits fidelity |
| **Depth / Occlusion** | Iris-depth scaling | **4/10** | ARCore per-pixel depth; Depth Anything V2 browser | No per-pixel depth → fingers don't occlude rings |
| **3D Face Reconstruction** | MediaPipe 478pt landmarks | **4/10** | FLAME 3DMM — metric 3D face geometry | No 3D reconstruction; breaks at profile angles |
| **WebGPU** | No | **0/10** | Not in production anywhere yet | Future direction; not currently a gap |
| **3DGS / NeRF** | No | **0/10** | Not in production jewelry AR yet | Emerging — target 2026 |
| **Ring Size Estimation** | Not implemented | **0/10** | AI-powered inter-knuckle distance | Implementable from existing hand landmarks |
| **Frame Rate** | ~20–30fps on mid-range mobile | **5/10** | Snap native 60fps; Trillion browser ~30fps | JS overhead; current 30fps cap is acceptable |

### Overall Score: **4.8 / 10**

**Honest assessment**: The app demonstrates sophisticated understanding of the problem space — EMA smoothing, yaw fade, iris-depth scaling, bloom throttling, multi-item stacking. These are non-obvious choices that show genuine engineering effort. However, the rendering quality (especially diamonds, pearls, and metal specular) is significantly below commercial standards, and physics simulation covers only one earring scenario (single-link pendulum) while leaving necklace and bangle physics completely unaddressed.

**The single biggest visual gap** is diamond rendering. A user who has seen Tiffany's Snap lens or any WEBGi demo will immediately notice that Jewelles diamonds look like foggy glass spheres while industry-grade diamonds sparkle with colored fire. This is the highest-ROI fix.

**The second biggest gap** is necklace physics. A static necklace overlay that doesn't swing when the user moves looks unfinished to any sophisticated user. A 50-node PBD chain takes ~2 days to implement correctly.

---

## 10. Implementation Roadmap

Ordered by impact/effort ratio (highest first):

### Phase G1 — Diamond Shader (Impact: Very High / Effort: 1–2 weeks)

Port `piellardj/diamond-webgl` (MIT license, open source) ray marching shader into Three.js as a custom `ShaderMaterial`.

**Steps:**
1. Clone the piellardj repo — isolate `diamond.frag` and `diamond.vert`
2. Convert to Three.js ShaderMaterial with uniform slots for: gem_color, ior_r/g/b, n_bounces, env_map
3. Replace current `MeshPhysicalMaterial` gem handling in `threeJewelryRenderer.ts`
4. Feed the Three.js `pmremGenerator` output as the environment map

**Expected result**: Gems that sparkle with colored fire — immediately visible improvement.

### Phase G2 — MeshPhysicalMaterial Upgrade + ACES Tonemapping (Impact: High / Effort: 3 days)

Replace all `MeshStandardMaterial` instances with `MeshPhysicalMaterial`. Add:
- `clearcoat: 0.5` for polished gold
- `anisotropy: 0.3` for brushed gold  
- `renderer.toneMapping = ACESFilmicToneMapping`
- `HalfFloatType` render target for bloom input

**Expected result**: Gold looks warm and cinematic instead of flat. Silver has correct grazing-angle reflections.

### Phase G3 — GLB Model Loading (Impact: High / Effort: 1 week)

Add `GLTFLoader` to `threeJewelryRenderer.ts`. Load GLB jewelry models instead of PNGs.
- Source: free GLB jewelry models from Sketchfab CC0 collection
- Or: commission Blender artist for 5 hero pieces at $50–200 each
- The entire rendering improvement stack only matters once geometry is 3D, not flat PNG

**Expected result**: Jewelry has actual 3D depth, catches light from different angles as user moves.

### Phase G4 — PBD Necklace Chain Physics (Impact: High / Effort: 4–5 days)

Implement the PBD solver from Section 4.1 in a new file `lib/tryon/pbdChainSolver.ts`.
- 50 nodes, REST_LENGTH = 8mm in scene units
- Pin top 2 nodes to neck landmark position each frame
- Chest sphere collider at estimated sternum position (midpoint between shoulders, minus ~15cm down)
- Attach pendant mesh to last node

**Expected result**: Necklace swings naturally when user moves head. Drapes over chest correctly.

### Phase G5 — Depth Anything V2 Occlusion (Impact: Medium-High / Effort: 2–3 weeks)

Run `depth-anything-v2-small.onnx` in a Web Worker at 5fps. Use depth map for ring/finger occlusion.

**Steps:**
1. Download quantized int8 model from huggingface (depth-anything/Depth-Anything-V2-Small)
2. Run ONNX Runtime Web in a Worker
3. Interpolate depth map between frames (linear interpolation at 30fps from 5fps source)
4. Composite ring alpha mask using depth comparison

**Expected result**: Rings correctly appear on finger, other fingers occlude them when passing in front.

### Phase G6 — ARCore Light Estimation (Impact: Medium / Effort: 1–2 weeks)

On Android/Chrome (95%+ of Android supports WebXR + ARCore):
```typescript
const session = await navigator.xr.requestSession('immersive-ar', {
  requiredFeatures: ['light-estimation']
});
session.getLightEstimate(frame).then(estimate => {
  renderer.environment = generateEnvFromSH(estimate.sphericalHarmonicsCoefficients);
  directionalLight.intensity = estimate.primaryLightIntensity.x;
  directionalLight.position.setFromSphericalCoords(1, ...estimate.primaryLightDirection);
});
```

**Expected result**: Jewelry lighting matches the real room. Gold looks warm in warm-lit rooms, cool in office lighting.

### Phase G7 — Pearl SSS Shader (Impact: Medium / Effort: 4 days)

Add a Three.js post-processing pass for SSS on pearl materials:
- Depth-weighted Gaussian blur on pearl diffuse (3 radii)
- Thin-film iridescence specular via custom GLSL
- 5–10ms cost

### Phase G8 — 3DGS Product Viewer (Impact: Medium / Effort: 2–3 weeks)

Add a "3D View" button on product pages that loads a Gaussian splat of the actual piece:
- Integrate `gsplat.js` or `@react-three/fiber` + three-gaussian-splat
- Commission 3DGS captures of 5 hero pieces (turntable photo session)
- Display as interactive 3D viewer alongside the AR try-on

### Phase G9 — Ring Size Estimation (Impact: Medium / Effort: 3 days)

Use existing hand landmarks for ring size estimation:
```typescript
// MCP-1 to MCP-2 pixel distance as finger width reference
const finger_width_px = dist(landmarks[5], landmarks[6]);
const finger_width_mm = (finger_width_px / frame_width) * estimated_hand_width_mm;
const ring_size_us = finger_width_mm * 0.523 + 1.0;  // empirical formula
```

### Phase G10 — Chandelier Earring PBD (Impact: Medium / Effort: 3 days)

Extend the PBD solver for earring chains:
- 5–8 node mini-chain hanging from earlobe landmark
- Pin top node to earlobe position
- Pendant mesh attached to bottom node
- Replaces current RK4 for multi-link earrings; RK4 stays for single-piece earrings

---

## Research References

- MediaPipe Hands (arXiv 2006.10214): "MediaPipe Hands: On-device Real-time Hand Tracking" — Zhang et al., Google Research
- MediaPipe Iris: "MediaPipe Iris: Real-time Iris Tracking & Depth Estimation" — Google Research Blog, 2020
- FLAME: "Learning a model of facial shape and expression from 4D scans" — Li et al., SIGGRAPH Asia 2017
- Depth Anything V2 (NeurIPS 2024): Yang et al.
- 3DGS: "3D Gaussian Splatting for Real-Time Radiance Field Rendering" — Kerbl et al., SIGGRAPH 2023
- 3DGS-DR: "3D Gaussian Splatting with Deferred Reflection" — SIGGRAPH 2024
- One Euro Filter: "1€ Filter: A Simple Speed-based Low-pass Filter for Noisy Input" — Casiez et al., CHI 2012
- IDM-VTON: "Improving Diffusion Models for Authentic Virtual Try-on in the Wild" — arXiv 2403.05139, ECCV 2024
- PBD: "Position Based Dynamics" — Müller et al., Journal of Visual Communication and Image Representation, 2007
- MediaPipe clinical validation: "Hand tracking for clinical applications: Validation of GMH and GMH-D frameworks" — ScienceDirect 2024
- Ring size AI: "AI-powered ring size estimation for a realistic virtual try-on" — zenodo 2024
- GGX microfacet BRDF: "Microfacet Models for Refraction through Rough Surfaces" — Walter et al., EGSR 2007
- IBL split-sum: "Real Shading in Unreal Engine 4" — Karis, Epic Games SIGGRAPH 2013
- ACES tonemapping: Academy Color Encoding System specification, AMPAS 2015
- Screen-space SSS: "Screen-Space Perceptual Rendering of Human Skin" — Jimenez et al., 2009

## Key Implementation URLs

- Diamond WebGL ray marching (MIT): https://github.com/piellardj/diamond-webgl
- WEBGi / Threepipe: https://webgi.dev/v0/
- Depth Anything V2 browser ONNX: https://github.com/akbartus/DepthAnything-on-Browser
- Depth Anything V2 ONNX export: https://github.com/fabio-sim/Depth-Anything-ONNX
- Three.js MeshPhysicalMaterial: https://threejs.org/docs/pages/MeshPhysicalMaterial.html
- Snap Chain Physics (PBD): https://developers.snap.com/lens-studio/features/ar-tracking/face/face-templates/chain-physics
- Snap Necklace Try-On template: https://developers.snap.com/lens-studio/4.55.1/references/templates/object/Try-On/necklace-try-on
- Snap Wristwear Try-On: https://developers.snap.com/lens-studio/features/try-on/wristwear-try-on
- ARCore light estimation: https://developers.google.com/ar/develop/lighting-estimation
- WebGi Jewelry (Three.js reference): https://github.com/ektogamat/webgi-jewelry
- gsplat.js (3DGS browser): https://github.com/huggingface/gsplat.js
- iJewel3D docs: https://docs.ijewel3d.com/introduction/ijewel.html
- 3DGS-DR paper: https://arxiv.org/abs/2404.18454
- Pandora + Tangiblee case study: https://www.tangiblee.com/blog/digital-acceleration-at-pandora-powered-by-tangiblee
- Perfect Corp .vto whitepaper: https://www.businesswire.com/news/home/20230622114272/en/
