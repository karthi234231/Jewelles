/**
 * diamondShader.ts — GPU-accelerated diamond / gem rendering
 *
 * Implements chromatic dispersion + multi-bounce internal reflection via
 * Three.js MeshPhysicalMaterial.onBeforeCompile shader injection.
 *
 * Mathematical basis:
 *   Diamond IOR: n_r = 2.407, n_g = 2.417, n_b = 2.426 (Cauchy dispersion)
 *   Entry refraction: ray bends at air→gem interface per Snell's law
 *   Internal bounce: total-internal-reflection at gem→air interface if angle < θ_c
 *     θ_c = arcsin(1/n) ≈ 24.4° for diamond
 *   Exit refraction: chromatic spread of exit rays → "fire" (rainbow flashes)
 *   Bloom from UnrealBloomPass captures the bright exit highlights → sparkle spikes
 *
 * Usage:
 *   const mat = createDiamondMaterial(tMap, envMap);
 *   gemMesh.material = mat;
 *   // Each frame: update mat.userData.shader.uniforms.time.value += dt;
 */

import * as THREE from 'three';

// ─── IOR values per gem (Cauchy dispersion per wavelength) ───────────────────

export interface GemDispersion {
  ior_r: number;   // red channel IOR
  ior_g: number;   // green channel IOR
  ior_b: number;   // blue channel IOR
  absorb: THREE.Vector3; // Beer-Lambert absorption tint (0 = clear, 1 = fully absorbed)
  emissive: THREE.Color; // faint internal glow
  emissiveStrength: number;
}

export const GEM_DISPERSION: Record<string, GemDispersion> = {
  diamond: {
    ior_r: 2.407, ior_g: 2.417, ior_b: 2.426,
    absorb: new THREE.Vector3(0.005, 0.005, 0.005), // near-clear
    emissive: new THREE.Color(1, 1, 1),
    emissiveStrength: 0.04,
  },
  ruby: {
    ior_r: 1.762, ior_g: 1.769, ior_b: 1.779,
    absorb: new THREE.Vector3(0.01, 0.40, 0.40),  // absorb green+blue → red
    emissive: new THREE.Color(1.0, 0.05, 0.05),
    emissiveStrength: 0.08,
  },
  emerald: {
    ior_r: 1.568, ior_g: 1.574, ior_b: 1.583,
    absorb: new THREE.Vector3(0.40, 0.02, 0.40),  // absorb red+blue → green
    emissive: new THREE.Color(0.05, 1.0, 0.15),
    emissiveStrength: 0.07,
  },
  sapphire: {
    ior_r: 1.762, ior_g: 1.769, ior_b: 1.779,
    absorb: new THREE.Vector3(0.50, 0.25, 0.02),  // absorb red+green → blue
    emissive: new THREE.Color(0.05, 0.15, 1.0),
    emissiveStrength: 0.08,
  },
  pearl: {
    ior_r: 1.525, ior_g: 1.530, ior_b: 1.535,
    absorb: new THREE.Vector3(0.005, 0.010, 0.015), // slight warm absorption
    emissive: new THREE.Color(1.0, 0.95, 0.98),
    emissiveStrength: 0.12,
  },
};

// ─── Vertex shader ────────────────────────────────────────────────────────────

