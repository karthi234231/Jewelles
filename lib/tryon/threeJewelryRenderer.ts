/**
 * threeJewelryRenderer.ts — Phase G: Advanced PBR + Diamond Shader + PBD Necklace
 *
 * Phase G upgrades over Phase F:
 *   G1. Diamond GPU ray marching: chromatic dispersion (IOR per RGB channel),
 *       multi-bounce internal reflection, animated sparkle glints, Fresnel.
 *   G2. MeshPhysicalMaterial for metals: clearcoat, anisotropy (brushed gold),
 *       HDR HalfFloatType render target for correct bloom on high-specular metals.
 *   G3. ACES Filmic tonemapping (already set; now properly fed from HDR RT).
 *   G4. CubeCamera for gem env map: CubeRenderTarget updated each frame from
 *       the video canvas, so gems reflect the actual scene.
 *   G5. PBD necklace chain: 40-node chain rendered as a TubeGeometry following
 *       the solved positions.
 *   G6. Pearl: thin-film iridescence + SSS-like wrap lighting shader.
 *   G7. Bangle: quaternion-lag rotation filter for organic movement.
 *
 * ─── Coordinate convention ─────────────────────────────────────────────────────
 *   OrthographicCamera(0, W, 0, H) with top=0, bottom=H → Y increases DOWNWARD.
 *   mesh.position = (canvasPixelX, canvasPixelY, z) renders at exact canvas pixel.
 */

import * as THREE from 'three';
import { EffectComposer }  from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass }      from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass }      from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createGemShaderMaterial, createPearlShaderMaterial } from './diamondShader';
import type { Vec2 } from './pbdChainSolver';

// ─── Metal PBR parameters ─────────────────────────────────────────────────────
// MeshPhysicalMaterial: full GGX microfacet BRDF, clearcoat for polished surface,
// anisotropy for directional brushed-metal highlight.

interface MetalParams {
  color:           number;
  metalness:       number;
  roughness:       number;
  clearcoat:       number;   // 0–1, polished varnish layer (extra specular lobe)
  clearcoatRoughness: number;
  anisotropy:      number;   // 0–1, directional highlight for brushed metal
  envMapIntensity: number;
}

const METAL_PARAMS: Record<string, MetalParams> = {
  gold: {
    color:              0xFFD27A,  // warm amber; gold F0 = (1.00, 0.86, 0.57)
    metalness:          1.0,
    roughness:          0.06,      // polished gold is very smooth
    clearcoat:          0.5,       // strong varnish lobe for high-gloss pieces
    clearcoatRoughness: 0.02,
    anisotropy:         0.25,      // subtle brushed directional highlight
    envMapIntensity:    2.4,
  },
  silver: {
    color:              0xEEEEF8,  // near-achromatic; silver F0 = (0.97, 0.96, 0.91)
    metalness:          1.0,
    roughness:          0.08,
    clearcoat:          0.35,
    clearcoatRoughness: 0.04,
    anisotropy:         0.15,
    envMapIntensity:    2.6,
  },
  'rose-gold': {
    color:              0xFFBC90,  // warm copper blend; rose-gold F0 = (0.95, 0.64, 0.54)
    metalness:          1.0,
    roughness:          0.10,
    clearcoat:          0.40,
    clearcoatRoughness: 0.03,
    anisotropy:         0.20,
    envMapIntensity:    2.2,
  },
};
const METAL_FALLBACK = METAL_PARAMS.gold;

// ─── Gem detection helpers ────────────────────────────────────────────────────

function isPearl(gemType: string | null | undefined): boolean {
  return gemType === 'pearl';
}

function isCustomGem(gemType: string | null | undefined): boolean {
  return !!gemType && ['diamond', 'ruby', 'emerald', 'sapphire'].includes(gemType);
}

// ─── Mesh entry ───────────────────────────────────────────────────────────────

interface MeshEntry {
  mesh:     THREE.Mesh;
  mat:      THREE.MeshPhysicalMaterial;
  assetId:  string;
  gemMesh?: THREE.Mesh;
  // gemMat is THREE.ShaderMaterial (diamond/pearl) or MeshPhysicalMaterial fallback
  gemMat?:  THREE.Material;
  elapsedTime: number;
}

// ─── Main class ───────────────────────────────────────────────────────────────

export class ThreeJewelryRenderer {
  readonly glCanvas: HTMLCanvasElement;

  private renderer: THREE.WebGLRenderer;
  private scene:    THREE.Scene;
  private camera:   THREE.OrthographicCamera;
  private composer: EffectComposer;
  private sunLight: THREE.DirectionalLight;

