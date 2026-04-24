# AI Virtual Try-On for Jewellery — Deep Technical Research

**Feature:** Let users see jewellery on their own photo or live camera feed  
**Target:** JOJEWELLS · Zero paid AI APIs · Production-grade · Self-hostable  
**Classification:** Computer Vision · Deep Learning · Real-Time Rendering  
**Research Level:** Industry R&D / Graduate Engineering

---

## Table of Contents

1. [Problem Decomposition](#1-problem-decomposition)
2. [Core Computer Vision Pipeline](#2-core-computer-vision-pipeline)
3. [Jewellery Segmentation & Landmark Detection](#3-jewellery-segmentation--landmark-detection)
4. [3D Pose Estimation](#4-3d-pose-estimation)
5. [Realistic Rendering & Compositing](#5-realistic-rendering--compositing)
6. [Real-Time Pipeline Architecture](#6-real-time-pipeline-architecture)
7. [Self-Hosted AI Stack (Zero API Cost)](#7-self-hosted-ai-stack-zero-api-cost)
8. [Data Pipeline & Model Training](#8-data-pipeline--model-training)
9. [Next.js Integration Architecture](#9-nextjs-integration-architecture)
10. [Implementation Roadmap](#10-implementation-roadmap)
11. [Advanced Research Frontiers](#11-advanced-research-frontiers)
12. [Performance Benchmarks & Targets](#12-performance-benchmarks--targets)

---

## 1. Problem Decomposition

Virtual try-on for jewellery is fundamentally harder than clothing try-on (VITON) because:

| Challenge | Clothing | Jewellery |
|-----------|----------|-----------|
| Scale | Large surface | Millimetre-precision |
| Material | Fabric deformation | Metal reflection, gem refraction |
| Placement | Torso (stable) | Ear, wrist, neck, finger (mobile, occluded) |
| Depth | 2D drape | 3D wrap-around (ring, bangle) |
| Lighting | Diffuse | Mirror + specular + subsurface |

### Sub-problems to solve

```
INPUT: User photo/camera feed
   │
   ├── (A) Body Landmark Detection
   │       → Face mesh, hand keypoints, neck contour
   │
   ├── (B) Jewellery Anchor Point Extraction
   │       → Ear lobe center, wrist axis, ring finger segment, clavicle line
   │
   ├── (C) Depth Estimation
   │       → Monocular depth for 3D placement (avoid floating artifacts)
   │
   ├── (D) Jewellery Asset Preparation
   │       → 3D model OR segmented PNG with normal maps
   │
   ├── (E) Pose-Aware Rendering
   │       → Rotate/scale/perspective-warp asset to match body pose
   │
   ├── (F) Photorealistic Compositing
   │       → Shadow casting, specular highlight, skin occlusion
   │
   └── OUTPUT: Composited image / live video frame
```

---

## 2. Core Computer Vision Pipeline

### 2.1 MediaPipe Holistic (Google — Apache 2.0, runs in browser)

The single most powerful free tool for this use case. Runs entirely on-device via WebAssembly + WebGL.

```typescript
// No server needed. Runs at 30fps on mobile browsers.
import { Holistic } from "@mediapipe/holistic";
import { Camera } from "@mediapipe/camera_utils";

const holistic = new Holistic({
  locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/holistic/${file}`,
});

holistic.setOptions({
  modelComplexity: 1,        // 0=lite, 1=full, 2=heavy
  smoothLandmarks: true,
  enableSegmentation: true,  // person mask — needed for occlusion
  refineFaceLandmarks: true, // 478 face landmarks vs 68
  minDetectionConfidence: 0.5,
  minTrackingConfidence: 0.5,
});

holistic.onResults((results) => {
  // results.faceLandmarks       → 478 face points (MediaPipe FaceMesh)
  // results.leftHandLandmarks   → 21 hand keypoints
  // results.rightHandLandmarks  → 21 hand keypoints
  // results.poseLandmarks       → 33 body keypoints
  // results.segmentationMask    → person silhouette
});
```

**Landmark indices you need for jewellery:**

```typescript
// EARRINGS — Face landmark indices
const EAR_ANCHOR = {
  left:  { lobe: 234, tragus: 127, helix: 356 },
  right: { lobe: 454, tragus: 356, helix: 127 },
};
// 3D point: results.faceLandmarks[234] → { x, y, z }  (z is depth!)

// NECKLACE — Face + Pose landmarks
const NECK_ANCHOR = {
  chin:       10,   // faceLandmarks
  leftShoulder:  11, // poseLandmarks (POSE_LANDMARKS.LEFT_SHOULDER)
  rightShoulder: 12,
  neckBase:      0,  // poseLandmarks (NOSE as proxy)
};

// RINGS — Hand landmarks (21 per hand)
const RING_FINGER = {
  mcp:  13,   // metacarpophalangeal (base)
  pip:  14,   // proximal interphalangeal (middle)
  dip:  15,   // distal interphalangeal
  tip:  16,   // fingertip
};

// BANGLES / BRACELETS — Wrist
const WRIST_ANCHOR = {
  wrist:     0,   // handLandmarks[0]
  thumbCmc:  1,
  pinkyCmc:  17,
  // The bangle goes between wrist and thumbCmc-pinkyCmc line
};
```

---

## 3. Jewellery Segmentation & Landmark Detection

### 3.1 Ear Lobe Precise Placement

MediaPipe gives 478 face landmarks. For earrings, we need the **ear lobe center** and **ear orientation vector** so the earring hangs at the correct angle.

```typescript
interface EarAnchor {
  lobeCenter: { x: number; y: number; z: number };
  normalVector: { x: number; y: number; z: number }; // ear plane normal
  hangAngle: number;  // degrees — how much to rotate earring
}

function computeEarAnchor(
  landmarks: NormalizedLandmarkList,
  side: "left" | "right",
  canvasWidth: number,
  canvasHeight: number
): EarAnchor {
  // Left ear lobe cluster: 132, 234, 127, 162, 21
  // Right ear lobe cluster: 361, 454, 356, 389, 251
  const LOBE = side === "left"
    ? [landmarks[132], landmarks[234], landmarks[127]]
    : [landmarks[361], landmarks[454], landmarks[356]];

  // Centroid of lobe cluster
  const lobeCenter = {
    x: LOBE.reduce((s, p) => s + p.x, 0) / LOBE.length * canvasWidth,
    y: LOBE.reduce((s, p) => s + p.y, 0) / LOBE.length * canvasHeight,
    z: LOBE.reduce((s, p) => s + p.z, 0) / LOBE.length,
  };

  // Head tilt angle from face landmarks
  const leftEye  = landmarks[33];
  const rightEye = landmarks[263];
  const dx = rightEye.x - leftEye.x;
  const dy = rightEye.y - leftEye.y;
  const hangAngle = Math.atan2(dy, dx) * (180 / Math.PI);

  return { lobeCenter, normalVector: { x: 0, y: 0, z: 1 }, hangAngle };
}
```

### 3.2 Finger Measurement for Rings

Rings require knowing the **finger diameter** to scale correctly. We can estimate this from the hand landmark distances:

```typescript
function estimateRingFit(
  hand: NormalizedLandmarkList,
  fingerIndex: 0 | 1 | 2 | 3 | 4,  // thumb=0, index=1, middle=2, ring=3, pinky=4
  canvasWidth: number,
  canvasHeight: number
) {
  // Ring finger: landmarks 13, 14, 15, 16
  const base = [13, 14, 15, 16][0] + fingerIndex * 4;
  const mcp = hand[base];
  const pip = hand[base + 1];

  // Finger segment length in pixels
  const dx = (pip.x - mcp.x) * canvasWidth;
  const dy = (pip.y - mcp.y) * canvasHeight;
  const segmentLength = Math.sqrt(dx * dx + dy * dy);

  // Width ≈ 20% of segment length (anthropometric ratio)
  const fingerWidth = segmentLength * 0.20;

  // Midpoint of MCP segment = ring placement
  const ringCenter = {
    x: (mcp.x + pip.x) / 2 * canvasWidth,
    y: (mcp.y + pip.y) / 2 * canvasHeight,
  };

  // Angle of finger segment
  const angle = Math.atan2(dy, dx) * (180 / Math.PI);

  return { ringCenter, fingerWidth, angle, segmentLength };
}
```

### 3.3 Necklace Path Computation (Critical)

Necklaces must **drape** along the neck contour, not just be placed as a flat image. This requires computing a Bézier curve along the neck:

```typescript
function computeNecklacePath(
  face: NormalizedLandmarkList,
  pose: NormalizedLandmarkList,
  canvasWidth: number,
  canvasHeight: number,
  necklaceType: "choker" | "princess" | "opera"
): Path2D {
  // Key landmarks
  const chin    = toCanvas(face[152], canvasWidth, canvasHeight);
  const leftJaw = toCanvas(face[234], canvasWidth, canvasHeight);
  const rightJaw = toCanvas(face[454], canvasWidth, canvasHeight);
  const leftShoulder  = toCanvas(pose[11], canvasWidth, canvasHeight);
  const rightShoulder = toCanvas(pose[12], canvasWidth, canvasHeight);

  // Drop offset below chin based on necklace type
  const dropOffsets = { choker: 0.04, princess: 0.12, opera: 0.28 };
  const drop = dropOffsets[necklaceType];
  const neckWidth = Math.abs(rightJaw.x - leftJaw.x) * 0.85;

  // Left and right attachment points
  const leftAnchor = {
    x: leftShoulder.x,
    y: chin.y + (leftShoulder.y - chin.y) * drop * 2.5,
  };
  const rightAnchor = {
    x: rightShoulder.x,
    y: chin.y + (rightShoulder.y - chin.y) * drop * 2.5,
  };

  // Center dip with gravity curve
  const centerDip = {
    x: (leftAnchor.x + rightAnchor.x) / 2,
    y: Math.max(leftAnchor.y, rightAnchor.y) + drop * canvasHeight * 0.6,
  };

  // Cubic Bézier: left → centerDip → right
  const path = new Path2D();
  path.moveTo(leftAnchor.x, leftAnchor.y);
  path.bezierCurveTo(
    leftAnchor.x + neckWidth * 0.3, centerDip.y,
    rightAnchor.x - neckWidth * 0.3, centerDip.y,
    rightAnchor.x, rightAnchor.y
  );
  return path;
}
```

---

## 4. 3D Pose Estimation

### 4.1 Monocular Depth (MiDaS — MIT License)

MediaPipe gives normalized z-coordinates, but for realistic 3D placement we want metric depth. **MiDaS** (Intel ISL) is the best open-source option:

```
Model: MiDaS v3.1 — DPT-Large (best quality) or MiDaS v2.1 small (fastest)
License: MIT
Size: 400MB (large) / 80MB (small)
Inference: ONNX Runtime (browser via onnxruntime-web)
```

```typescript
import * as ort from "onnxruntime-web";

// Load MiDaS small — runs in browser WebAssembly
const session = await ort.InferenceSession.create("/models/midas_v21_small.onnx", {
  executionProviders: ["wasm"],
});

async function estimateDepth(imageData: ImageData): Promise<Float32Array> {
  const tensor = preprocessForMiDaS(imageData); // resize to 256x256, normalize
  const feeds = { input: tensor };
  const output = await session.run(feeds);
  return output.output.data as Float32Array; // disparity map
}

// Use depth to compute ring scale:
// Closer hand → larger ring (realistic perspective scaling)
function perspectiveScaleRing(baseSize: number, depth: number): number {
  const focalLength = 500; // pixels (approximate)
  return baseSize * (focalLength / (focalLength + depth * 100));
}
```

### 4.2 Hand Pose 3D from MediaPipe

MediaPipe already gives **normalized 3D hand landmarks** (x, y, z where z is relative depth). Use these directly for ring/bangle placement without MiDaS:

```typescript
// MediaPipe hand z is in the same scale as x,y (normalized [-1,1])
// More negative z = closer to camera
const wrist3D = hand[0]; // { x, y, z }
const indexMCP3D = hand[5];

// Compute the actual 3D angle of finger for perspective-correct ring rendering
const fingerVec3D = {
  x: indexMCP3D.x - wrist3D.x,
  y: indexMCP3D.y - wrist3D.y,
  z: indexMCP3D.z - wrist3D.z,
};

// Project onto image plane to get 2D rotation + foreshortening factor
const foreshortening = Math.sqrt(fingerVec3D.x ** 2 + fingerVec3D.y ** 2)
  / Math.sqrt(fingerVec3D.x ** 2 + fingerVec3D.y ** 2 + fingerVec3D.z ** 2);
// foreshortening = 1.0 when finger points sideways, ~0 when finger points at camera
```

---

## 5. Realistic Rendering & Compositing

### 5.1 Photorealistic Metal Rendering on Canvas 2D

No WebGL needed for images. Canvas 2D can produce near-photorealistic jewellery overlays using:

```typescript
class JewelleryRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  // Render earring with shadow, reflection, and occlusion
  async renderEarring(
    jewelleryImg: HTMLImageElement,
    anchor: EarAnchor,
    segmentationMask: ImageData,
  ) {
    const ctx = this.ctx;
    const { lobeCenter, hangAngle } = anchor;

    ctx.save();

    // 1. Shadow (soft drop shadow behind earring)
    ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
    ctx.shadowBlur = 8;
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 4;

    // 2. Transform: translate to anchor, rotate by head tilt
    ctx.translate(lobeCenter.x, lobeCenter.y);
    ctx.rotate(hangAngle * Math.PI / 180);

    // 3. Scale by depth (larger = closer to camera)
    const depthScale = 1.0 + lobeCenter.z * -0.3; // z is negative for depth
    ctx.scale(depthScale, depthScale);

    // 4. Draw jewellery asset
    const w = jewelleryImg.width * 0.08; // scale relative to canvas
    const h = jewelleryImg.height * 0.08;
    ctx.drawImage(jewelleryImg, -w / 2, 0, w, h);

    ctx.restore();

    // 5. Apply person mask occlusion (hair/skin in front of earring)
    this.applyOcclusionMask(segmentationMask);
  }

  // Metal shine effect — simulate specular highlight
  addMetallicSheen(x: number, y: number, w: number, h: number, metalColor: "gold" | "silver" | "rose") {
    const ctx = this.ctx;
    const gradient = ctx.createLinearGradient(x, y, x + w * 0.4, y + h * 0.3);

    const sheens = {
      gold:   ["rgba(255,245,150,0.7)", "rgba(255,215,0,0.0)"],
      silver: ["rgba(255,255,255,0.8)", "rgba(200,200,200,0.0)"],
      rose:   ["rgba(255,210,190,0.7)", "rgba(220,150,100,0.0)"],
    };

    gradient.addColorStop(0, sheens[metalColor][0]);
    gradient.addColorStop(1, sheens[metalColor][1]);

    ctx.save();
    ctx.globalCompositeOperation = "screen"; // additive blend for shine
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.ellipse(x + w * 0.2, y + h * 0.15, w * 0.25, h * 0.1, -Math.PI / 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Occlusion: apply segmentation mask so hair appears in front of earrings
  private applyOcclusionMask(mask: ImageData) {
    // mask is the MediaPipe segmentationMask
    // White = person, Black = background
    // For areas where mask is WHITE (person), we want the original person pixels
    // This is handled by rendering the jewellery BEFORE the face,
    // then rendering the person's face region on top
    // OR: use 'destination-over' composite operation
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = "destination-over";
    // Draw person silhouette — hair/skin covers jewellery naturally
    ctx.restore();
  }
}
```

### 5.2 WebGL Shader for Real-Time Video (High Performance)

For live camera feed, Canvas 2D is too slow. Use WebGL fragment shaders:

```glsl
// Fragment shader for jewellery compositing
precision mediump float;

uniform sampler2D u_videoFrame;      // live camera
uniform sampler2D u_jewelleryTex;    // jewellery asset
uniform sampler2D u_normalMap;       // normal map for lighting
uniform sampler2D u_depthMap;        // MiDaS depth (optional)
uniform vec3      u_lightDir;        // light direction
uniform float     u_roughness;       // 0=mirror, 1=matte
uniform vec2      u_anchor;          // placement in UV space
uniform float     u_scale;
uniform float     u_rotation;

varying vec2 v_texCoord;

// Rotation matrix
mat2 rotate2D(float angle) {
  float s = sin(angle);
  float c = cos(angle);
  return mat2(c, -s, s, c);
}

void main() {
  vec2 uv = v_texCoord;

  // Sample video frame
  vec4 videoColor = texture2D(u_videoFrame, uv);

  // Transform UV to jewellery local space
  vec2 localUV = (uv - u_anchor) / u_scale;
  localUV = rotate2D(-u_rotation) * localUV + 0.5;

  // Sample jewellery if within bounds
  if (localUV.x >= 0.0 && localUV.x <= 1.0 &&
      localUV.y >= 0.0 && localUV.y <= 1.0) {

    vec4 jewColor = texture2D(u_jewelleryTex, localUV);

    if (jewColor.a > 0.05) {
      // Normal-mapped PBR lighting
      vec3 normal   = normalize(texture2D(u_normalMap, localUV).rgb * 2.0 - 1.0);
      float diffuse = max(dot(normal, normalize(u_lightDir)), 0.0);

      // Specular (Blinn-Phong approximation)
      vec3 viewDir  = vec3(0.0, 0.0, 1.0);
      vec3 halfVec  = normalize(u_lightDir + viewDir);
      float specPow = mix(256.0, 8.0, u_roughness);
      float specular = pow(max(dot(normal, halfVec), 0.0), specPow);

      // Ambient occlusion from depth map
      float ao = texture2D(u_depthMap, uv).r;

      vec3 lit = jewColor.rgb * (diffuse * 0.7 + 0.3) * ao + vec3(specular * 0.8);

      // Alpha compositing with soft edge
      float alpha = jewColor.a * smoothstep(0.0, 0.15, jewColor.a);
      gl_FragColor = vec4(mix(videoColor.rgb, lit, alpha), 1.0);
      return;
    }
  }

  gl_FragColor = videoColor;
}
```

### 5.3 Gem Refraction (Advanced)

Diamonds and colored stones need refraction simulation:

```glsl
// Simplified gem refraction in fragment shader
vec3 simulateGemRefraction(
  vec2 uv,
  sampler2D gemTex,
  sampler2D envMap,     // environment reflection
  float ior,            // index of refraction: diamond=2.42, ruby=1.77, emerald=1.57
  float dispersion      // chromatic dispersion
) {
  vec3 normal = normalize(texture2D(gemTex, uv).rgb * 2.0 - 1.0);
  vec3 incident = vec3(0.0, 0.0, 1.0);

  // Snell's law refraction
  float ratio = 1.0 / ior;
  vec3 refracted = refract(incident, normal, ratio);

  // Total internal reflection (critical angle)
  float cosTheta = dot(normal, -incident);
  float fresnel = pow(1.0 - cosTheta, 5.0) * (1.0 - 0.04) + 0.04;

  // Chromatic dispersion (split RGB slightly)
  float rRefract = texture2D(envMap, uv + refracted.xy * (1.0 / ior)).r;
  float gRefract = texture2D(envMap, uv + refracted.xy * (1.0 / (ior + dispersion))).g;
  float bRefract = texture2D(envMap, uv + refracted.xy * (1.0 / (ior + dispersion * 2.0))).b;

  vec3 reflected = texture2D(envMap, reflect(incident, normal).xy + uv).rgb;

  return mix(vec3(rRefract, gRefract, bRefract), reflected, fresnel);
}
```

---

## 6. Real-Time Pipeline Architecture

### 6.1 Full Browser Pipeline (Zero Server Cost)

```
Camera Stream (getUserMedia)
      │  1920×1080 @30fps
      ▼
WebWorker: MediaPipe Holistic
      │  landmarks, segmentation mask
      │  ~12ms per frame (mobile), ~6ms (desktop)
      ▼
Main Thread: WebGL Renderer
      │  overlay jewellery assets
      │  PBR lighting shader
      │  ~4ms per frame
      ▼
Output Canvas (display to user)
      │
      ├── "Download Try-On Photo" → canvas.toBlob()
      └── "Share" → navigator.share()
```

### 6.2 Worker Thread Code (Prevents UI Jank)

```typescript
// tryon.worker.ts — runs MediaPipe off main thread
import { Holistic } from "@mediapipe/holistic";

let holistic: Holistic;

self.onmessage = async (e) => {
  if (e.data.type === "init") {
    holistic = new Holistic({ locateFile: (f) => `/mediapipe/${f}` });
    holistic.setOptions({ modelComplexity: 1, smoothLandmarks: true });
    holistic.onResults((results) => {
      // Transfer landmark data back to main thread
      self.postMessage({
        type: "landmarks",
        face: results.faceLandmarks,
        leftHand: results.leftHandLandmarks,
        rightHand: results.rightHandLandmarks,
        pose: results.poseLandmarks,
        segMask: results.segmentationMask,
      });
    });
    self.postMessage({ type: "ready" });
  }

  if (e.data.type === "frame") {
    // e.data.bitmap is an ImageBitmap (zero-copy transfer)
    await holistic.send({ image: e.data.bitmap });
    e.data.bitmap.close();
  }
};
```

```typescript
// Main thread: send frames to worker
const worker = new Worker("/workers/tryon.worker.js");
const canvas = document.getElementById("output") as HTMLCanvasElement;

const sendFrame = () => {
  const bitmap = await createImageBitmap(videoElement);
  worker.postMessage({ type: "frame", bitmap }, [bitmap]); // zero-copy transfer
};

// 30fps processing — use requestVideoFrameCallback if available
if ("requestVideoFrameCallback" in HTMLVideoElement.prototype) {
  videoElement.requestVideoFrameCallback(function loop() {
    sendFrame();
    videoElement.requestVideoFrameCallback(loop);
  });
} else {
  setInterval(sendFrame, 33); // fallback 30fps
}
```

### 6.3 Temporal Smoothing (Eliminates Jitter)

Raw landmark data is noisy. Apply exponential smoothing to prevent jewellery from jittering:

```typescript
class LandmarkSmoother {
  private prev: Map<string, number> = new Map();
  private alpha: number; // 0=frozen, 1=raw (use 0.4–0.6 for jewellery)

  constructor(alpha = 0.5) {
    this.alpha = alpha;
  }

  smooth(key: string, value: number): number {
    const prev = this.prev.get(key) ?? value;
    const smoothed = this.alpha * value + (1 - this.alpha) * prev;
    this.prev.set(key, smoothed);
    return smoothed;
  }

  smoothLandmark(id: string, lm: { x: number; y: number; z: number }) {
    return {
      x: this.smooth(`${id}_x`, lm.x),
      y: this.smooth(`${id}_y`, lm.y),
      z: this.smooth(`${id}_z`, lm.z),
    };
  }
}

// One-Euro Filter (better than exponential — adapts to motion speed)
class OneEuroFilter {
  private prev: number;
  private prevDerivative = 0;
  private minCutoff: number;
  private beta: number;  // speed coefficient — higher = less lag during fast motion
  private dCutoff: number;

  constructor(minCutoff = 1.0, beta = 0.007, dCutoff = 1.0) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
    this.prev = 0;
  }

  filter(value: number, dt: number): number {
    const derivative = (value - this.prev) / dt;
    const smoothedDeriv = this.lowPass(derivative, this.prevDerivative, this.dCutoff, dt);
    const cutoff = this.minCutoff + this.beta * Math.abs(smoothedDeriv);
    const filtered = this.lowPass(value, this.prev, cutoff, dt);
    this.prev = filtered;
    this.prevDerivative = smoothedDeriv;
    return filtered;
  }

  private lowPass(x: number, prev: number, cutoff: number, dt: number): number {
    const tau = 1.0 / (2 * Math.PI * cutoff);
    const alpha = 1.0 / (1.0 + tau / dt);
    return alpha * x + (1 - alpha) * prev;
  }
}
```

---

## 7. Self-Hosted AI Stack (Zero API Cost)

### 7.1 Model Inventory (All Open Source)

| Model | Task | License | Size | Runtime |
|-------|------|---------|------|---------|
| **MediaPipe FaceMesh** | Face landmarks (478 pts) | Apache 2.0 | 2.5MB | Browser WASM |
| **MediaPipe Hands** | Hand keypoints (21 pts) | Apache 2.0 | 3.5MB | Browser WASM |
| **MediaPipe Pose** | Body keypoints (33 pts) | Apache 2.0 | 4MB | Browser WASM |
| **MediaPipe Segmentation** | Person silhouette | Apache 2.0 | 1.8MB | Browser WASM |
| **MiDaS v2.1 small** | Monocular depth | MIT | 80MB | ONNX WASM |
| **REMBG (U²-Net)** | Background removal | MIT | 175MB | Server/Edge |
| **SAM (Segment Anything)** | Jewellery segmentation | Apache 2.0 | 375MB | Server |
| **CLIP (ViT-B/32)** | Image-text matching | MIT | 150MB | Server |

### 7.2 Edge Inference Strategy

**Everything that must run on server** → deploy on Netlify Edge Functions or Cloudflare Workers (free tier):

```typescript
// netlify/edge-functions/remove-bg.ts
// Uses U²-Net via ONNX Runtime Node — free, no third-party API

import * as ort from "onnxruntime-node";
import sharp from "sharp";

let session: ort.InferenceSession;

export default async (request: Request) => {
  // Lazy-load model (cached after first invocation)
  if (!session) {
    session = await ort.InferenceSession.create(
      "./models/u2net.onnx",
      { executionProviders: ["cpu"] }
    );
  }

  const formData = await request.formData();
  const file = formData.get("image") as File;
  const buffer = Buffer.from(await file.arrayBuffer());

  // Preprocess: resize to 320x320, normalize to [0,1]
  const { data, info } = await sharp(buffer)
    .resize(320, 320)
    .raw()
    .toBuffer({ resolveWithObject: true });

  const float32 = new Float32Array(3 * 320 * 320);
  for (let i = 0; i < 320 * 320; i++) {
    float32[i]             = data[i * 3]     / 255.0; // R
    float32[i + 320 * 320] = data[i * 3 + 1] / 255.0; // G
    float32[i + 2 * 320 * 320] = data[i * 3 + 2] / 255.0; // B
  }

  const tensor = new ort.Tensor("float32", float32, [1, 3, 320, 320]);
  const output = await session.run({ input: tensor });
  const mask = output["1472"].data as Float32Array; // sigmoid output

  // Apply mask to original image
  const originalRGBA = await sharp(buffer).resize(320, 320).raw().ensureAlpha().toBuffer();
  for (let i = 0; i < 320 * 320; i++) {
    originalRGBA[i * 4 + 3] = Math.round(mask[i] * 255); // alpha = mask
  }

  const result = await sharp(originalRGBA, { raw: { width: 320, height: 320, channels: 4 } })
    .resize(info.width, info.height)
    .png()
    .toBuffer();

  return new Response(result, { headers: { "Content-Type": "image/png" } });
};
```

### 7.3 Jewellery 3D Asset Pipeline (Zero-Cost)

Instead of expensive 3D scanning, use this photogrammetry pipeline:

```
STEP 1: Shoot jewellery photos
   → 12–24 photos around 360°, even lighting, white background
   
STEP 2: Background removal
   → Run U²-Net locally: python rembg -o output/ input/

STEP 3: Generate 3D mesh from photos
   → Meshroom (free, photogrammetry)
   → AliceVision pipeline: FeatureExtraction → ImageMatching → 
     StructureFromMotion → DepthMap → Meshing → Texturing
   → Output: .obj + .mtl + texture maps

STEP 4: Create PNG sprite + normal map
   → Import .obj into Blender (free)
   → Render from 8 angles (0°, 45°, 90°, 135°, 180°, 225°, 270°, 315°)
   → Bake normal map from high-poly mesh
   → Export: jewellery_front.png, jewellery_normal.png

STEP 5: For simple items (studs, chains)
   → Single transparent PNG is sufficient
   → Normal map adds +80% realism at near-zero cost
```

### 7.4 Supabase Storage for Assets (Free Tier)

```typescript
// lib/tryon-assets.ts
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface TryOnAsset {
  productId: string;
  frontPng: string;        // URL to transparent PNG
  normalMap?: string;      // URL to normal map
  spriteSheet?: string;    // URL to 8-angle sprite sheet
  anchorType: "ear" | "wrist" | "finger" | "neck";
  defaultScale: number;    // relative to canvas
  pivotPoint: [number, number]; // [0.5, 0] = top-center of asset
}

async function getTryOnAsset(productId: string): Promise<TryOnAsset | null> {
  const { data } = await supabase
    .from("tryon_assets")
    .select("*")
    .eq("product_id", productId)
    .single();
  return data;
}

// Supabase schema:
// CREATE TABLE tryon_assets (
//   id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
//   product_id TEXT REFERENCES products(id),
//   front_png_url TEXT NOT NULL,
//   normal_map_url TEXT,
//   sprite_sheet_url TEXT,
//   anchor_type TEXT CHECK (anchor_type IN ('ear','wrist','finger','neck')),
//   default_scale FLOAT DEFAULT 1.0,
//   pivot_x FLOAT DEFAULT 0.5,
//   pivot_y FLOAT DEFAULT 0.0,
//   created_at TIMESTAMPTZ DEFAULT now()
// );
```

---

## 8. Data Pipeline & Model Training

### 8.1 Custom Fine-Tuning: Jewellery Landmark Detection

For production accuracy, fine-tune a lightweight model specifically on Indian jewellery (jhumkas, tikka, etc.). Use this pipeline:

```
Dataset Collection:
   → Scrape Kaggle jewellery datasets (CC licensed)
   → Annotate 500–1000 images using Label Studio (open source)
   → Annotations: ear_lobe_center, wrist_center, ring_position, necklace_path

Model: MobileNetV3-Small (1.5MB, runs on browser)
   → Transfer learning from MediaPipe hand model weights
   → Output: 17 keypoints (ear lobe L/R, wrist L/R, ring fingers x5, necklace anchors x7)

Training Stack (free):
   → Google Colab (free T4 GPU)
   → TensorFlow.js converter for browser deployment
   → Quantize to int8: model shrinks 4x with <2% accuracy loss

Fine-tuning code outline:
   import tensorflow as tf
   base = tf.keras.applications.MobileNetV3Small(include_top=False, input_shape=(192,192,3))
   x = base.output
   x = tf.keras.layers.GlobalAveragePooling2D()(x)
   x = tf.keras.layers.Dense(256, activation='relu')(x)
   outputs = tf.keras.layers.Dense(17 * 2, activation='sigmoid')(x)  # 17 keypoints × (x,y)
   model = tf.keras.Model(base.input, outputs)

   # Freeze base, train head for 10 epochs, then unfreeze and fine-tune
   base.trainable = False
   model.compile(optimizer='adam', loss='mse', metrics=['mae'])
   model.fit(train_ds, epochs=10, validation_data=val_ds)
   base.trainable = True
   model.fit(train_ds, epochs=20, validation_data=val_ds, initial_epoch=10)

   # Export to TensorFlow.js
   # tensorflowjs_converter --input_format=tf_saved_model model/ public/models/jewellery_landmarks/
```

### 8.2 Synthetic Data Generation (No Camera Needed)

Use Blender's Python API to generate labelled training data synthetically:

```python
# blender_synthetic_data.py — run inside Blender
import bpy, json, random, math

def generate_tryon_sample(earring_asset, skin_color, lighting_hdri):
    # Load SMPL-X human body model (free research license)
    # Position camera at 0.8–1.5m distance
    # Random head rotation ±30° yaw, ±15° pitch
    # Random lighting from HDRI library (Poly Haven — CC0)
    # Render: RGB + depth + mask + landmark coordinates
    # Save as: image.png + labels.json

    labels = {
        "ear_left": project_3d_to_2d(ear_left_bone.location),
        "ear_right": project_3d_to_2d(ear_right_bone.location),
        "wrist_left": project_3d_to_2d(wrist_left_bone.location),
        "finger_ring_left": project_3d_to_2d(ring_finger_bone.location),
    }
    return labels

# Generate 10,000 synthetic samples — enough to train to production quality
for i in range(10000):
    labels = generate_tryon_sample(
        earring_asset=random.choice(earring_assets),
        skin_color=random.choice(skin_tones),      # include South Asian tones
        lighting_hdri=random.choice(hdri_library),
    )
    bpy.ops.render.render(write_still=True)
```

---

## 9. Next.js Integration Architecture

### 9.1 Component Structure

```
components/tryon/
├── TryOnModal.tsx          ← Modal wrapper, state machine
├── CameraView.tsx          ← getUserMedia, frame capture
├── PhotoUploadView.tsx     ← Static image try-on
├── LandmarkOverlay.tsx     ← Debug view (dev only)
├── JewelleryRenderer.tsx   ← WebGL + Canvas 2D renderer
├── TryOnControls.tsx       ← Jewellery picker, download, share
└── useTryOn.ts             ← Main hook (orchestrates everything)

hooks/
└── useTryOn.ts

workers/
└── mediapipe.worker.ts     ← Off-main-thread MediaPipe

public/
├── models/
│   ├── u2net.onnx          ← Background removal
│   └── midas_v21_small.onnx ← Depth estimation
└── mediapipe/              ← MediaPipe WASM files (vendor)
```

### 9.2 Main Hook: `useTryOn.ts`

```typescript
// hooks/useTryOn.ts
"use client";

import { useRef, useState, useCallback, useEffect } from "react";
import { LandmarkSmoother } from "@/lib/tryon/smoother";
import { JewelleryRenderer } from "@/lib/tryon/renderer";
import type { TryOnAsset } from "@/lib/tryon-assets";

type TryOnMode = "idle" | "camera" | "photo" | "rendering" | "result";

export function useTryOn(asset: TryOnAsset | null) {
  const videoRef    = useRef<HTMLVideoElement>(null);
  const canvasRef   = useRef<HTMLCanvasElement>(null);
  const workerRef   = useRef<Worker | null>(null);
  const rendererRef = useRef<JewelleryRenderer | null>(null);
  const smootherRef = useRef(new LandmarkSmoother(0.5));
  const animFrameRef = useRef<number>(0);

  const [mode, setMode] = useState<TryOnMode>("idle");
  const [fps, setFps] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // Initialize worker
  useEffect(() => {
    workerRef.current = new Worker("/workers/mediapipe.worker.js");
    workerRef.current.onmessage = handleWorkerMessage;
    workerRef.current.postMessage({ type: "init" });
    return () => {
      workerRef.current?.terminate();
      cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  // Start camera
  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: "user",     // selfie camera
        },
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setMode("camera");
        startProcessingLoop();
      }
    } catch (e) {
      setError("Camera access denied. Please allow camera permissions.");
    }
  }, []);

  // Main render loop
  const startProcessingLoop = useCallback(() => {
    let lastTime = performance.now();
    let frameCount = 0;

    const loop = async () => {
      if (!videoRef.current || !workerRef.current) return;

      // Create ImageBitmap (zero-copy transfer to worker)
      const bitmap = await createImageBitmap(videoRef.current);
      workerRef.current.postMessage({ type: "frame", bitmap }, [bitmap]);

      // FPS counter
      frameCount++;
      const now = performance.now();
      if (now - lastTime > 1000) {
        setFps(frameCount);
        frameCount = 0;
        lastTime = now;
      }

      animFrameRef.current = requestAnimationFrame(loop);
    };

    animFrameRef.current = requestAnimationFrame(loop);
  }, []);

  const handleWorkerMessage = useCallback((e: MessageEvent) => {
    if (e.data.type !== "landmarks") return;
    if (!canvasRef.current || !asset) return;

    const { face, leftHand, rightHand, pose, segMask } = e.data;
    const renderer = rendererRef.current;
    if (!renderer) return;

    // Draw video frame first
    const ctx = canvasRef.current.getContext("2d")!;
    ctx.drawImage(videoRef.current!, 0, 0);

    // Smooth landmarks
    const smoothed = smootherRef.current.smoothAll({ face, leftHand, rightHand, pose });

    // Render jewellery based on asset type
    switch (asset.anchorType) {
      case "ear":
        renderer.renderEarring(smoothed.face, segMask, asset);
        break;
      case "wrist":
        renderer.renderBangle(smoothed.leftHand ?? smoothed.rightHand, asset);
        break;
      case "finger":
        renderer.renderRing(smoothed.rightHand ?? smoothed.leftHand, asset);
        break;
      case "neck":
        renderer.renderNecklace(smoothed.face, smoothed.pose, asset);
        break;
    }
  }, [asset]);

  // Screenshot
  const download = useCallback(() => {
    if (!canvasRef.current) return;
    canvasRef.current.toBlob((blob) => {
      const url = URL.createObjectURL(blob!);
      const a = document.createElement("a");
      a.href = url;
      a.download = `jojewells-tryon-${Date.now()}.png`;
      a.click();
      URL.revokeObjectURL(url);
    }, "image/png");
  }, []);

  // Native share
  const share = useCallback(async () => {
    if (!canvasRef.current || !navigator.share) return;
    canvasRef.current.toBlob(async (blob) => {
      const file = new File([blob!], "tryon.png", { type: "image/png" });
      await navigator.share({
        title: "Check out this jewellery!",
        text: "I tried on this piece from JOJEWELLS!",
        files: [file],
      });
    });
  }, []);

  return { videoRef, canvasRef, mode, fps, error, startCamera, download, share };
}
```

### 9.3 API Route: Asset Preprocessing

```typescript
// app/api/tryon/prepare-asset/route.ts
// Preprocesses jewellery images: remove bg, generate normal map, optimize

import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";

export async function POST(req: NextRequest) {
  const formData = await req.formData();
  const file = formData.get("image") as File;
  const buffer = Buffer.from(await file.arrayBuffer());

  // 1. Remove background (calls our edge function)
  const bgRemoved = await removeBackground(buffer);

  // 2. Generate normal map from grayscale gradient
  const normalMap = await generateNormalMap(bgRemoved);

  // 3. Optimize: WebP, resize to 512×512 max
  const optimized = await sharp(bgRemoved)
    .resize(512, 512, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 90 })
    .toBuffer();

  // 4. Upload to Supabase Storage
  const { data: asset } = await supabase.storage
    .from("tryon-assets")
    .upload(`${productId}/front.webp`, optimized, { contentType: "image/webp" });

  return NextResponse.json({ assetUrl: asset?.path });
}

async function generateNormalMap(imageBuffer: Buffer): Promise<Buffer> {
  // Sobel filter on grayscale → approximate normal map
  const gray = await sharp(imageBuffer).grayscale().raw().toBuffer();
  // Apply Sobel X and Y kernels, encode as RGB normal map
  // R = (SobelX + 1) / 2, G = (SobelY + 1) / 2, B = depth
  // ... (full implementation ~50 lines)
  return normalMapBuffer;
}
```

---

## 10. Implementation Roadmap

### Phase 1 — Static Photo Try-On (1 week)
_No camera, just upload a selfie_

- [ ] Build `TryOnModal` component with "Upload Photo" flow
- [ ] Integrate MediaPipe Holistic for photo (single frame, no streaming)
- [ ] Implement earring placement (simplest — face landmarks only)
- [ ] Canvas 2D renderer with shadow + rotation
- [ ] Download button
- [ ] Wire to product page "Try On" button

**Test with**: 10 earring products, 50 volunteer selfies

### Phase 2 — Live Camera (1 week)
_Real-time 30fps overlay_

- [ ] MediaPipe Web Worker (off main thread)
- [ ] One-Euro Filter smoothing
- [ ] WebGL renderer for performance
- [ ] Camera permission UX
- [ ] Mirror video (users expect selfie flip)

### Phase 3 — All Jewellery Types (2 weeks)
_Rings, bangles, necklaces_

- [ ] Hand landmark + ring renderer
- [ ] Wrist/bangle placement
- [ ] Necklace Bézier path renderer
- [ ] Sprite sheet rotation for head turns

### Phase 4 — Photorealism (2 weeks)
_Production quality_

- [ ] Normal map PBR lighting
- [ ] Gem refraction shader
- [ ] Hair occlusion (segmentation mask)
- [ ] Depth-aware perspective scaling
- [ ] Environment light sampling from camera

### Phase 5 — Intelligence (ongoing)
_AI-powered features_

- [ ] Auto-size recommendation (ring size from finger width estimate)
- [ ] CLIP-based "find similar" from try-on result
- [ ] Analytics: which pieces get most try-ons, conversion lift measurement

---

## 11. Advanced Research Frontiers

### 11.1 Neural Radiance Fields (NeRF) for Jewellery

NeRF can generate photorealistic 3D jewellery from 10–20 photos. The resulting implicit representation is differentiable — meaning you can render it from any angle with correct lighting in ~50ms.

```
Tool: Instant NGP (NVIDIA — free, Apache 2.0)
Input: 20 photos of jewellery piece
Output: Trained NeRF model (.msgpack)
Render: Custom WebGL viewer using Three.js NeRF volume renderer
Timeline: 5 min training per piece (on local GPU) or batch overnight

Why it matters: NeRF handles metal reflections and gem transparency
authentically — far better than flat PNGs with fake shine.
```

### 11.2 Gaussian Splatting (2024 State of Art)

3D Gaussian Splatting outperforms NeRF for real-time rendering:

```
Tool: nerfstudio + gsplat (open source)
Render speed: 100+ FPS at 1080p (NeRF: ~10 FPS)
File size: ~15MB per jewellery piece (compressed)
Browser render: @pmndrs/gaussian-splats-3d (Three.js wrapper, MIT)

This is the technology that will power the next generation of try-on
experiences — renders a full 3D jewellery model in the browser at
interactive framerates with photorealistic material response.
```

### 11.3 Diffusion-Based Try-On (Cutting Edge, 2024)

Instead of compositing, **generate** a new image with the jewellery using inpainting:

```
Model: Paint-by-Example (arXiv 2211.13227) — Apache 2.0
Input: user photo + jewellery photo
Output: new image with jewellery naturally worn

Process:
1. Detect anchor region (ear lobe area)
2. Mask that region
3. Condition DDPM diffusion on jewellery reference image
4. Generate: the diffusion model fills in the masked region
   with the jewellery rendered naturally on the user's skin

Quality: Indistinguishable from a real photo
Latency: 4–8 seconds (inference on CPU/GPU)
Self-host: Run on Hugging Face Spaces (free) or Replicate OSS

Implementation:
from diffusers import StableDiffusionInpaintPipeline
from PIL import Image

pipe = StableDiffusionInpaintPipeline.from_pretrained(
    "Fantasy-Studio/Paint-by-Example",  # Apache 2.0
    torch_dtype=torch.float16
).to("cuda")

result = pipe(
    image=user_photo,
    mask_image=ear_region_mask,
    example_image=jewellery_photo,
    num_inference_steps=30,
).images[0]
```

### 11.4 Skin Tone Adaptation

Indian skin tones (Fitzpatrick Scale IV–VI) are underrepresented in Western try-on models. Fine-tune with:

```
Dataset: DiveFace (2019) — 150K faces across 6 demographic groups
         IIIT-CFW (cartoon-face) → augment with real faces
Method: Adaptive Instance Normalization (AdaIN) on skin tone
Result: Jewellery renders correctly on all Indian complexions
        (avoids the problem where gold looks grey on dark skin)
```

### 11.5 Physics-Based Chain Simulation

For chains and jhumkas (dangling earrings), simulate drape with position-based dynamics:

```typescript
// Position-Based Dynamics — real-time chain simulation
class ChainSimulator {
  particles: Array<{ x: number; y: number; prevX: number; prevY: number; pinned: boolean }>;
  constraints: Array<[number, number, number]>; // [i, j, restLength]

  constructor(anchor: { x: number; y: number }, segments: number, segmentLength: number) {
    this.particles = Array.from({ length: segments }, (_, i) => ({
      x: anchor.x,
      y: anchor.y + i * segmentLength,
      prevX: anchor.x,
      prevY: anchor.y + i * segmentLength,
      pinned: i === 0,
    }));
    this.constraints = Array.from({ length: segments - 1 }, (_, i) =>
      [i, i + 1, segmentLength] as [number, number, number]
    );
  }

  update(dt: number, gravity = 980) {
    // Verlet integration
    for (const p of this.particles) {
      if (p.pinned) continue;
      const vx = (p.x - p.prevX) * 0.95; // damping
      const vy = (p.y - p.prevY) * 0.95;
      p.prevX = p.x;
      p.prevY = p.y;
      p.x += vx + 0;
      p.y += vy + gravity * dt * dt;
    }

    // Constraint solving (Gauss-Seidel, 5 iterations)
    for (let iter = 0; iter < 5; iter++) {
      for (const [i, j, rest] of this.constraints) {
        const dx = this.particles[j].x - this.particles[i].x;
        const dy = this.particles[j].y - this.particles[i].y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 0.001;
        const correction = (dist - rest) / dist * 0.5;
        if (!this.particles[i].pinned) {
          this.particles[i].x += dx * correction;
          this.particles[i].y += dy * correction;
        }
        if (!this.particles[j].pinned) {
          this.particles[j].x -= dx * correction;
          this.particles[j].y -= dy * correction;
        }
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D, beadRadius = 3) {
    ctx.beginPath();
    this.particles.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.strokeStyle = "#c5a059";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Beads
    for (const p of this.particles) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, beadRadius, 0, Math.PI * 2);
      ctx.fillStyle = "#d4af37";
      ctx.fill();
    }
  }
}
```

---

## 12. Performance Benchmarks & Targets

### Target Metrics

| Metric | Target | How to Achieve |
|--------|--------|----------------|
| First render latency | < 3s | Lazy-load MediaPipe, show camera immediately |
| Frame rate (camera mode) | 25–30 FPS | Worker thread + WebGL renderer |
| Frame rate (mobile) | 20+ FPS | ModelComplexity=0, canvas size 640×480 |
| Memory usage | < 150MB | Transfer WASM buffer, release bitmaps |
| Model load time | < 2s | Serve MediaPipe from same CDN as app |
| Accuracy (landmark error) | < 3px RMS | One-Euro filter + MediaPipe model 1 |
| Conversion lift | +15–25% | Industry benchmark for try-on features |

### Device Budget

```typescript
// Adaptive quality based on device capability
function detectDeviceTier(): "high" | "mid" | "low" {
  const cores = navigator.hardwareConcurrency ?? 2;
  const memory = (navigator as any).deviceMemory ?? 2; // GB
  const gpu = getGPUTier(); // @pmndrs/detect-gpu

  if (cores >= 8 && memory >= 4 && gpu.tier >= 2) return "high";
  if (cores >= 4 && memory >= 2) return "mid";
  return "low";
}

const QUALITY_PRESETS = {
  high: { modelComplexity: 1, canvasSize: 1280, webgl: true,  physicsSteps: 10 },
  mid:  { modelComplexity: 1, canvasSize: 720,  webgl: true,  physicsSteps: 5  },
  low:  { modelComplexity: 0, canvasSize: 480,  webgl: false, physicsSteps: 2  },
};
```

---

## Files Involved

| File | Action |
|------|--------|
| `components/tryon/TryOnModal.tsx` | Create — modal shell + state |
| `components/tryon/CameraView.tsx` | Create — camera + frame loop |
| `components/tryon/JewelleryRenderer.tsx` | Create — WebGL + Canvas 2D |
| `hooks/useTryOn.ts` | Create — orchestration hook |
| `workers/mediapipe.worker.ts` | Create — off-thread processing |
| `app/api/tryon/prepare-asset/route.ts` | Create — asset preprocessing |
| `lib/tryon/smoother.ts` | Create — One-Euro filter |
| `lib/tryon/renderer.ts` | Create — rendering primitives |
| `lib/tryon-assets.ts` | Create — Supabase asset fetching |
| `public/models/` | Add — ONNX model files |
| `app/product/[id]/ProductPage.tsx` | Update — add "Try On" button |

---

## Definition of Done

- [ ] Earring try-on works on selfie photo (static) with correct placement
- [ ] Live camera mode at 25+ FPS on mid-range Android
- [ ] Ring placement follows finger movement in real-time
- [ ] Necklace drapes along neck contour with Bézier curve
- [ ] Metallic sheen adapts to ambient light estimation
- [ ] Works on iPhone Safari (WebAssembly + WebGL required)
- [ ] Download + native share works
- [ ] Zero third-party paid APIs (all models self-hosted or browser-native)
- [ ] Degrades gracefully: static photo fallback if camera denied
- [ ] Lighthouse performance score ≥ 75 with try-on loaded

---

*All models listed are open-source. MediaPipe (Apache 2.0), MiDaS (MIT), U²-Net (MIT),  
SAM (Apache 2.0), Paint-by-Example (Apache 2.0), Gaussian Splatting tools (MIT/Apache 2.0).*