const VERTEX_SHADER = /* glsl */`
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vViewDir;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos     = worldPos.xyz;
    vWorldNormal  = normalize(mat3(modelMatrix) * normal);
    vViewDir      = normalize(cameraPosition - worldPos.xyz);
    gl_Position   = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// ─── Fragment shader — chromatic dispersion + multi-bounce ───────────────────
// Strategy for a flat plane (no actual gem geometry):
//   1. Compute refraction direction per RGB channel (different IOR → different angle)
//   2. Simulate one internal bounce via reflection off the "back face"
//   3. Compute exit direction and sample the environment cubemap per channel
//   4. Fresnel blend between surface reflection and transmitted light
//   5. Add Beer-Lambert tint for colored gems
//   6. Add time-animated sparkle glints from procedural hash

const FRAGMENT_SHADER = /* glsl */`
  precision highp float;

  uniform sampler2D tMap;            // PNG mask/alpha texture
  uniform samplerCube tEnv;          // Environment cube map

  uniform float ior_r;               // red IOR   (e.g. 2.407)
  uniform float ior_g;               // green IOR (e.g. 2.417)
  uniform float ior_b;               // blue IOR  (e.g. 2.426)
  uniform vec3  absorb;              // Beer-Lambert absorption per channel
  uniform vec3  emissive;            // faint internal emission
  uniform float emissiveStrength;
  uniform float envIntensity;
  uniform float time;                // animated sparkle
  uniform float alpha;               // overall opacity

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vViewDir;
  varying vec2 vUv;

  // ── Schlick Fresnel ──────────────────────────────────────────────────────
  float fresnel(float cosTheta, float n1, float n2) {
    float F0 = pow((n1 - n2) / (n1 + n2), 2.0);
    return F0 + (1.0 - F0) * pow(1.0 - cosTheta, 5.0);
  }

  // ── Procedural sparkle (hash-based directional glint) ────────────────────
  // Creates animated bright "fire" points that rotate over time.
  float sparkle(vec2 uv, float t) {
    // 4 glint positions, each drifts slowly
    float glow = 0.0;
    const int N = 6;
    for (int i = 0; i < N; i++) {
      float fi = float(i);
      vec2 seed = vec2(fi * 0.317 + 0.1, fi * 0.731 + 0.4);
      vec2 pos = fract(seed + vec2(sin(t * 0.3 + fi * 1.5), cos(t * 0.4 + fi * 2.1)) * 0.08);
      float dist = length(uv - pos);
      // Sharp peak → spike-like sparkle
      float peak = pow(max(0.0, 1.0 - dist / 0.12), 6.0);
      // 4-arm cross pattern
      float dx = abs(uv.x - pos.x);
      float dy = abs(uv.y - pos.y);
      float arm = pow(max(0.0, 1.0 - max(dx, dy * 3.0) / 0.10), 4.0)
                + pow(max(0.0, 1.0 - max(dx * 3.0, dy) / 0.10), 4.0);
      float pulse = 0.5 + 0.5 * sin(t * 2.5 + fi * 2.3);
      glow += (peak + arm * 0.5) * pulse;
    }
    return clamp(glow, 0.0, 1.0);
  }

  void main() {
    // ── Mask / alpha from PNG ──────────────────────────────────────────────
    float mask = texture2D(tMap, vUv).a;
    if (mask < 0.02) discard;

    vec3 n = normalize(vWorldNormal);
    vec3 v = normalize(vViewDir);
    float cosI = max(0.0, dot(n, v));

    // ── Chromatic refraction (entry: air → gem) ───────────────────────────
    // refract() requires |incident| = 1, IOR ratio η = n_i/n_t
    vec3 inc = -v;
    float eta_r = 1.0 / ior_r;
    float eta_g = 1.0 / ior_g;
    float eta_b = 1.0 / ior_b;

    vec3 ref_r = refract(inc, n, eta_r);
    vec3 ref_g = refract(inc, n, eta_g);
    vec3 ref_b = refract(inc, n, eta_b);

    // ── Internal bounce (back-face reflection) ────────────────────────────
    // Back face normal points opposite to front face
    vec3 back_n = -n;
    vec3 bounce_r = reflect(ref_r, back_n);
    vec3 bounce_g = reflect(ref_g, back_n);
    vec3 bounce_b = reflect(ref_b, back_n);

    // ── Exit refraction (gem → air) ───────────────────────────────────────
    // If TIR at exit, use another reflection (extra internal bounce)
    float eta_r_inv = ior_r;
    float eta_g_inv = ior_g;
    float eta_b_inv = ior_b;
    vec3 exit_r = refract(bounce_r, n, eta_r_inv);
    vec3 exit_g = refract(bounce_g, n, eta_g_inv);
    vec3 exit_b = refract(bounce_b, n, eta_b_inv);
    // Fallback for TIR (refract returns vec3(0))
    if (length(exit_r) < 0.01) exit_r = reflect(bounce_r, n);
    if (length(exit_g) < 0.01) exit_g = reflect(bounce_g, n);
    if (length(exit_b) < 0.01) exit_b = reflect(bounce_b, n);

    // ── Environment sampling per channel → chromatic dispersion ──────────
    float env_r = textureCube(tEnv, exit_r).r;
    float env_g = textureCube(tEnv, exit_g).g;
    float env_b = textureCube(tEnv, exit_b).b;
    vec3 transmitted = vec3(env_r, env_g, env_b) * envIntensity;

    // ── Beer-Lambert absorption (thicker gem = more tint) ─────────────────
    // Approximation: fixed path length, absorption per channel
    transmitted *= exp(-absorb * 2.5);

    // ── Surface reflection (Fresnel) ──────────────────────────────────────
    float F = fresnel(cosI, 1.0, ior_g); // use green IOR for Fresnel
    vec3 reflDir = reflect(inc, n);
    vec3 surfRefl = textureCube(tEnv, reflDir).rgb * envIntensity;

    // ── Combine: transmission + surface reflection ─────────────────────────
    vec3 color = mix(transmitted, surfRefl, F);

    // ── Internal emission (faint gem glow) ────────────────────────────────
    color += emissive * emissiveStrength;

    // ── Animated sparkle glints ───────────────────────────────────────────
    float sp = sparkle(vUv, time);
    // Sparkle is chromatic: tint red for red gems, white for diamonds, etc.
    vec3 sparkleColor = mix(vec3(1.0), emissive, 0.4);
    color += sparkleColor * sp * 1.8;

    // ── Output ────────────────────────────────────────────────────────────
    gl_FragColor = vec4(color, mask * alpha);
  }
