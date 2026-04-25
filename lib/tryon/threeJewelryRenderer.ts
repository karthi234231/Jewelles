/**
 * threeJewelryRenderer.ts — Phase F: Three.js WebGL PBR overlay
 *
 * Renders all active jewelry items into a hidden HTMLCanvasElement using
 * Three.js WebGL with:
 *   • Physically-Based Rendering (PBR) — MeshStandardMaterial / MeshPhysicalMaterial
 *   • Image-Based Lighting (IBL) — PMREMGenerator + RoomEnvironment (no HDRI file)
 *   • UnrealBloomPass for specular glow and gem sparkle
 *   • Orthographic camera in canvas-pixel coordinate space (1:1 mapping)
 *   • Texture cache keyed by asset URL (no redundant GPU uploads)
 *
 * ─── Coordinate convention ──────────────────────────────────────────────────
 *   OrthographicCamera(0, w, 0, h, 0.1, 100) with top=0, bottom=h:
 *     Y increases DOWNWARD — matches canvas pixel convention exactly.
 *   Placing a mesh at (px, py, 0) renders it at canvas pixel (px, py).
 *   mesh.scale = (drawW, drawH, 1) → jewelry fills drawW × drawH pixels.
 *
 * ─── Usage ──────────────────────────────────────────────────────────────────
 *   const r = new ThreeJewelryRenderer();
 *   r.resize(videoWidth, videoHeight);
 *   // each frame:
 *   r.updateLight(lightAngleDeg);
 *   r.setEarringMesh('earring_left',  url, assetId, metal, gemType, x, y, w, h, rot);
 *   r.setEarringMesh('earring_right', url, assetId, metal, gemType, x, y, w, h, rot);
 *   r.setGenericMesh('ring',          url, assetId, metal, gemType, cx, cy, w, h, rot);
 *   r.setGenericMesh('necklace',      url, assetId, metal, gemType, cx, cy, w, h, rot);
 *   r.setGenericMesh('bangle',        url, assetId, metal, gemType, cx, cy, w, h, rot);
 *   r.render(ctx2d);  // composites WebGL output onto main canvas
 *   // when item removed:
 *   r.removeJewelry('ring');
 *   // on unmount:
 *   r.dispose();
 */

import * as THREE from 'three';
import { EffectComposer }  from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass }      from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass }      from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// ─── PBR material parameters per metal ───────────────────────────────────────
// Roughness values from Filament PBR spec + empirical testing on jewelry photos.
// Metalness=1.0 for pure metal; envMapIntensity raised to compensate for
// RoomEnvironment energy loss vs a real HDRI.

interface MetalParams {
  color: number;
  metalness: number;
  roughness: number;
  envMapIntensity: number;
}

const METAL_PARAMS: Record<string, MetalParams> = {
  gold: {
    color:           0xFFD27A,  // warm amber — gold F0 (1.00, 0.86, 0.57) approximated
    metalness:       1.0,
    roughness:       0.09,
    envMapIntensity: 2.2,
  },
  silver: {
    color:           0xEEEEF8,  // near-achromatic — silver F0 (0.97, 0.96, 0.91)
    metalness:       1.0,
    roughness:       0.06,
    envMapIntensity: 2.4,
  },
  'rose-gold': {
    color:           0xFFBC90,  // warm copper blend — rose-gold F0 (0.95, 0.64, 0.54)
    metalness:       1.0,
    roughness:       0.11,
    envMapIntensity: 2.0,
  },
};
const METAL_FALLBACK = METAL_PARAMS.gold;

// ─── PBR gem parameters ───────────────────────────────────────────────────────
// MeshPhysicalMaterial: transmission + ior + thickness gives subsurface glow.

interface GemParams {
  color: number;
  roughness: number;
  transmission: number;
  ior: number;
  thickness: number;
  emissive: number;
  emissiveIntensity: number;
}

const GEM_PARAMS: Record<string, GemParams> = {
  diamond:  { color: 0xFFFFFF, roughness: 0.01, transmission: 0.92, ior: 2.42, thickness: 0.5, emissive: 0xFFFFFF, emissiveIntensity: 0.08 },
  ruby:     { color: 0xFF1A1A, roughness: 0.04, transmission: 0.72, ior: 1.77, thickness: 0.5, emissive: 0xFF2020, emissiveIntensity: 0.12 },
  emerald:  { color: 0x00CC44, roughness: 0.06, transmission: 0.68, ior: 1.58, thickness: 0.5, emissive: 0x00DD44, emissiveIntensity: 0.10 },
  sapphire: { color: 0x2255FF, roughness: 0.04, transmission: 0.70, ior: 1.77, thickness: 0.5, emissive: 0x3366FF, emissiveIntensity: 0.12 },
  pearl:    { color: 0xFFF0F8, roughness: 0.10, transmission: 0.20, ior: 1.53, thickness: 0.3, emissive: 0xFFEEFF, emissiveIntensity: 0.06 },
};

