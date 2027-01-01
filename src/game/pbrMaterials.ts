import * as THREE from 'three';
import type { MaterialId } from './types';

function hash2(ix: number, iy: number, period: number, seed: number): number {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  let n = x * 374761393 + y * 668265263 + seed * 1442695041;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Seamlessly tileable 2D value noise over [0..1) */
function tileNoise(u: number, v: number, freq: number, seed: number): number {
  const x = u * freq;
  const y = v * freq;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = fade(x - ix);
  const fy = fade(y - iy);
  const a = hash2(ix, iy, freq, seed);
  const b = hash2(ix + 1, iy, freq, seed);
  const c = hash2(ix, iy + 1, freq, seed);
  const d = hash2(ix + 1, iy + 1, freq, seed);
  return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
}

/** Seamlessly tileable multi-octave FBM noise */
function fbmTile(u: number, v: number, baseFreq: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = baseFreq;
  for (let i = 0; i < octaves; i++) {
    sum += tileNoise(u, v, freq, seed + i * 31) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function buildNormalTextureFromHeight(
  height: Float32Array,
  size: number,
  strength: number,
  maxAnisotropy: number,
): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;

      const tl = height[ym * size + xm];
      const t = height[ym * size + x];
      const tr = height[ym * size + xp];
      const l = height[y * size + xm];
      const r = height[y * size + xp];
      const bl = height[yp * size + xm];
      const b = height[yp * size + x];
      const br = height[yp * size + xp];

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1.0 / Math.hypot(dx, dy, dz);

      const idx = (y * size + x) * 4;
      data[idx] = clampByte((-dx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = clampByte((-dy * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = clampByte((dz * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function makeDataTex(
  data: Uint8Array,
  size: number,
  isSRGB: boolean,
  maxAnisotropy: number,
): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

interface PBRTextureTriplet {
  map: THREE.DataTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
}

function generateSurfaceMaps(id: MaterialId, size: number, maxAniso: number): PBRTextureTriplet {
  const color = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);

  let normalStrength = 2.4;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = y * size + x;
      const idx = i * 4;

      let r = 200;
      let g = 200;
      let b = 200;
      let h = 0.5;
      let rg = 0.8;

      if (id === 'travertine') {
        const n1 = fbmTile(u, v, 4, 4, 11);
        const n2 = fbmTile(u * 2, v, 8, 3, 29);
        const grain = fbmTile(u, v, 16, 2, 71);
        // Ashlar stone blocks with mortar grooves
        const row = Math.floor(v * 4);
        const stagger = (row % 2) * 0.5;
        const bx = (u * 2 + stagger) % 1;
        const by = (v * 4) % 1;
        const seam = Math.min(bx, 1 - bx) < 0.024 || Math.min(by, 1 - by) < 0.04;
        const blockTint = hash2(Math.floor(u * 2 + stagger), row, 8, 5) * 20 - 10;

        h = seam ? 0.1 : 0.5 + n1 * 0.28 + n2 * 0.14 + (grain - 0.5) * 0.09;
        const pits = grain < 0.34 ? -28 : 0;
        r = seam ? 112 : 196 + (n1 - 0.5) * 42 + blockTint + pits;
        g = seam ? 104 : 178 + (n1 - 0.5) * 38 + blockTint + pits;
        b = seam ? 90 : 148 + (n1 - 0.5) * 32 + blockTint + pits;
        // Subtle sunlit moss along lower horizontal seams
        if (!seam && by < 0.15 && n2 > 0.54) {
          const mossMix = (0.15 - by) * 5.0 * (n2 - 0.5);
          r = lerp(r, 82, mossMix);
          g = lerp(g, 118, mossMix);
          b = lerp(b, 68, mossMix);
          rg = lerp(0.84, 0.96, mossMix);
        } else {
          rg = seam ? 0.98 : 0.72 + (1 - n1) * 0.24;
        }
        normalStrength = 3.9;
      } else if (id === 'terracotta') {
        const n1 = fbmTile(u, v, 5, 4, 43);
        const n2 = fbmTile(u, v, 14, 3, 97);
        const tileX = (u * 3) % 1;
        const tileY = (v * 3) % 1;
        const groove = Math.min(tileX, 1 - tileX) < 0.036 || Math.min(tileY, 1 - tileY) < 0.036;
        h = groove ? 0.12 : 0.54 + n1 * 0.28 + (n2 - 0.5) * 0.16;
        r = groove ? 98 : 178 + (n1 - 0.5) * 44 + (n2 - 0.5) * 18;
        g = groove ? 58 : 96 + (n1 - 0.5) * 28 + (n2 - 0.5) * 14;
        b = groove ? 42 : 62 + (n1 - 0.5) * 20;
        rg = groove ? 0.96 : 0.76 + (1 - n2) * 0.18;
        normalStrength = 3.6;
      } else if (id === 'timber') {
        const plank = Math.floor(v * 5);
        const py = (v * 5) % 1;
        const seam = py < 0.045 || py > 0.955;
        const ring = Math.sin((u * 4 + fbmTile(u, v, 6, 3, 17) * 2.2) * Math.PI * 2);
        const fiber = fbmTile(u, v, 24, 2, 53);
        const pTint = hash2(plank, 3, 10, 19) * 26 - 13;
        h = seam ? 0.12 : 0.55 + ring * 0.1 + (fiber - 0.5) * 0.18;
        r = seam ? 72 : 148 + ring * 18 + pTint + (fiber - 0.5) * 20;
        g = seam ? 48 : 104 + ring * 14 + pTint * 0.75 + (fiber - 0.5) * 16;
        b = seam ? 32 : 66 + ring * 10 + pTint * 0.55 + (fiber - 0.5) * 12;
        rg = seam ? 0.95 : 0.74 + (0.5 - ring * 0.25) * 0.16;
        normalStrength = 2.8;
      } else if (id === 'copper') {
        const brushed = fbmTile(u, v, 12, 3, 61);
        const streak = fbmTile(u * 2, v * 0.5, 16, 2, 83);
        const patina = fbmTile(u, v, 5, 4, 107);
        const bx = Math.min(u, 1 - u);
        const by = Math.min(v, 1 - v);
        const rivetBorder = Math.min(bx, by) < 0.05;
        const patinaMix = patina > 0.62 ? Math.min(0.68, (patina - 0.62) * 2.2) : 0;
        h = (rivetBorder ? 0.72 : 0.5) + (streak - 0.5) * 0.12 + (brushed - 0.5) * 0.08;
        r = lerp(206 + (brushed - 0.5) * 26, 86, patinaMix);
        g = lerp(142 + (brushed - 0.5) * 22, 152, patinaMix);
        b = lerp(84 + (brushed - 0.5) * 16, 134, patinaMix);
        rg = lerp(0.28 + streak * 0.16, 0.74, patinaMix);
        normalStrength = 1.9;
      } else if (id === 'steel') {
        // Corrugated steel noise (base albedo stays bright so colorTint works cleanly!)
        const rib = Math.sin(u * Math.PI * 16);
        const chip = fbmTile(u, v, 10, 4, 131);
        const grime = fbmTile(u, v, 5, 3, 149);
        h = 0.5 + rib * 0.28 + (chip - 0.5) * 0.1;
        const base = 216 + rib * 24 + (grime - 0.5) * 26;
        const wear = chip > 0.74 ? 22 : 0;
        r = base + wear;
        g = base + wear * 0.7;
        b = base + wear * 0.5;
        rg = chip > 0.74 ? 0.34 : 0.56 + (1 - grime) * 0.22;
        normalStrength = 3.4;
      } else if (id === 'marble') {
        const warp = fbmTile(u, v, 4, 4, 163);
        const veinRaw = Math.abs(Math.sin((u * 2 + v * 1.4 + warp * 1.85) * Math.PI * 2));
        const vein = Math.pow(1 - veinRaw, 6);
        const goldFissure = Math.pow(Math.max(0, 1 - Math.abs(Math.sin((u * 3 - v + warp * 2.1) * Math.PI))), 14);
        const micro = fbmTile(u, v, 16, 2, 179);
        h = 0.55 - vein * 0.14 + (micro - 0.5) * 0.04;
        r = lerp(240 + (micro - 0.5) * 10, 154, vein * 0.7);
        g = lerp(238 + (micro - 0.5) * 10, 164, vein * 0.7);
        b = lerp(232 + (micro - 0.5) * 10, 182, vein * 0.65);
        if (goldFissure > 0.35) {
          r = lerp(r, 224, goldFissure * 0.8);
          g = lerp(g, 182, goldFissure * 0.8);
          b = lerp(b, 92, goldFissure * 0.8);
        }
        rg = 0.22 + vein * 0.24 + (1 - micro) * 0.08;
        normalStrength = 1.25;
      } else if (id === 'obsidian') {
        const n1 = fbmTile(u, v, 6, 4, 191);
        const n2 = fbmTile(u, v, 14, 3, 211);
        const goldVein = Math.pow(Math.max(0, 1 - Math.abs(Math.sin((u * 2 + v * 2 + n1 * 2.2) * Math.PI))), 18);
        h = 0.5 + (n1 - 0.5) * 0.18 + (n2 - 0.5) * 0.12;
        r = lerp(42 + n1 * 22 + n2 * 10, 222, goldVein);
        g = lerp(48 + n1 * 24 + n2 * 10, 178, goldVein);
        b = lerp(64 + n1 * 28 + n2 * 12, 88, goldVein);
        rg = lerp(0.32 + (1 - n2) * 0.2, 0.22, goldVein);
        normalStrength = 1.9;
      } else {
        // Bounce pad grip tread
        const cx = u - 0.5;
        const cy = v - 0.5;
        const dist = Math.hypot(cx, cy);
        const ring1 = Math.abs(dist - 0.36) < 0.045;
        const ring2 = Math.abs(dist - 0.2) < 0.04;
        const centerDot = dist < 0.11;
        const diamond = Math.sin((u + v) * Math.PI * 16) * Math.sin((u - v) * Math.PI * 16);
        h = ring1 || ring2 ? 0.82 : centerDot ? 0.9 : 0.45 + diamond * 0.12;
        if (centerDot || ring2) {
          r = 104;
          g = 232;
          b = 248;
          rg = 0.24;
        } else if (ring1) {
          r = 228;
          g = 178;
          b = 88;
          rg = 0.26;
        } else {
          r = 44 + diamond * 12;
          g = 58 + diamond * 12;
          b = 76 + diamond * 14;
          rg = 0.72;
        }
        normalStrength = 2.8;
      }

      height[i] = h;
      color[idx] = clampByte(r);
      color[idx + 1] = clampByte(g);
      color[idx + 2] = clampByte(b);
      color[idx + 3] = 255;

      const rByte = clampByte(rg * 255);
      rough[idx] = rByte;
      rough[idx + 1] = rByte;
      rough[idx + 2] = rByte;
      rough[idx + 3] = 255;
    }
  }

  return {
    map: makeDataTex(color, size, true, maxAniso),
    normalMap: buildNormalTextureFromHeight(height, size, normalStrength, maxAniso),
    roughnessMap: makeDataTex(rough, size, false, maxAniso),
  };
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(10, 18, 30, 0.72)');
  grad.addColorStop(0.55, 'rgba(10, 18, 30, 0.34)');
  grad.addColorStop(1, 'rgba(10, 18, 30, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export interface MaterialLibrary {
  materials: Record<MaterialId, THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial>;
  brass: THREE.MeshPhysicalMaterial;
  rockUnder: THREE.MeshStandardMaterial;
  foliage: THREE.MeshStandardMaterial;
  fabricRed: THREE.MeshStandardMaterial;
  fabricSlate: THREE.MeshStandardMaterial;
  leather: THREE.MeshStandardMaterial;
  cloud: THREE.MeshStandardMaterial;
  beaconGlow: THREE.MeshStandardMaterial;
  checkpointIdle: THREE.MeshStandardMaterial;
  checkpointActive: THREE.MeshStandardMaterial;
  crumbleWarn: THREE.MeshStandardMaterial;
  crumbleGhost: THREE.MeshBasicMaterial;
  shaderTimeUniform: { value: number };
  setLocationTheme: (shaderMode: 'clouds' | 'ember' | 'aurora') => void;
  dispose: () => void;
}

export function createMaterialLibrary(renderer: THREE.WebGLRenderer): MaterialLibrary {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const size = 256;
  const triplets: PBRTextureTriplet[] = [];
  const disposableTextures: THREE.Texture[] = [];
  const disposableMaterials: THREE.Material[] = [];
  const shaderTimeUniform = { value: 0 };

  const attachNoiseShimmer = (
    mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
    cacheKey: string,
    tintVec: string,
    speed: number,
    intensity: number,
  ) => {
    mat.customProgramCacheKey = () => cacheKey;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uNoiseTime = shaderTimeUniform;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>\nvarying vec3 vNoiseWorldPos;`,
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>\nvNoiseWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
uniform float uNoiseTime;
varying vec3 vNoiseWorldPos;
float sbHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}
float sbNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(sbHash(i), sbHash(i + vec2(1.0, 0.0)), u.x),
    mix(sbHash(i + vec2(0.0, 1.0)), sbHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
float sbN1 = sbNoise(vNoiseWorldPos.xz * 0.42 + vec2(uNoiseTime * ${speed.toFixed(2)}, -uNoiseTime * ${(speed * 0.65).toFixed(2)}));
float sbN2 = sbNoise(vNoiseWorldPos.xz * 0.95 + vec2(-uNoiseTime * ${(speed * 0.5).toFixed(2)}, uNoiseTime * ${(speed * 0.85).toFixed(2)}));
float sbMask = smoothstep(0.56, 0.94, sbN1 * 0.6 + sbN2 * 0.4);
totalEmissiveRadiance += vec3(${tintVec}) * sbMask * ${intensity.toFixed(2)};`,
        );
    };
  };

  /**
   * World-space procedural FBM macro-detail noise injected directly into Three.js PBR shaders.
   * Eliminates repetitive tiling across large platforms and adds organic weathering/roughness breakup.
   */
  const attachWorldMacroNoise = (
    mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
    cacheKey: string,
    scale: number,
    albedoAmp: number,
    roughAmp: number,
  ) => {
    mat.customProgramCacheKey = () => `${cacheKey}-fast-v3`;
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>\nvarying vec3 vMacroWorldPos;\nvarying float vMacroWorldUp;`,
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>\nvMacroWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvMacroWorldUp = normalize(mat3(modelMatrix) * objectNormal).y;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 vMacroWorldPos;
varying float vMacroWorldUp;
float mHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}
float mNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mHash(i), mHash(i + vec2(1.0, 0.0)), u.x),
    mix(mHash(i + vec2(0.0, 1.0)), mHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
vec2 mUv = vMacroWorldPos.xz * ${scale.toFixed(3)} + vec2(vMacroWorldPos.y * ${(scale * 0.52).toFixed(3)}, -vMacroWorldPos.y * ${(scale * 0.34).toFixed(3)});
float mN = mNoise(mUv) * 0.65 + mNoise(mUv * 2.4 + vec2(3.7, 1.9)) * 0.35;
float mAo = mix(0.86, 1.03, smoothstep(-0.35, 0.72, vMacroWorldUp));
diffuseColor.rgb *= (1.0 + (mN - 0.5) * ${albedoAmp.toFixed(3)}) * mAo;`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor + (mN - 0.5) * ${roughAmp.toFixed(3)}, 0.14, 1.0);`,
        );
    };
  };

  const reg = <T extends THREE.Material>(m: T): T => {
    disposableMaterials.push(m);
    return m;
  };

  const make = (id: MaterialId): THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial => {
    const t = generateSurfaceMaps(id, size, maxAniso);
    triplets.push(t);
    disposableTextures.push(t.map, t.normalMap, t.roughnessMap);

    if (id === 'marble') {
      const m = reg(
        new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          map: t.map,
          normalMap: t.normalMap,
          normalScale: new THREE.Vector2(0.75, 0.75),
          roughnessMap: t.roughnessMap,
          roughness: 1.0,
          metalness: 0.06,
          clearcoat: 0.52,
          clearcoatRoughness: 0.18,
        }),
      );
      attachNoiseShimmer(m, 'sb-marble-shimmer-v1', '0.45, 0.85, 0.98', 0.22, 0.16);
      return m;
    }

    if (id === 'obsidian') {
      const m = reg(
        new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          map: t.map,
          normalMap: t.normalMap,
          normalScale: new THREE.Vector2(0.9, 0.9),
          roughnessMap: t.roughnessMap,
          roughness: 1.0,
          metalness: 0.25,
          clearcoat: 0.45,
          clearcoatRoughness: 0.2,
        }),
      );
      attachNoiseShimmer(m, 'sb-obsidian-shimmer-v1', '0.96, 0.44, 0.14', 0.34, 0.26);
      return m;
    }

    if (id === 'copper') {
      const m = reg(
        new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          map: t.map,
          normalMap: t.normalMap,
          normalScale: new THREE.Vector2(0.9, 0.9),
          roughnessMap: t.roughnessMap,
          roughness: 1.0,
          metalness: 0.84,
          anisotropy: 0.55,
          anisotropyRotation: 0.25,
          clearcoat: 0.18,
          clearcoatRoughness: 0.3,
        }),
      );
      attachWorldMacroNoise(m, 'sb-copper-macro-v1', 0.28, 0.18, 0.22);
      return m;
    }

    if (id === 'steel') {
      const m = reg(
        new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          map: t.map,
          normalMap: t.normalMap,
          normalScale: new THREE.Vector2(1.15, 1.15),
          roughnessMap: t.roughnessMap,
          roughness: 1.0,
          metalness: 0.56,
          anisotropy: 0.35,
          anisotropyRotation: 0.0,
        }),
      );
      attachWorldMacroNoise(m, 'sb-steel-macro-v1', 0.32, 0.16, 0.2);
      return m;
    }

    if (id === 'bounce') {
      const m = reg(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: t.map,
          normalMap: t.normalMap,
          normalScale: new THREE.Vector2(1.0, 1.0),
          roughnessMap: t.roughnessMap,
          roughness: 1.0,
          metalness: 0.32,
          emissive: 0x249ec4,
          emissiveIntensity: 0.48,
        }),
      );
      attachNoiseShimmer(m, 'sb-bounce-pulse-v1', '0.32, 0.92, 1.0', 0.85, 0.55);
      return m;
    }

    const m = reg(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: t.map,
        normalMap: t.normalMap,
        normalScale: new THREE.Vector2(1.05, 1.05),
        roughnessMap: t.roughnessMap,
        roughness: 1.0,
        metalness: 0.04,
      }),
    );
    attachWorldMacroNoise(m, `sb-macro-${id}-v1`, 0.24, 0.2, 0.18);
    return m;
  };

  const materials: Record<MaterialId, THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial> = {
    travertine: make('travertine'),
    terracotta: make('terracotta'),
    timber: make('timber'),
    copper: make('copper'),
    steel: make('steel'),
    marble: make('marble'),
    obsidian: make('obsidian'),
    bounce: make('bounce'),
  };

  const brass = reg(
    new THREE.MeshPhysicalMaterial({
      color: 0xe3b457,
      roughness: 0.19,
      metalness: 0.94,
      clearcoat: 0.36,
      clearcoatRoughness: 0.16,
      anisotropy: 0.65,
      anisotropyRotation: 0.35,
    }),
  );

  const rockUnder = reg(
    new THREE.MeshStandardMaterial({
      color: 0x766e64,
      roughness: 0.94,
      metalness: 0.02,
      flatShading: true,
    }),
  );
  attachWorldMacroNoise(rockUnder, 'sb-rockunder-macro', 0.16, 0.28, 0.2);

  const foliage = reg(
    new THREE.MeshStandardMaterial({
      color: 0x568452,
      roughness: 0.86,
      metalness: 0.0,
      flatShading: true,
    }),
  );

  const fabricRed = reg(
    new THREE.MeshStandardMaterial({
      color: 0xc84b36,
      roughness: 0.84,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
  );

  const fabricSlate = reg(
    new THREE.MeshStandardMaterial({
      color: 0x273c56,
      roughness: 0.78,
      metalness: 0.08,
    }),
  );

  const leather = reg(
    new THREE.MeshStandardMaterial({
      color: 0x5c3c28,
      roughness: 0.56,
      metalness: 0.08,
    }),
  );

  const cloud = reg(
    new THREE.MeshStandardMaterial({
      color: 0xf1f3f7,
      roughness: 0.98,
      metalness: 0.0,
      emissive: 0xc8daf0,
      emissiveIntensity: 0.06,
    }),
  );

  const beaconGlow = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffd578,
      emissive: 0xffba42,
      emissiveIntensity: 1.4,
      roughness: 0.2,
      metalness: 0.3,
    }),
  );

  const checkpointIdle = reg(
    new THREE.MeshStandardMaterial({
      color: 0x5a738e,
      emissive: 0x3b6ea0,
      emissiveIntensity: 0.25,
      roughness: 0.45,
      metalness: 0.4,
    }),
  );

  const checkpointActive = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffe084,
      emissive: 0xffa833,
      emissiveIntensity: 1.25,
      roughness: 0.22,
      metalness: 0.5,
    }),
  );

  const crumbleWarn = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: materials.terracotta.map,
      normalMap: materials.terracotta.normalMap,
      roughnessMap: materials.terracotta.roughnessMap,
      roughness: 1.0,
      emissive: 0xa63c1c,
      emissiveIntensity: 0.55,
    }),
  );

  // Translucent regenerating frame so broken crumble platforms stay visibly readable (never disappear!)
  const crumbleGhost = reg(
    new THREE.MeshBasicMaterial({
      color: 0xf4a261,
      wireframe: true,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    }),
  );

  const setLocationTheme = (shaderMode: 'clouds' | 'ember' | 'aurora') => {
    if (shaderMode === 'ember') {
      rockUnder.color.setHex(0x3a2e2c);
      cloud.color.setHex(0x705348);
      cloud.emissive.setHex(0xa8431e);
      cloud.emissiveIntensity = 0.22;
      foliage.color.setHex(0x6e4b34);
    } else if (shaderMode === 'aurora') {
      rockUnder.color.setHex(0x4a6078);
      cloud.color.setHex(0xcbe8f0);
      cloud.emissive.setHex(0x368c9e);
      cloud.emissiveIntensity = 0.18;
      foliage.color.setHex(0x3b6e78);
    } else {
      rockUnder.color.setHex(0x766e64);
      cloud.color.setHex(0xf1f3f7);
      cloud.emissive.setHex(0xc8daf0);
      cloud.emissiveIntensity = 0.06;
      foliage.color.setHex(0x568452);
    }
  };

  return {
    materials,
    brass,
    rockUnder,
    foliage,
    fabricRed,
    fabricSlate,
    leather,
    cloud,
    beaconGlow,
    checkpointIdle,
    checkpointActive,
    crumbleWarn,
    crumbleGhost,
    shaderTimeUniform,
    setLocationTheme,
    dispose: () => {
      disposableTextures.forEach((t) => t.dispose());
      disposableMaterials.forEach((m) => m.dispose());
    },
  };
}