`;

// ─── Factory function ─────────────────────────────────────────────────────────

/**
 * Creates a custom ShaderMaterial for gem rendering with chromatic dispersion.
 * Uses samplerCube (THREE.CubeTexture) for environment sampling.
 *
 * @param tMap     PNG texture (alpha mask only — colour is from env map)
 * @param envCube  CubeTexture from PMREMGenerator or THREE.CubeCamera
 * @param gemType  Key into GEM_DISPERSION
 */
export function createGemShaderMaterial(
  tMap: THREE.Texture,
  envCube: THREE.CubeTexture | null,
  gemType: string,
): THREE.ShaderMaterial {
  const params = GEM_DISPERSION[gemType] ?? GEM_DISPERSION.diamond;

  const uniforms: THREE.ShaderMaterial['uniforms'] = {
    tMap:             { value: tMap },
    tEnv:             { value: envCube },
    ior_r:            { value: params.ior_r },
    ior_g:            { value: params.ior_g },
    ior_b:            { value: params.ior_b },
    absorb:           { value: params.absorb.clone() },
    emissive:         { value: params.emissive.clone() },
    emissiveStrength: { value: params.emissiveStrength },
    envIntensity:     { value: 2.5 },
    time:             { value: 0.0 },
    alpha:            { value: 1.0 },
  };

  return new THREE.ShaderMaterial({
    vertexShader:   VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms,
    transparent: true,
    depthWrite:  false,
    side:        THREE.FrontSide,
  });
}

// ─── Pearl SSS material ───────────────────────────────────────────────────────
// Pearl uses MeshPhysicalMaterial with iridescence (thin-film interference)
// simulating the nacre layering of natural pearls.

const PEARL_VERTEX = /* glsl */`
  varying vec3 vWorldNormal;
  varying vec3 vViewDir;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 worldNormal = normalize(mat3(modelMatrix) * normal);
    vWorldNormal = worldNormal;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const PEARL_FRAGMENT = /* glsl */`
  precision highp float;

  uniform sampler2D tMap;
  uniform samplerCube tEnv;
  uniform float time;
  uniform float alpha;

  varying vec3 vWorldNormal;
  varying vec3 vViewDir;
  varying vec2 vUv;

  // Thin-film interference (nacre layer ≈ 380nm thick, IOR ≈ 1.6)
  vec3 thinFilmIridescence(float cosTheta) {
    const float d = 380.0;        // nacre layer thickness in nm
    const float n = 1.60;         // nacre IOR
    float phi = 2.0 * 3.14159 * 2.0 * n * d * cosTheta / 550.0; // green wavelength ref
    // Shift per channel based on wavelength (700 red, 550 green, 450 blue nm)
    float phi_r = 2.0 * 3.14159 * 2.0 * n * d * cosTheta / 700.0;
    float phi_g = phi;
    float phi_b = 2.0 * 3.14159 * 2.0 * n * d * cosTheta / 450.0;
    return vec3(
      0.5 + 0.5 * cos(phi_r),
      0.5 + 0.5 * cos(phi_g),
      0.5 + 0.5 * cos(phi_b)
    );
  }

  void main() {
    float mask = texture2D(tMap, vUv).a;
    if (mask < 0.02) discard;

    vec3 n = normalize(vWorldNormal);
    vec3 v = normalize(vViewDir);
    float cosT = max(0.0, dot(n, v));

    // Base pearl colour (warm cream-white)
    vec3 pearlBase = vec3(0.96, 0.93, 0.90);

    // Iridescence overlay
    vec3 irid = thinFilmIridescence(cosT);
    // Subtle orient (animated drift)
    irid += 0.08 * vec3(sin(time * 0.5 + vUv.x * 4.0), cos(time * 0.4 + vUv.y * 4.0), sin(time * 0.3));

    // Environment reflection for luster
    vec3 reflDir = reflect(-v, n);
    vec3 envRefl = textureCube(tEnv, reflDir).rgb * 2.0;

    // SSS approximation: wrap lighting
    float wrapped = 0.5 + 0.5 * cosT;
    vec3 sssDiff = pearlBase * wrapped;

    // Fresnel for specular
    float F0 = 0.04;
    float F = F0 + (1.0 - F0) * pow(1.0 - cosT, 5.0);

    vec3 color = sssDiff * (1.0 - F) + envRefl * F;
    color *= (pearlBase + irid * 0.3);

    gl_FragColor = vec4(color, mask * alpha);
  }
`;

export function createPearlShaderMaterial(
  tMap: THREE.Texture,
  envCube: THREE.CubeTexture | null,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader:   PEARL_VERTEX,
    fragmentShader: PEARL_FRAGMENT,
    uniforms: {
      tMap:  { value: tMap },
      tEnv:  { value: envCube },
      time:  { value: 0.0 },
      alpha: { value: 1.0 },
    },
    transparent: true,
    depthWrite:  false,
    side: THREE.FrontSide,
  });
}