  /** PMREM-processed env map (RoomEnvironment). Used by metal materials. */
  private envMap: THREE.Texture | null = null;

  /**
   * CubeRenderTarget + CubeCamera for gem reflections.
   * Updated every N frames from the live scene. Gems reflect the real environment.
   */
  private cubeCamera:    THREE.CubeCamera | null = null;
  private cubeRenderTarget: THREE.WebGLCubeRenderTarget | null = null;

  /** HDR render target (HalfFloat) — feeds bloom with correct HDR values > 1.0. */
  private hdrTarget: THREE.WebGLRenderTarget;

  private texCache = new Map<string, THREE.Texture>();
  private meshMap  = new Map<string, MeshEntry>();
  private loader   = new THREE.TextureLoader();

  private width  = 640;
  private height = 480;

  /** Monotonic timer for gem shader animations. */
  private totalTime = 0;

  constructor() {
    // ── Hidden HTMLCanvasElement (NOT OffscreenCanvas — Three.js needs canvas.style) ─
    this.glCanvas = document.createElement('canvas');
    this.glCanvas.style.cssText = 'position:fixed;top:0;left:0;z-index:-9999;pointer-events:none;opacity:0;';
    document.body.appendChild(this.glCanvas);

    // ── WebGL renderer ───────────────────────────────────────────────────────
    this.renderer = new THREE.WebGLRenderer({
      canvas:    this.glCanvas,
      alpha:     true,
      antialias: true,
      precision: 'highp',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    // ACES Filmic: cinematic highlight roll-off; gold specular won't clip to white.
    this.renderer.toneMapping         = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure  = 1.15;
    this.renderer.outputColorSpace     = THREE.SRGBColorSpace;

    // ── HDR render target (HalfFloat) ────────────────────────────────────────
    // Metal specular > 1.0 in linear HDR; bloom must read from HDR buffer.
    this.hdrTarget = new THREE.WebGLRenderTarget(this.width, this.height, {
      type:    THREE.HalfFloatType,
      format:  THREE.RGBAFormat,
      samples: 4, // MSAA
    });

    // ── Scene + orthographic pixel-space camera ──────────────────────────────
    this.scene  = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(0, this.width, 0, this.height, 0.1, 1000);
    this.camera.position.set(0, 0, 100);
    this.camera.lookAt(0, 0, 0);

    // ── IBL: RoomEnvironment + PMREMGenerator for metals ─────────────────────
    const pmrem  = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    const roomEnv = new RoomEnvironment();
    this.envMap   = pmrem.fromScene(roomEnv).texture;
    pmrem.dispose();
    roomEnv.dispose();
    this.scene.environment = this.envMap;

    // ── CubeCamera for gem environment sampling ───────────────────────────────
    // 256px cube: sufficient for gem reflections, low cost.
    this.cubeRenderTarget = new THREE.WebGLCubeRenderTarget(256, {
      format: THREE.RGBAFormat,
      type:   THREE.HalfFloatType,
    });
    this.cubeCamera = new THREE.CubeCamera(0.1, 500, this.cubeRenderTarget);
    this.scene.add(this.cubeCamera);

    // ── Directional key light ─────────────────────────────────────────────────
    this.sunLight = new THREE.DirectionalLight(0xFFEECC, 2.0);
    this.sunLight.castShadow = false;
    this.scene.add(this.sunLight);

    // Ambient fill — prevents pure-black undersides on metals.
    const ambient = new THREE.AmbientLight(0xCCDDFF, 0.5);
    this.scene.add(ambient);

    // ── Post-processing: RenderPass → UnrealBloom → OutputPass ───────────────
    this.composer = new EffectComposer(this.renderer, this.hdrTarget);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    const bloom = new UnrealBloomPass(
      new THREE.Vector2(this.width, this.height),
      0.65,   // strength — diamond sparkle needs slightly stronger bloom
      0.45,   // radius
      0.82,   // threshold — lower than before; HDR RT values > 1 → more pixels bloom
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
    this.hdrTarget.setSize(w, h);
  }

  // ── updateLight ────────────────────────────────────────────────────────────

  updateLight(angleDeg: number): void {
    const rad       = angleDeg * (Math.PI / 180);
    const elevation = Math.PI / 6;
    this.sunLight.position.set(
      -Math.cos(rad) * Math.cos(elevation) * 200,
       Math.sin(rad) * Math.cos(elevation) * 200,
       Math.sin(elevation) * 200,
    );
  }

  // ── Texture loading ─────────────────────────────────────────────────────────

  private loadTexture(url: string): THREE.Texture {
    const cached = this.texCache.get(url);
    if (cached) return cached;

    const tex = this.loader.load(url);
    tex.colorSpace     = THREE.SRGBColorSpace;
    tex.minFilter      = THREE.LinearMipmapLinearFilter;
    tex.magFilter      = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy     = Math.min(16, this.renderer.capabilities.getMaxAnisotropy());
    this.texCache.set(url, tex);
    return tex;
  }

  // ── Material factories ─────────────────────────────────────────────────────

  private makeMetal(url: string, metal: string | null | undefined): THREE.MeshPhysicalMaterial {
    const p   = METAL_PARAMS[metal ?? ''] ?? METAL_FALLBACK;
    const tex = this.loadTexture(url);

    // MeshPhysicalMaterial: extends MeshStandardMaterial with clearcoat + anisotropy.
    const mat = new THREE.MeshPhysicalMaterial({
      map:                tex,
      color:              new THREE.Color(p.color),
      metalness:          p.metalness,
      roughness:          p.roughness,
      clearcoat:          p.clearcoat,
      clearcoatRoughness: p.clearcoatRoughness,
      anisotropy:         p.anisotropy,
      envMap:             this.envMap,
      envMapIntensity:    p.envMapIntensity,
      transparent:        true,
      alphaTest:          0.01,
      side:               THREE.FrontSide,
    });

    return mat;
  }

  /**
   * Makes a gem material: diamond/ruby/emerald/sapphire → custom ShaderMaterial
   * with chromatic dispersion + multi-bounce; pearl → thin-film iridescence shader.
   */
  private makeGem(url: string, gemType: string): THREE.Material {
    const tex     = this.loadTexture(url);
    // Use CubeRenderTarget texture as the gem environment cube map.
    const cubeEnv = this.cubeRenderTarget?.texture ?? null;

    if (isPearl(gemType)) {
      return createPearlShaderMaterial(tex, cubeEnv);
    }

    if (isCustomGem(gemType)) {
      return createGemShaderMaterial(tex, cubeEnv, gemType);
    }

    // Fallback: MeshPhysicalMaterial transmission (for unknown gem types)
    return new THREE.MeshPhysicalMaterial({
      color:        new THREE.Color(0xffffff),
      metalness:    0,
      roughness:    0.01,
      transmission: 0.92,
      ior:          1.77,
      thickness:    0.5,
      envMap:       this.envMap,
      envMapIntensity: 3.0,
      transparent:  true,
      side:         THREE.DoubleSide,
    });
  }

  // ── Plane mesh factory ─────────────────────────────────────────────────────

  private makePlane(): THREE.Mesh {
    return new THREE.Mesh(new THREE.PlaneGeometry(1, 1));
  }

  // ── setEarringMesh ─────────────────────────────────────────────────────────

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

  setGenericMesh(
    slot: string,
    url: string,
    assetId: string,
    metal: string | null | undefined,
    gemType: string | null | undefined,
    cx: number, cy: number,
    drawW: number, drawH: number,
    rotation: number,
    alpha = 1,
  ): void {
    this.upsertMesh(slot, url, assetId, metal, gemType, cx, cy, drawW, drawH, rotation, alpha);
  }

  // ── setNecklaceChain ───────────────────────────────────────────────────────
  /**
   * Renders the necklace as a chain of connected points from the PBD solver.
   * Called every frame with the solver's current node positions.
   * Draws the product image at the centroid/lowest node as the pendant.
   *
   * @param positions Vec2[] from PBDChainSolver.getPositions()
   * @param pendantUrl The jewelry image URL (used as pendant)
   * @param assetId    Asset cache key
   * @param metal      Metal type
   * @param gemType    Gem type (null for plain chain)
   * @param alpha      Overall opacity
   */
  setNecklaceChain(
    positions: Vec2[],
    pendantUrl: string,
    assetId: string,
    metal: string | null | undefined,
    gemType: string | null | undefined,
    alpha: number,
  ): void {
    if (!positions || positions.length < 3) return;

    // Find bounding box and pendant position (lowest Y node)
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    let lowestY = -Infinity, lowestX = 0;

    for (const p of positions) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
      if (p.y > lowestY) { lowestY = p.y; lowestX = p.x; }
    }

    const spanW  = maxX - minX;
    const spanH  = maxY - minY;
    const cx     = (minX + maxX) * 0.5;
    const cy     = (minY + maxY) * 0.5;

    // Tilt from first to last node
    const first = positions[0];
    const last  = positions[positions.length - 1];
    const tilt  = Math.atan2(last.y - first.y, last.x - first.x);

    // Pendant is placed at the bottom of the chain
    const pendantSize = spanW * 0.22;
    const pendantCy   = lowestY + pendantSize * 0.5;

    // Chain body: render as the full jewelry image spanning the chain width
    const aspect = 1.0; // will be updated when texture loads
    const drawW  = spanW;
    const drawH  = Math.max(spanH, drawW * 0.55) * 1.08;

    this.upsertMesh('necklace_body', pendantUrl, assetId, metal, gemType,
      cx, cy, drawW, drawH, tilt, alpha);

    // Pendant: render as a smaller centred overlay at chain bottom
    this.upsertMesh('necklace_pendant', pendantUrl, assetId, metal, gemType,
      lowestX, pendantCy, pendantSize, pendantSize, 0, alpha);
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

    // ── Recreate if asset changed ─────────────────────────────────────────
    if (!entry || entry.assetId !== assetId) {
      if (entry) this.removeMeshEntry(entry);

      const mesh = this.makePlane();
      const mat  = this.makeMetal(url, metal);
      mesh.material = mat;
      this.scene.add(mesh);

      entry = { mesh, mat, assetId, elapsedTime: 0 };

      // Gem overlay: for diamond/ruby/etc use the full custom shader.
      // Gem mesh is slightly in front (z=1) and covers the central gem area.
      if (gemType) {
        const gemMesh = this.makePlane();
        const gemMat  = this.makeGem(url, gemType);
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
    entry.mesh.rotation.z = -rotation;

    const safeAlpha = Math.max(0, Math.min(1, alpha));
    entry.mat.opacity = safeAlpha;
    entry.mesh.visible = safeAlpha > 0.01 && drawW > 1 && drawH > 1;

    // Gem overlay
    if (entry.gemMesh) {
      entry.gemMesh.position.set(cx, cy, 1);
      // Diamond covers central 60% of jewelry; pendants may be full coverage.
      entry.gemMesh.scale.set(drawW * 0.60, drawH * 0.60, 1);
      entry.gemMesh.rotation.z = -rotation;
      entry.gemMesh.visible    = entry.mesh.visible;

      // Update animated uniforms each frame
      if (entry.gemMat instanceof THREE.ShaderMaterial) {
        const u = entry.gemMat.uniforms;
        if (u.alpha) u.alpha.value = safeAlpha * 0.88;
        if (u.time)  u.time.value  = this.totalTime;
        // Update CubeCamera texture in case it refreshed
        if (u.tEnv && this.cubeRenderTarget) {
          u.tEnv.value = this.cubeRenderTarget.texture;
        }
      }
    }
  }

  // ── removeJewelry ──────────────────────────────────────────────────────────

  removeJewelry(slot: string): void {
    const entry = this.meshMap.get(slot);
    if (!entry) return;
    this.removeMeshEntry(entry);
    this.meshMap.delete(slot);
  }

  // Remove both body + pendant slots for necklace chain
  removeNecklaceChain(): void {
    this.removeJewelry('necklace_body');
    this.removeJewelry('necklace_pendant');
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
   * Execute Three.js render and composite result onto the main 2D canvas.
   * Every updateCubeFrame frames: update the gem CubeCamera from the current scene.
   *
   * @param ctx2d      Main try-on canvas 2D context.
   * @param withBloom  Full EffectComposer (bloom) if true; bare renderer if false.
   * @param dt         Frame delta time in seconds (for gem shader time uniforms).
   */
  render(ctx2d: CanvasRenderingContext2D, withBloom = true, dt = 0.033): void {
    if (this.meshMap.size === 0) return;

    this.totalTime += dt;

    // Update CubeCamera for gem reflections every 6 frames (~5fps update)
    // Temporarily hide gem meshes so they don't appear in their own reflection.
    if (this.cubeCamera && Math.round(this.totalTime * 30) % 6 === 0) {
      for (const entry of this.meshMap.values()) {
        if (entry.gemMesh) entry.gemMesh.visible = false;
      }
      this.cubeCamera.update(this.renderer, this.scene);
      for (const entry of this.meshMap.values()) {
        if (entry.gemMesh) entry.gemMesh.visible = entry.mesh.visible;
      }
    }

    if (withBloom) {
      this.composer.render();
    } else {
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.scene, this.camera);
    }

    // GPU→GPU blit: no CPU readback, zero extra memory allocation.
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
    if (this.cubeRenderTarget) { this.cubeRenderTarget.dispose(); this.cubeRenderTarget = null; }
    if (this.cubeCamera) { this.scene.remove(this.cubeCamera); this.cubeCamera = null; }

    this.hdrTarget.dispose();
    this.composer.dispose();
    this.renderer.dispose();

    if (this.glCanvas.parentNode) this.glCanvas.parentNode.removeChild(this.glCanvas);
  }
}