// ─── Mesh entry stored per slot ───────────────────────────────────────────────

interface MeshEntry {
  mesh:     THREE.Mesh;
  mat:      THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
  assetId:  string;
  gemMesh?: THREE.Mesh;
  gemMat?:  THREE.MeshPhysicalMaterial;
}

// ─── Main class ───────────────────────────────────────────────────────────────

export class ThreeJewelryRenderer {
  /** Hidden HTMLCanvasElement used as the WebGL rendering target. */
  readonly glCanvas: HTMLCanvasElement;

  private renderer:  THREE.WebGLRenderer;
  private scene:     THREE.Scene;
  private camera:    THREE.OrthographicCamera;
  private composer:  EffectComposer;
  private sunLight:  THREE.DirectionalLight;

  /** Texture cache: imageUrl → THREE.Texture.  GPU-resident; keyed by URL. */
  private texCache = new Map<string, THREE.Texture>();

  /** Active jewelry meshes keyed by slot ('earring_left', 'ring', etc.). */
  private meshMap = new Map<string, MeshEntry>();

  private loader = new THREE.TextureLoader();
  private envMap: THREE.Texture | null = null;

  private width  = 640;
  private height = 480;

  constructor() {
    // ── Hidden canvas (HTMLCanvasElement — NOT OffscreenCanvas) ─────────────
    // Three.js WebGLRenderer calls canvas.style, addEventListener, etc.
    // OffscreenCanvas does not support these, causing runtime errors.
    this.glCanvas = document.createElement('canvas');
    this.glCanvas.style.cssText = 'position:fixed;top:0;left:0;z-index:-9999;pointer-events:none;opacity:0;';
    document.body.appendChild(this.glCanvas);

    // ── WebGL renderer ───────────────────────────────────────────────────────
    this.renderer = new THREE.WebGLRenderer({
      canvas:    this.glCanvas,
      alpha:     true,          // transparent background — composited over video
      antialias: true,
      precision: 'highp',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping        = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled  = true;
    this.renderer.shadowMap.type     = THREE.PCFSoftShadowMap;
    // Ensure THREE outputs correct colors into the canvas.
    this.renderer.outputColorSpace   = THREE.SRGBColorSpace;

    // ── Scene + orthographic camera ──────────────────────────────────────────
    this.scene  = new THREE.Scene();
    // OrthographicCamera(left, right, top, bottom, near, far)
    // top=0, bottom=h → Y increases downward (matches canvas pixel space).
    this.camera = new THREE.OrthographicCamera(0, this.width, 0, this.height, 0.1, 1000);
    this.camera.position.set(0, 0, 100);
    this.camera.lookAt(0, 0, 0);

    // ── IBL: RoomEnvironment + PMREMGenerator ────────────────────────────────
    // RoomEnvironment provides a realistic neutral indoor environment map.
    // PMREMGenerator pre-filters it for specular IBL (no external HDRI file needed).
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    const roomEnv = new RoomEnvironment();
    this.envMap   = pmrem.fromScene(roomEnv).texture;
    pmrem.dispose();
    roomEnv.dispose();
    this.scene.environment = this.envMap;
    // No scene.background — keep transparent for video composite.

    // ── Directional key light (updated per ~30 frames from lightEstimator) ───
    this.sunLight = new THREE.DirectionalLight(0xFFEECC, 1.8);
    this.sunLight.castShadow = false; // orthographic + flat geo: no self-shadow needed
    this.scene.add(this.sunLight);

    // Soft ambient fill (prevents pure-black underside on metals).
    const ambient = new THREE.AmbientLight(0xCCDDFF, 0.4);
    this.scene.add(ambient);

    // ── Post-processing: Bloom → Output ──────────────────────────────────────
    // UnrealBloomPass adds physically-inspired glow around bright gem facets
    // and specular highlights.  threshold=0.88 means only very bright pixels bloom.
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    const bloom = new UnrealBloomPass(
      new THREE.Vector2(this.width, this.height),
      0.55,   // strength  — subtle; over-bloom destroys realism
      0.40,   // radius    — bloom spread
      0.88,   // threshold — only specular highlights + gem flares bloom
    );
    this.composer.addPass(bloom);
    this.composer.addPass(new OutputPass());

    this.renderer.setSize(this.width, this.height);
    this.composer.setSize(this.width, this.height);
  }

  // ── resize ─────────────────────────────────────────────────────────────────

  resize(w: number, h: number): void {
    if (this.width === w && this.height === h) return;
    this.width  = w;
    this.height = h;

    this.camera.right  = w;
    this.camera.bottom = h;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
  }

  // ── updateLight ────────────────────────────────────────────────────────────

  /**
   * Point the directional light toward the estimated canvas light direction.
   * angleDeg follows canvas convention: 0=right, −90=above, 315=upper-right.
   */
  updateLight(angleDeg: number): void {
    const rad = angleDeg * (Math.PI / 180);
    // Light comes FROM the direction, so negate for Three.js position convention.
    // Elevation: fixed at 30° above horizontal for a natural portrait look.
    const elevation = Math.PI / 6; // 30°
    this.sunLight.position.set(
      -Math.cos(rad) * Math.cos(elevation) * 200,
       Math.sin(rad) * Math.cos(elevation) * 200, // Y+ downward in canvas but Up in 3D
       Math.sin(elevation) * 200,
    );
  }

  // ── Texture loading ─────────────────────────────────────────────────────────

  private loadTexture(url: string): THREE.Texture {
    const cached = this.texCache.get(url);
    if (cached) return cached;

    const tex = this.loader.load(url);
    tex.colorSpace    = THREE.SRGBColorSpace;
    tex.minFilter     = THREE.LinearMipmapLinearFilter;
    tex.magFilter     = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy    = Math.min(16, this.renderer.capabilities.getMaxAnisotropy());
    this.texCache.set(url, tex);
    return tex;
  }

  // ── Material factories ─────────────────────────────────────────────────────

  private makeMetal(
    url: string,
    metal: string | null | undefined,
  ): THREE.MeshStandardMaterial {
    const p   = METAL_PARAMS[metal ?? ''] ?? METAL_FALLBACK;
    const tex = this.loadTexture(url);
    return new THREE.MeshStandardMaterial({
      map:             tex,
      color:           new THREE.Color(p.color),
      metalness:       p.metalness,
      roughness:       p.roughness,
      envMap:          this.envMap,
      envMapIntensity: p.envMapIntensity,
      transparent:     true,
      alphaTest:       0.01,
      side:            THREE.FrontSide,
    });
  }

  private makeGem(gemType: string): THREE.MeshPhysicalMaterial {
    const g = GEM_PARAMS[gemType] ?? GEM_PARAMS.diamond;
    return new THREE.MeshPhysicalMaterial({
      color:             new THREE.Color(g.color),
      metalness:         0,
      roughness:         g.roughness,
      transmission:      g.transmission,
      ior:               g.ior,
      thickness:         g.thickness,
      emissive:          new THREE.Color(g.emissive),
      emissiveIntensity: g.emissiveIntensity,
      envMap:            this.envMap,
      envMapIntensity:   3.0,
      transparent:       true,
      side:              THREE.DoubleSide,
    });
  }

  // ── PlaneGeometry mesh factory ─────────────────────────────────────────────

  private makePlane(): THREE.Mesh {
    // Unit plane — scaled to pixel size via mesh.scale each frame.
    const geo = new THREE.PlaneGeometry(1, 1);
    return new THREE.Mesh(geo);
  }

  // ── setEarringMesh ─────────────────────────────────────────────────────────

  /**
   * Create or update an earring mesh slot.
   * Position: top-left corner of the jewelry bounding rect = (imgX, imgY).
   * The earring hangs DOWN from the lobe anchor, so imgY = lobeY (top edge).
   *
   * @param slot      'earring_left' | 'earring_right'
   * @param url       Product image URL
   * @param assetId   Unique asset identifier for material cache invalidation
   * @param metal     Metal type string
   * @param gemType   Gem type string or null
   * @param cx        Earring centre X (canvas pixels)
   * @param cy        Earring centre Y (canvas pixels)  [lobe + drawH/2]
   * @param drawW     Earring rendered width (pixels)
   * @param drawH     Earring rendered height (pixels)
   * @param rotation  Rotation in radians (head-tilt + pendulum swing)
   * @param alpha     Overall opacity
   */
  setEarringMesh(
    slot: string,
    url: string,
    assetId: string,
    metal: string | null | undefined,
    gemType: string | null | undefined,
    cx: number, cy: number,
    drawW: number, drawH: number,
    rotation: number,
    alpha: number,
  ): void {
    this.upsertMesh(slot, url, assetId, metal, gemType, cx, cy, drawW, drawH, rotation, alpha);
  }

  // ── setGenericMesh ─────────────────────────────────────────────────────────

  /**
   * Create or update a generic jewelry slot (ring, bangle, necklace).
   * Centre-anchored.
   */
  setGenericMesh(
    slot: string,
    url: string,
    assetId: string,
    metal: string | null | undefined,
    gemType: string | null | undefined,
    cx: number, cy: number,
    drawW: number, drawH: number,
    rotation: number,
    alpha: number = 1,
  ): void {
    this.upsertMesh(slot, url, assetId, metal, gemType, cx, cy, drawW, drawH, rotation, alpha);
  }

  // ── Core upsert ────────────────────────────────────────────────────────────

  private upsertMesh(
    slot: string,
    url: string,
    assetId: string,
    metal: string | null | undefined,
    gemType: string | null | undefined,
    cx: number, cy: number,
    drawW: number, drawH: number,
    rotation: number,
    alpha: number,
  ): void {
    let entry = this.meshMap.get(slot);

    // ── Create or replace mesh when assetId changes ───────────────────────
    if (!entry || entry.assetId !== assetId) {
      if (entry) this.removeMeshEntry(entry);

      const mesh = this.makePlane();
      const mat  = this.makeMetal(url, metal);
      mesh.material = mat;
      this.scene.add(mesh);

      entry = { mesh, mat, assetId };

      // Gem overlay mesh: smaller plane in front (z=1), purely emissive/transmissive.
      if (gemType && GEM_PARAMS[gemType]) {
        const gemMesh = this.makePlane();
        const gemMat  = this.makeGem(gemType);
        gemMesh.material = gemMat;
        this.scene.add(gemMesh);
        entry.gemMesh = gemMesh;
        entry.gemMat  = gemMat;
      }

      this.meshMap.set(slot, entry);
    }

    // ── Update transform every frame ──────────────────────────────────────
    entry.mesh.position.set(cx, cy, 0);
    entry.mesh.scale.set(drawW, drawH, 1);
    entry.mesh.rotation.z = -rotation; // Three.js Z+ points toward camera; negate for canvas convention

    // Opacity via material.opacity (requires transparent=true, already set).
    const safeAlpha = Math.max(0, Math.min(1, alpha));
    entry.mat.opacity = safeAlpha;
    entry.mesh.visible = safeAlpha > 0.01 && drawW > 1 && drawH > 1;

    // Gem overlay: same transform, slightly in front.
    if (entry.gemMesh && entry.gemMat) {
      entry.gemMesh.position.set(cx, cy, 1);
      entry.gemMesh.scale.set(drawW * 0.55, drawH * 0.55, 1); // gem is central 55% of jewelry
      entry.gemMesh.rotation.z = -rotation;
      entry.gemMat.opacity     = safeAlpha * 0.82;
      entry.gemMesh.visible    = entry.mesh.visible;
    }
  }

  // ── removeJewelry ──────────────────────────────────────────────────────────

  removeJewelry(slot: string): void {
    const entry = this.meshMap.get(slot);
    if (!entry) return;
    this.removeMeshEntry(entry);
    this.meshMap.delete(slot);
  }

  private removeMeshEntry(entry: MeshEntry): void {
    this.scene.remove(entry.mesh);
    entry.mat.dispose();
    entry.mesh.geometry.dispose();

    if (entry.gemMesh && entry.gemMat) {
      this.scene.remove(entry.gemMesh);
      entry.gemMat.dispose();
      entry.gemMesh.geometry.dispose();
    }
  }

  // ── clearAll ───────────────────────────────────────────────────────────────

  clearAll(): void {
    for (const entry of this.meshMap.values()) this.removeMeshEntry(entry);
    this.meshMap.clear();
  }

  // ── render ─────────────────────────────────────────────────────────────────

  /**
   * Execute the Three.js render pass and composite the result onto the main
   * 2D canvas context.  Uses drawImage for a GPU→GPU blit (no CPU readback).
   *
   * @param ctx2d      The main try-on canvas rendering context.
   * @param withBloom  Run full EffectComposer (bloom) when true; bare renderer
   *                   only when false.  Bloom is expensive — throttle to every
   *                   3rd frame for a major perf gain with no visible quality loss.
   */
  render(ctx2d: CanvasRenderingContext2D, withBloom = true): void {
    if (this.meshMap.size === 0) return;

    if (withBloom) {
      this.composer.render();
    } else {
      // Bare render — skips UnrealBloomPass (5 ping-pong passes) + OutputPass.
      this.renderer.render(this.scene, this.camera);
    }

    // drawImage from WebGL canvas to 2D canvas: fast GPU blit.
    // Use 'screen' blend to merge specular highlights additively with the video.
    ctx2d.save();
    ctx2d.globalCompositeOperation = 'source-over';
    ctx2d.drawImage(this.glCanvas, 0, 0);
    ctx2d.restore();
  }

  // ── dispose ────────────────────────────────────────────────────────────────

  dispose(): void {
    this.clearAll();

    for (const tex of this.texCache.values()) tex.dispose();
    this.texCache.clear();

    if (this.envMap) { this.envMap.dispose(); this.envMap = null; }

    this.composer.dispose();
    this.renderer.dispose();

    if (this.glCanvas.parentNode) {
      this.glCanvas.parentNode.removeChild(this.glCanvas);
    }
  }
}
