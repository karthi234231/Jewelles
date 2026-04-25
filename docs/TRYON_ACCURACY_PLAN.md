# Virtual Try-On Accuracy — Research & Implementation Plan

## What We Found: Why Current Placement Is Inaccurate

### 1. Earring Anchor Is Wrong
MediaPipe 478-point model has **no dedicated ear-lobe landmark**. The FACE_OVAL chain
only reaches the cheek/jaw near the ear root — not the lobe itself. The lobe hangs
below and behind landmarks 234 (right ear root) and 454 (left ear root).

**Fix**: Use the cluster average of [234, 127, 93] for right ear and [454, 323, 361]
for left ear, then add a downward Y offset = `faceHeight × 0.08–0.12` to reach the lobe.
Also pull earring size from inter-ear distance (not canvas height % which varies with camera distance).

### 2. No Temporal Smoothing — Causes Jitter
Raw landmark positions jump frame-to-frame. Production systems use EMA (Exponential
Moving Average) or One-Euro filter (which we have but may not be applying).

**Fix**: Apply EMA (α = 0.35) on the computed anchor X/Y pixel positions per earring side.

### 3. No Head-Rotation Awareness
When the user turns their head, both earrings render at full opacity on wrong positions.
The `facialTransformationMatrix` (4×4 output of FaceLandmarker) encodes actual
yaw/pitch/roll — we can fade the far-side earring when yaw > 15°.

**Fix**: Extract yaw from the transformation matrix. Reduce far-side earring alpha:
`alpha = max(0.1, 1 - (absYaw - 15°) / 60°)`.

### 4. Ring Size Doesn't Match Finger Width
Current: pixel-distance between MCP–pinkyMCP. This varies with camera distance.
MediaPipe HandLandmarker also outputs **worldLandmarks** in metric meters.

**Fix**: Use `worldLandmarks` to compute actual ring finger width in meters, then
map to pixel size via the pixel/meter ratio at the current hand distance.

### 5. Necklace Uses Guessed Shoulder Position
We extrapolate shoulders from ear landmarks + face height — this is inaccurate.
Industry standard (GemGaze paper, MirrAR) uses **MediaPipe Pose landmarks 11 + 12**
(actual shoulder positions).

**Fix**: Load `pose_landmarker_lite.task` (lightest Pose model, ~3MB). Use landmarks
11 (left shoulder) and 12 (right shoulder) for the necklace endpoints.

### 6. No Auto-Snapshot Quality Gate
Downloads/shares can capture blurry or offset frames.

**Fix**: Before snapshot, run a quality check — blur (Laplacian variance > 300),
face centering (< 15% offset from frame center), face size (20–90% of frame height),
head yaw < 20°. Only trigger snapshot when all pass. Show a 3-2-1 countdown.

---

## Implementation Plan: Session 4

### Phase A — Earring Accuracy (highest visual impact)

| Task | What | Files |
|------|------|-------|
| A1 | Fix anchor: cluster average [234,127,93] + [454,323,361] | `earringEngine.ts` |
| A2 | Lobe Y offset = faceHeight × 0.10 | `earringEngine.ts` |
| A3 | Scale from inter-ear distance (not BASE_SCALE_FACTOR) | `earringEngine.ts` |
| A4 | EMA smoothing on anchor X/Y (α = 0.35) | `earringEngine.ts` |
| A5 | Extract yaw from facialTransformationMatrix | `earringEngine.ts` |
| A6 | Fade far-side earring when abs(yaw) > 15° | `earringEngine.ts` + `renderer.ts` |

### Phase B — Necklace Accuracy

| Task | What | Files |
|------|------|-------|
| B1 | Create `usePoseLandmarks.ts` hook (pose_landmarker_lite) | new hook |
| B2 | Rewrite `necklaceEngine.ts` to use pose landmarks 11+12 | `necklaceEngine.ts` |
| B3 | Collarbone = midpoint(11,12) + upward offset proportional to neck length | `necklaceEngine.ts` |

### Phase C — Ring Accuracy

| Task | What | Files |
|------|------|-------|
| C1 | Use `worldLandmarks` for metric ring width | `ringEngine.ts` |
| C2 | Compute ring rotation from mirrored pixel coords of MCP+PIP | `ringEngine.ts` |

### Phase D — Snapshot Quality Gate

| Task | What | Files |
|------|------|-------|
| D1 | Laplacian blur detection on canvas sample | `useTryOn.ts` |
| D2 | Face centering + size + yaw checks | `useTryOn.ts` |
| D3 | 3-2-1 countdown overlay UI before auto-capture | `TryOnCamera.tsx` |
| D4 | "Best frame" badge during try-on | `TryOnCamera.tsx` |

### Phase E — Realism

| Task | What | Files |
|------|------|-------|
| E1 | Drop shadow under earring (blurred multiply composite) | `renderer.ts` |
| E2 | FaceDetector tragion keypoints as secondary ear anchor | `useFaceMesh.ts` or new hook |

---

## Key Landmark Reference

### Earring — Face Oval Chain (right side = lower x, left side = higher x in camera space)
```
Right ear root cluster: 234, 127, 93
Left ear root cluster:  454, 323, 361
Forehead top:           10  (for face height)
Chin:                   152 (for face height)
Right eye outer corner: 33  (for head tilt)
Left eye outer corner:  263 (for head tilt)
```

### FacialTransformationMatrix (4×4, column-major Float32Array, 16 elements)
```
yaw   = atan2(matrix[8],  matrix[10])   // Y-axis rotation (left-right turn)
pitch = atan2(-matrix[9], sqrt(matrix[1]^2 + matrix[5]^2))
roll  = atan2(matrix[1],  matrix[5])
```

### Necklace — Pose Landmarks
```
Left shoulder:  11
Right shoulder: 12
Left ear:        7 (cross-ref with FaceMesh)
Right ear:       8 (cross-ref with FaceMesh)
```
Model: pose_landmarker_lite.task (~3MB)
CDN: https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task

### Ring — HandLandmarker
```
WRIST:            0
RING_FINGER_MCP: 13  (ring center base)
RING_FINGER_PIP: 14  (ring center top)
PINKY_MCP:       17  (width reference)
worldLandmarks[13].x — metric X in meters
```

---

## Earring Size Formula (Research-Validated)

```ts
// Inter-ear pixel distance
const interEarDist = sqrt((lx - rx)^2 + (ly - ry)^2);

// Scale: earring height = 45% of inter-ear distance for standard drop earrings
// Adjust per style: studs = 20%, long drops = 65%, chandeliers = 80%
const earringHeight = interEarDist * 0.45;
```

## EMA Smoothing Formula

```ts
const ALPHA = 0.35; // lower = smoother but more lag
smoothed.x = ALPHA * raw.x + (1 - ALPHA) * smoothed.x;
smoothed.y = ALPHA * raw.y + (1 - ALPHA) * smoothed.y;
```

## Blur Detection (Laplacian Variance)

```ts
// Sample center 1/4 of canvas (faces usually centered)
// Compute Laplacian variance: > 300 = sharp, < 100 = blurry
// Good-frame threshold for auto-snapshot: > 250
```

---

## Open-Source References

| Repo | What to Learn |
|------|---------------|
| [AsutoshPati/ARJewelBox](https://github.com/AsutoshPati/ARJewelBox) | Full Python jewelry AR pipeline |
| [pranjaykumar926/VIRTUAL-TRY-ON](https://github.com/pranjaykumar926/VIRTUAL-TRY-ON) | YOLO + face mesh pipeline |
| [manikandtan-ck/ringAR](https://github.com/manikandtan-ck/ringAR) | Ring placement with hand matting |
| [lschmelzeisen/understanding-mediapipe-facemesh-output](https://github.com/lschmelzeisen/understanding-mediapipe-facemesh-output) | Landmark visualization |
| [jeeliz/jeelizGlassesVTOWidget](https://github.com/jeeliz/jeelizGlassesVTOWidget) | JS/WebGL face-anchored overlay architecture |

---

*Research conducted April 2026. Sources: MediaPipe official docs, Snapchat Lens Studio ear try-on guide,
GemGaze IJIRSET 2025 paper, Banuba SDK docs, MirrAR architecture analysis.*
