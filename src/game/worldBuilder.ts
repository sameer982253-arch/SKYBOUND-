import * as THREE from 'three';
import { createPlayerRig, type PlayerRig } from './characterBuilder';
import { buildDetailField, updateDetailField, type DetailFieldRig } from './detailInstancer';
import type { MaterialLibrary } from './pbrMaterials';
import type { LocationDef, PlatformDef, RuntimePlatformState, SkyShaderMode } from './types';

export { createPlayerRig, type PlayerRig };

export interface SkyDomeRig {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  uniforms: {
    uTopColor: { value: THREE.Color };
    uMidColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
    uTime: { value: number };
    uShaderMode: { value: number };
  };
}

export interface ShaderSeaRig {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  uniforms: {
    uTime: { value: number };
    uShaderMode: { value: number };
    uTopColor: { value: THREE.Color };
    uDeepColor: { value: THREE.Color };
    uEmissiveColor: { value: THREE.Color };
  };
}

export interface PlatformVisual {
  id: string;
  group: THREE.Group;
  lod?: THREE.LOD;
  solidGroup?: THREE.Group;
  ghostMesh?: THREE.Mesh;
  def: PlatformDef;
  mesh?: THREE.Mesh;
  bounceInner?: THREE.Mesh;
  flagCloth?: THREE.Mesh;
  beaconOrb?: THREE.Mesh;
  beaconRing?: THREE.Mesh;
  beaconRingOuter?: THREE.Mesh;
  beaconPulseRing?: THREE.Mesh;
  beaconBeam?: THREE.Mesh;
  beaconBeamMat?: THREE.MeshBasicMaterial;
  beaconPulseMat?: THREE.MeshBasicMaterial;
  astrolabeOuter?: THREE.Mesh;
  astrolabeInner?: THREE.Mesh;
  crumbleMatDefault?: THREE.Material;
  guideLine?: THREE.Mesh;
  sweeperGroup?: THREE.Group;
  windRings?: THREE.Mesh[];
  ringGateMesh?: THREE.Mesh;
  boostMat?: THREE.MeshStandardMaterial;
  blinkDefaultMat?: THREE.Material;
  conveyorBars?: THREE.Mesh[];
  geyserColumn?: THREE.Mesh;
  geyserCoreMat?: THREE.MeshBasicMaterial;
  pendulumPivot?: THREE.Group;
  seesawGroup?: THREE.Group;
  gustRibbons?: THREE.Mesh[];
  searchlightPivot?: THREE.Group;
  searchlightConeMat?: THREE.MeshBasicMaterial;
  searchlightEyeMat?: THREE.MeshStandardMaterial;
  pistonHead?: THREE.Group;
  pistonEdgeMat?: THREE.MeshStandardMaterial;
  shockwaveRing?: THREE.Mesh;
  shockwaveMat?: THREE.MeshBasicMaterial;
  lanternCagePivot?: THREE.Group;
}

export interface CloudDriftItem {
  baseX: number;
  baseY: number;
  baseZ: number;
  angle: number;
  radius: number;
  speed: number;
  sx: number;
  sy: number;
  sz: number;
  bobPhase: number;
}

export interface ParticlePool {
  mesh: THREE.InstancedMesh;
  count: number;
  spawnBurst: (
    x: number,
    y: number,
    z: number,
    count: number,
    speed: number,
    colorHex: number,
    upwardBias?: number,
    size?: number,
    life?: number,
  ) => void;
  update: (dt: number) => void;
}

export interface WorldVisuals {
  group: THREE.Group;
  sky: SkyDomeRig;
  sea: ShaderSeaRig;
  platformVisuals: Map<string, PlatformVisual>;
  cloudMesh: THREE.InstancedMesh;
  cloudItems: CloudDriftItem[];
  pennants: THREE.Mesh[];
  spinners: { obj: THREE.Object3D; speed: number; axis: 'x' | 'y' | 'z' }[];
  floaters: { obj: THREE.Object3D; baseY: number; amp: number; speed: number; phase: number }[];
  skyRings: { obj: THREE.Object3D; speed: number; bobPhase: number }[];
  particles: ParticlePool;
  detailField: DetailFieldRig;
  lastCloudSync: number;
  dispose: () => void;
}

function shaderModeToFloat(mode: SkyShaderMode): number {
  if (mode === 'ember') return 1.0;
  if (mode === 'aurora') return 2.0;
  return 0.0;
}

export function createSkyDome(shaderMode: SkyShaderMode = 'clouds'): SkyDomeRig {
  const uniforms = {
    uTopColor: { value: new THREE.Color(0x3b7ec2) },
    uMidColor: { value: new THREE.Color(0x7cb6e6) },
    uHorizonColor: { value: new THREE.Color(0xdcebf7) },
    uSunDir: { value: new THREE.Vector3(0.55, 0.62, -0.56).normalize() },
    uSunColor: { value: new THREE.Color(0xfff1d6) },
    uTime: { value: 0 },
    uShaderMode: { value: shaderModeToFloat(shaderMode) },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uTime;
      uniform float uShaderMode;
      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.52;
        mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
        for (int i = 0; i < 4; i++) {
          v += amp * noise2(p);
          p = rot * p * 2.04 + vec2(1.7, 9.2);
          amp *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, -1.0, 1.0);
        float mid = smoothstep(-0.08, 0.28, h);
        float upper = smoothstep(0.18, 0.78, h);

        vec3 col = mix(uHorizonColor, uMidColor, mid);
        col = mix(col, uTopColor, upper);

        float horizonGlow = exp(-abs(h) * 8.0);
        col = mix(col, uSunColor * 0.96, horizonGlow * 0.22);

        if (h < 0.0) {
          col = mix(col, uHorizonColor * 0.84, clamp(-h * 2.2, 0.0, 1.0));
        }

        // Animated procedural FBM noise layer matched to active biome
        if (h > -0.06) {
          float fadeH = smoothstep(-0.06, 0.16, h);
          vec2 uv = d.xz / (max(h, 0.05) + 0.22);

          if (uShaderMode < 0.5) {
            // Sunlit drifting cumulus & cirrus FBM clouds
            float c1 = fbm(uv * 1.15 + vec2(uTime * 0.018, -uTime * 0.01));
            float c2 = fbm(uv * 2.25 + vec2(-uTime * 0.012, uTime * 0.015) + c1 * 0.55);
            float cloudMask = smoothstep(0.46, 0.82, c1 * 0.65 + c2 * 0.35) * fadeH * smoothstep(0.95, 0.35, h);
            float sunRim = max(dot(d, normalize(uSunDir)), 0.0);
            vec3 cloudCol = mix(uMidColor * 1.08, vec3(1.0, 0.98, 0.94), smoothstep(0.3, 0.8, c2) + sunRim * 0.25);
            col = mix(col, cloudCol, cloudMask * 0.58);
          } else if (uShaderMode < 1.5) {
            // Volcanic swirling ash smoke backlit by molten orange horizon glow
            float s1 = fbm(uv * 1.4 + vec2(uTime * 0.025, uTime * 0.016));
            float s2 = fbm(uv * 2.6 + vec2(-uTime * 0.03, uTime * 0.022) + s1 * 0.7);
            float smoke = smoothstep(0.38, 0.86, s1 * 0.6 + s2 * 0.4) * fadeH;
            vec3 smokeCol = mix(vec3(0.16, 0.07, 0.06), vec3(0.96, 0.42, 0.14), smoothstep(0.55, 0.02, h) * (0.4 + 0.6 * s2));
            col = mix(col, smokeCol, smoke * 0.66);

            // Subtle rising ember sparks across the dark volcanic dome
            float sparkCell = hash21(floor(d.xz * 26.0 + vec2(0.0, -uTime * 1.8)));
            float spark = smoothstep(0.992, 0.999, sparkCell) * smoothstep(0.75, 0.05, h) * fadeH;
            col += vec3(1.0, 0.62, 0.2) * spark * 1.4;
          } else {
            // Polar starfield + animated FBM Aurora Borealis curtains
            float starVal = hash21(floor(d.xy * 190.0 + d.z * 97.0));
            float stars = smoothstep(0.9935, 0.999, starVal) * smoothstep(0.04, 0.45, h);
            float twinkle = 0.65 + 0.35 * sin(uTime * 3.5 + starVal * 120.0);
            col += vec3(0.84, 0.95, 1.0) * stars * twinkle;

            vec2 aUv = d.xz / (max(h, 0.08) + 0.12);
            float warp = fbm(aUv * 0.85 + vec2(uTime * 0.04, -uTime * 0.02));
            float bandA = sin(aUv.x * 2.2 + warp * 3.8 + uTime * 0.22);
            float bandB = sin(aUv.y * 1.8 - warp * 3.1 + uTime * 0.17);
            float ribbon = smoothstep(0.38, 0.92, (bandA * 0.5 + 0.5) * 0.62 + (bandB * 0.5 + 0.5) * 0.38);
            float shimmer = fbm(vec2(aUv.x * 2.5 + uTime * 0.09, h * 3.4 - uTime * 0.14));
            float auroraMask = ribbon * smoothstep(0.02, 0.2, h) * smoothstep(0.88, 0.28, h) * (0.55 + 0.55 * shimmer);
            vec3 auroraCol = mix(vec3(0.16, 0.96, 0.72), vec3(0.32, 0.72, 1.0), smoothstep(0.12, 0.56, h + warp * 0.2));
            col += auroraCol * auroraMask * 0.92;
          }
        }

        // Crisp sun/moon disc & scatter halo
        float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunColor * pow(sunAmt, 7.0) * (uShaderMode > 1.5 ? 0.14 : 0.26);
        col += uSunColor * pow(sunAmt, 160.0) * (uShaderMode > 1.5 ? 0.65 : 0.9);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const geo = new THREE.SphereGeometry(520, 28, 18);
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  return { mesh, material, uniforms };
}

export function createShaderSeaPlane(location: LocationDef): ShaderSeaRig {
  const uniforms = {
    uTime: { value: 0 },
    uShaderMode: { value: shaderModeToFloat(location.shaderMode) },
    uTopColor: { value: new THREE.Color(location.seaTopColor) },
    uDeepColor: { value: new THREE.Color(location.seaDeepColor) },
    uEmissiveColor: { value: new THREE.Color(location.seaEmissiveColor) },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: false,
    depthWrite: true,
    vertexShader: `
      varying vec2 vWorldXZ;
      varying float vDist;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldXZ = worldPos.xz;
        vDist = length(worldPos.xz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uShaderMode;
      uniform vec3 uTopColor;
      uniform vec3 uDeepColor;
      uniform vec3 uEmissiveColor;
      varying vec2 vWorldXZ;
      varying float vDist;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.56);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise2(p);
          p = p * 2.02 + vec2(3.1, 1.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 p = vWorldXZ * 0.048;
        float n1 = fbm(p + vec2(uTime * 0.065, uTime * 0.032));
        float n2 = fbm(p * 2.15 + vec2(-uTime * 0.045, uTime * 0.055) + n1 * 1.15);
        vec3 col;

        if (uShaderMode < 0.5) {
          // Billowing sunlit cloud sea with stronger shadow depth
          float billow = smoothstep(0.24, 0.76, n1 * 0.55 + n2 * 0.45);
          col = mix(uDeepColor * 0.9, uTopColor * 1.04, billow);
          col += uEmissiveColor * smoothstep(0.62, 0.95, n2) * 0.25;
        } else if (uShaderMode < 1.5) {
          // Vivid molten magma ocean with glowing fissure lava veins
          float ridge = 1.0 - abs(n2 * 2.0 - 1.0);
          float crack = smoothstep(0.46, 0.9, ridge * 0.72 + n1 * 0.38);
          col = mix(uDeepColor * 0.7, uEmissiveColor * 1.15, crack);
          col = mix(col, uTopColor * 1.25, smoothstep(0.76, 0.95, crack));
        } else {
          // Glacial aurora mirror sea with bright flowing emerald-cyan ribbons
          float wave = smoothstep(0.26, 0.78, n1 * 0.5 + n2 * 0.5);
          float sheen = smoothstep(0.58, 0.88, 1.0 - abs(n1 * 2.0 - 1.0));
          col = mix(uDeepColor * 0.82, uEmissiveColor * 1.1, wave * 0.82);
          col += uTopColor * sheen * 0.55;
        }

        // Smooth radial horizon fade blending cleanly into sky color
        float edge = smoothstep(140.0, 340.0, vDist);
        vec3 horizonBlend = uShaderMode < 0.5 ? vec3(0.84, 0.90, 0.96) : (uShaderMode < 1.5 ? vec3(0.55, 0.24, 0.14) : vec3(0.18, 0.38, 0.52));
        col = mix(col, horizonBlend, edge);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const geo = new THREE.PlaneGeometry(760, 760, 1, 1);
  const mesh = new THREE.Mesh(geo, material);
  mesh.rotation.x = -Math.PI * 0.5;
  mesh.position.y = -18.5;
  mesh.frustumCulled = false;
  return { mesh, material, uniforms };
}

// Player rig is built in ./characterBuilder and re-exported above.

function makeScaledMaterial(
  base: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  w: number,
  d: number,
  tintHex?: number,
  cache?: Map<string, THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial>,
): THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial {
  const rx = Math.max(1, Math.round(w / 3.2));
  const ry = Math.max(1, Math.round(d / 3.2));
  const key = `${base.uuid}|${rx}|${ry}|${tintHex ?? 'none'}`;
  if (cache) {
    const hit = cache.get(key);
    if (hit) return hit;
  }
  const m = base.clone();
  if (m.map) {
    m.map = m.map.clone();
    m.map.repeat.set(rx, ry);
    m.map.needsUpdate = true;
  }
  if (m.normalMap) {
    m.normalMap = m.normalMap.clone();
    m.normalMap.repeat.set(rx, ry);
    m.normalMap.needsUpdate = true;
  }
  if (m.roughnessMap) {
    m.roughnessMap = m.roughnessMap.clone();
    m.roughnessMap.repeat.set(rx, ry);
    m.roughnessMap.needsUpdate = true;
  }
  if (tintHex !== undefined) {
    m.color.setHex(tintHex);
  }
  if (cache) cache.set(key, m);
  return m;
}

function addDecor(
  group: THREE.Group,
  def: PlatformDef,
  mats: MaterialLibrary,
  pennants: THREE.Mesh[],
  extraRef: Partial<PlatformVisual>,
  shaderMode: LocationDef['shaderMode'] = 'clouds',
): void {
  const hw = def.w * 0.5;
  const hd = def.d * 0.5;

  if (def.decor === 'arch') {
    if (shaderMode === 'ember') {
      // EMBER SPIRE EXCLUSIVE: Industrial Basalt Smelter Gate with twin smokestacks & glowing furnace grates!
      const stackGeo = new THREE.CylinderGeometry(0.95, 1.35, 8.2, 12);
      const stackL = new THREE.Mesh(stackGeo, mats.materials.obsidian);
      stackL.position.set(-4.6, 4.1, -hd + 1.8);
      stackL.castShadow = true;
      const stackR = stackL.clone();
      stackR.position.x = 4.6;
      const ringMat = new THREE.MeshStandardMaterial({
        color: 0xff7b2e,
        emissive: 0xd9480f,
        emissiveIntensity: 1.45,
        roughness: 0.3,
      });
      const glowBandGeo = new THREE.CylinderGeometry(1.18, 1.24, 0.55, 12);
      const bandL = new THREE.Mesh(glowBandGeo, ringMat);
      bandL.position.set(-4.6, 6.2, -hd + 1.8);
      const bandR = bandL.clone();
      bandR.position.x = 4.6;
      const capGeo = new THREE.CylinderGeometry(1.22, 1.05, 0.65, 12);
      const capL = new THREE.Mesh(capGeo, mats.materials.steel);
      capL.position.set(-4.6, 8.15, -hd + 1.8);
      const capR = capL.clone();
      capR.position.x = 4.6;
      // Overhead steel gantry beam with glowing slag pipe
      const gantry = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.85, 1.4), mats.materials.steel);
      gantry.position.set(0, 5.8, -hd + 1.8);
      gantry.castShadow = true;
      const slagPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 9.2, 10), ringMat);
      slagPipe.rotation.z = Math.PI * 0.5;
      slagPipe.position.set(0, 6.45, -hd + 1.8);
      // Twin forge braziers at base flanking player forward view
      const brazierGeo = new THREE.CylinderGeometry(0.55, 0.38, 0.9, 10);
      const brzL = new THREE.Mesh(brazierGeo, mats.materials.copper);
      brzL.position.set(-4.4, 0.45, -hd + 4.0);
      const brzR = brzL.clone();
      brzR.position.x = 4.4;
      const fireGeo = new THREE.SphereGeometry(0.38, 10, 8);
      const fireL = new THREE.Mesh(fireGeo, ringMat);
      fireL.position.set(-4.4, 1.05, -hd + 4.0);
      const fireR = fireL.clone();
      fireR.position.x = 4.4;
      group.add(stackL, stackR, bandL, bandR, capL, capR, gantry, slagPipe, brzL, brzR, fireL, fireR);
    } else if (shaderMode === 'aurora') {
      // FROST SANCTUM EXCLUSIVE: Polar Aurora Observatory Crescent Arch with rich slate-steel contrast!
      const frostMat = new THREE.MeshStandardMaterial({
        color: 0x5eead4,
        emissive: 0x0f766e,
        emissiveIntensity: 0.65,
        roughness: 0.18,
        metalness: 0.35,
      });
      const pillarMat = new THREE.MeshStandardMaterial({
        color: 0x355c7d,
        roughness: 0.52,
        metalness: 0.42,
      });
      const basePillarGeo = new THREE.CylinderGeometry(0.58, 0.88, 5.4, 10);
      const pL = new THREE.Mesh(basePillarGeo, pillarMat);
      pL.position.set(-4.4, 2.7, -hd + 1.8);
      pL.castShadow = true;
      const pR = pL.clone();
      pR.position.x = 4.4;
      const archRing = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.48, 12, 36, Math.PI), mats.materials.obsidian);
      archRing.position.set(0, 4.9, -hd + 1.8);
      archRing.castShadow = true;
      const innerArc = new THREE.Mesh(new THREE.TorusGeometry(3.75, 0.14, 8, 36, Math.PI), frostMat);
      innerArc.position.set(0, 4.9, -hd + 1.8);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.12, 8, 28), frostMat);
      halo.position.set(0, 8.95, -hd + 1.8);
      const pedGeo = new THREE.CylinderGeometry(0.32, 0.48, 1.4, 8);
      const pdL = new THREE.Mesh(pedGeo, pillarMat);
      pdL.position.set(-4.2, 0.7, -hd + 4.1);
      const pdR = pdL.clone();
      pdR.position.x = 4.2;
      const orbGeo = new THREE.SphereGeometry(0.34, 12, 10);
      const oL = new THREE.Mesh(orbGeo, frostMat);
      oL.position.set(-4.2, 1.62, -hd + 4.1);
      const oR = oL.clone();
      oR.position.x = 4.2;
      group.add(pL, pR, archRing, innerArc, halo, pdL, pdR, oL, oR);
    } else {
      // SUNLIT CITADEL: Classic Roman travertine victory arch framing initial jump forward (-Z)!
      const pillarGeo = new THREE.BoxGeometry(1.15, 5.2, 1.15);
      const pL = new THREE.Mesh(pillarGeo, mats.materials.travertine);
      pL.position.set(-3.4, 2.6, -hd + 1.4);
      pL.castShadow = true;
      pL.receiveShadow = true;
      const pR = new THREE.Mesh(pillarGeo, mats.materials.travertine);
      pR.position.set(3.4, 2.6, -hd + 1.4);
      pR.castShadow = true;
      pR.receiveShadow = true;

      const capGeo = new THREE.BoxGeometry(1.5, 0.45, 1.5);
      const cL = new THREE.Mesh(capGeo, mats.brass);
      cL.position.set(-3.4, 5.25, -hd + 1.4);
      const cR = new THREE.Mesh(capGeo, mats.brass);
      cR.position.set(3.4, 5.25, -hd + 1.4);

      const lintel = new THREE.Mesh(new THREE.BoxGeometry(8.6, 1.0, 1.4), mats.materials.travertine);
      lintel.position.set(0, 5.9, -hd + 1.4);
      lintel.castShadow = true;
      lintel.receiveShadow = true;

      const bannerShape = new THREE.Shape();
      bannerShape.moveTo(-0.34, 1.2);
      bannerShape.lineTo(0.34, 1.2);
      bannerShape.lineTo(0.34, -0.7);
      bannerShape.lineTo(0, -1.25);
      bannerShape.lineTo(-0.34, -0.7);
      bannerShape.closePath();
      const bannerGeo = new THREE.ExtrudeGeometry(bannerShape, {
        depth: 0.05,
        bevelEnabled: false,
      });
      const bL = new THREE.Mesh(bannerGeo, mats.fabricRed);
      bL.position.set(-2.3, 4.3, -hd + 1.9);
      const bR = new THREE.Mesh(bannerGeo, mats.fabricRed);
      bR.position.set(2.3, 4.3, -hd + 1.9);
      pennants.push(bL, bR);

      group.add(pL, pR, cL, cR, lintel, bL, bR);
    }
  } else if (def.decor === 'flag') {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 3.8, 8), mats.brass);
    pole.position.set(hw - 1.0, 1.9, -hd + 1.0);
    pole.castShadow = true;
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), mats.beaconGlow);
    finial.position.set(hw - 1.0, 3.9, -hd + 1.0);
    const cloth = new THREE.Mesh(
      new THREE.BoxGeometry(1.35, 0.72, 0.06),
      def.kind === 'checkpoint' ? mats.checkpointIdle : mats.fabricRed,
    );
    cloth.position.set(hw - 0.3, 3.35, -hd + 1.0);
    pennants.push(cloth);
    extraRef.flagCloth = cloth;
    group.add(pole, finial, cloth);
  } else if (def.decor === 'pillar') {
    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.56, 3.4, 10),
      mats.materials.travertine,
    );
    col.position.set(-hw + 1.0, 1.7, -hd + 1.0);
    col.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.35, 1.2), mats.brass);
    cap.position.set(-hw + 1.0, 3.5, -hd + 1.0);
    group.add(col, cap);
  } else if (def.decor === 'tree') {
    // Stylized sculpted wind-swept sky tree
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 2.2, 8), mats.materials.timber);
    trunk.position.set(hw - 1.3, 1.1, hd - 1.3);
    trunk.castShadow = true;
    const crown1 = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 8), mats.foliage);
    crown1.position.set(hw - 1.2, 2.6, hd - 1.3);
    crown1.scale.set(1.15, 0.78, 1.1);
    crown1.castShadow = true;
    const crown2 = new THREE.Mesh(new THREE.SphereGeometry(0.78, 8, 7), mats.foliage);
    crown2.position.set(hw - 1.85, 2.2, hd - 0.9);
    crown2.castShadow = true;
    group.add(trunk, crown1, crown2);
  } else if (def.decor === 'crate') {
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), mats.materials.timber);
    c1.position.set(-hw + 1.0, 0.48, -hd + 1.0);
    c1.rotation.y = 0.28;
    c1.castShadow = true;
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.68, 0.68), mats.materials.timber);
    c2.position.set(-hw + 1.1, 1.29, -hd + 1.0);
    c2.rotation.y = -0.18;
    c2.castShadow = true;
    group.add(c1, c2);
  } else if (def.decor === 'lamp') {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 2.6, 8), mats.brass);
    post.position.set(hw - 0.85, 1.3, hd - 0.85);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.08), mats.brass);
    arm.position.set(hw - 1.08, 2.52, hd - 0.85);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), mats.beaconGlow);
    lantern.position.set(hw - 1.28, 2.25, hd - 0.85);
    group.add(post, arm, lantern);
  } else if (def.decor === 'ring') {
    // Solid horizontal walkable Ring Platform inlay (NO floating vertical hoop!)
    const ringRadius = Math.max(1.8, Math.min(def.w, def.d) * 0.42);
    const outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(ringRadius, 0.22, 10, 32),
      mats.brass,
    );
    outerRing.rotation.x = Math.PI * 0.5;
    outerRing.position.set(0, 0.06, 0);
    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(ringRadius * 0.62, 0.11, 8, 28),
      new THREE.MeshStandardMaterial({
        color: shaderMode === 'aurora' ? 0x5eead4 : shaderMode === 'ember' ? 0xff9f43 : 0xf4cf85,
        emissive: shaderMode === 'aurora' ? 0x0f766e : shaderMode === 'ember' ? 0x9a3412 : 0x7c5812,
        emissiveIntensity: 0.7,
        roughness: 0.25,
        metalness: 0.4,
      }),
    );
    innerRing.rotation.x = Math.PI * 0.5;
    innerRing.position.set(0, 0.05, 0);
    group.add(outerRing, innerRing);
  } else if (def.decor === 'astrolabe') {
    // Open Sky Crown Summit Monument positioned cleanly at the FAR BACK edge
    // so the center/front victory deck and camera stay 100% unobstructed!
    const backZ = -def.d * 0.36;

    // Flat glowing golden floor victory ring right on the open center deck
    const floorRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.6, 0.11, 10, 40),
      mats.checkpointActive,
    );
    floorRing.rotation.x = Math.PI * 0.5;
    floorRing.position.y = 0.07;

    // Two slim framing marble pillars ONLY at the far back corners
    for (const sx of [-4.4, 4.4]) {
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.3, 4.8, 12),
        mats.materials.marble,
      );
      col.position.set(sx, 2.4, backZ);
      col.castShadow = true;
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.3, 0.76), mats.brass);
      base.position.set(sx, 0.15, backZ);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.3, 0.8), mats.brass);
      cap.position.set(sx, 4.9, backZ);
      group.add(col, base, cap);
    }

    // Compact elevated astrolabe crown on the far back edge (high above head)
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.78, 1.0, 12),
      mats.materials.obsidian,
    );
    pedestal.position.set(0, 0.5, backZ);
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.1, 10, 32), mats.brass);
    outerRing.position.set(0, 4.8, backZ);
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.08, 10, 28), mats.brass);
    innerRing.position.set(0, 4.8, backZ);
    innerRing.rotation.x = Math.PI * 0.35;
    const crownCore = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 10), mats.beaconGlow);
    crownCore.position.set(0, 4.8, backZ);

    // Subtle slender distant sky beam rising behind the monument (never covering the player)
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.42, 52, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffd578,
        transparent: true,
        opacity: 0.12,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    beam.position.set(0, 30, backZ);

    extraRef.astrolabeOuter = outerRing;
    extraRef.astrolabeInner = innerRing;
    extraRef.beaconOrb = crownCore;
    group.add(floorRing, pedestal, outerRing, innerRing, crownCore, beam);
  }
}

/**
 * Adds unmistakable stage-specific architecture & props after every checkpoint
 * so each climb tier feels like a completely different sky sanctuary.
 */
function addStageDistinctProps(
  group: THREE.Group,
  def: PlatformDef,
  idx: number,
  zoneIdx: number,
  mats: MaterialLibrary,
  location: LocationDef,
  spinners: { obj: THREE.Object3D; speed: number; axis: 'x' | 'y' | 'z' }[],
  floaters: { obj: THREE.Object3D; baseY: number; amp: number; speed: number; phase: number }[],
  pennants: THREE.Mesh[],
  trackG: <T extends THREE.BufferGeometry>(g: T) => T,
  trackM: <T extends THREE.Material>(m: T) => T,
): void {
  if (def.rotating || def.kind === 'bounce' || def.kind === 'crumble' || def.kind === 'summit') return;
  if (def.w < 3.2 || def.d < 3.2) return;
  // Alternate side placement so center jumping sightlines always stay crystal clear
  const sideX = idx % 2 === 0 ? -def.w * 0.5 + 0.72 : def.w * 0.5 - 0.72;
  const sideZ = idx % 3 === 0 ? -def.d * 0.5 + 0.72 : def.d * 0.5 - 0.72;
  const variant = idx % 3;

  if (zoneIdx === 0) {
    // Zone 0 (Meadow Ruins / Basalt Gate / Frost Bay): mossy arches, sundials, hanging vines & stone planters
    if (variant === 0) {
      // Miniature mossy stone planter with rounded shrub
      const base = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.65, 0.42, 0.65)), mats.materials.travertine);
      base.position.set(sideX, 0.21, sideZ);
      const shrub = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.38, 8, 7)), mats.foliage);
      shrub.position.set(sideX, 0.54, sideZ);
      shrub.scale.set(1.1, 0.72, 1.0);
      group.add(base, shrub);
    } else if (variant === 1) {
      // Carved sky-sundial pedestal with smooth golden orb
      const shaft = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.16, 0.24, 1.35, 8)), mats.materials.travertine);
      shaft.position.set(sideX, 0.68, sideZ);
      const dial = new THREE.Mesh(trackG(new THREE.TorusGeometry(0.32, 0.04, 6, 16)), mats.brass);
      dial.position.set(sideX, 1.52, sideZ);
      dial.rotation.x = Math.PI * 0.35;
      const orb = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.1, 8, 8)), mats.beaconGlow);
      orb.position.set(sideX, 1.52, sideZ);
      group.add(shaft, dial, orb);
      spinners.push({ obj: dial, speed: 0.45, axis: 'y' });
    } else {
      // Broken ivy pillar with trailing hanging vine strip
      const p1 = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.24, 0.3, 1.8, 8)), mats.materials.travertine);
      p1.position.set(sideX, 0.9, sideZ);
      const vine = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.18, 1.15, 0.06)), mats.foliage);
      vine.position.set(sideX, 0.55, sideZ + (sideZ > 0 ? 0.26 : -0.26));
      group.add(p1, vine);
    }
  } else if (zoneIdx === 1) {
    // Zone 1 (Amber Foundry / Terracotta): brass braziers, clay amphora clusters, awnings
    const awningMat = trackM(
      new THREE.MeshStandardMaterial({
        color: location.shaderMode === 'aurora' ? 0x3b8ea5 : location.shaderMode === 'ember' ? 0xb83b24 : 0xd96b38,
        roughness: 0.85,
        side: THREE.DoubleSide,
      }),
    );
    if (variant === 0) {
      // Brass fire brazier bowl with warm glowing spherical ember glow
      const stand = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.14, 0.24, 0.9, 8)), mats.materials.steel);
      stand.position.set(sideX, 0.45, sideZ);
      const bowl = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.38, 0.16, 0.28, 10)), mats.materials.copper);
      bowl.position.set(sideX, 0.98, sideZ);
      const flame = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.18, 8, 8)), mats.beaconGlow);
      flame.position.set(sideX, 1.24, sideZ);
      group.add(stand, bowl, flame);
      floaters.push({ obj: flame, baseY: 1.24, amp: 0.06, speed: 4.5, phase: idx });
    } else if (variant === 1) {
      // Terracotta amphora jar cluster
      const jar1 = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.16, 0.24, 0.68, 10)), mats.materials.terracotta);
      jar1.position.set(sideX, 0.34, sideZ);
      const jar2 = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.12, 0.18, 0.48, 8)), mats.materials.terracotta);
      jar2.position.set(sideX * 0.78, 0.24, sideZ + 0.36 * (sideZ > 0 ? -1 : 1));
      const rim = new THREE.Mesh(trackG(new THREE.TorusGeometry(0.15, 0.03, 6, 12)), mats.brass);
      rim.rotation.x = Math.PI * 0.5;
      rim.position.set(sideX, 0.68, sideZ);
      group.add(jar1, jar2, rim);
    } else {
      // Slatted terracotta awning canopy on timber post
      const postA = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.06, 0.07, 2.1, 6)), mats.materials.timber);
      postA.position.set(sideX, 1.05, sideZ);
      const canopy = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.15, 0.08, 0.95)), awningMat);
      canopy.position.set(sideX, 2.12, sideZ);
      canopy.rotation.z = sideX > 0 ? -0.18 : 0.18;
      group.add(postA, canopy);
    }
  } else if (zoneIdx === 2) {
    // Zone 2 (Cloud Spire): spinning copper windmills, surveyor masts, pennants
    if (variant === 0) {
      const mast = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.08, 0.14, 2.6, 8)), mats.materials.steel);
      mast.position.set(sideX, 1.3, sideZ);
      const rotor = new THREE.Group();
      rotor.position.set(sideX, 2.45, sideZ + (sideZ > 0 ? 0.16 : -0.16));
      const bladeGeo = trackG(new THREE.BoxGeometry(0.14, 1.55, 0.03));
      const b1 = new THREE.Mesh(bladeGeo, mats.materials.copper);
      const b2 = new THREE.Mesh(bladeGeo, mats.materials.copper);
      b2.rotation.z = Math.PI * 0.5;
      const hub = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.14, 8, 8)), mats.brass);
      rotor.add(b1, b2, hub);
      group.add(mast, rotor);
      spinners.push({ obj: rotor, speed: 2.2 + (idx % 3) * 0.5, axis: 'z' });
    } else if (variant === 1) {
      const leg = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.07, 0.14, 1.4, 6)), mats.materials.steel);
      leg.position.set(sideX, 0.7, sideZ);
      const scope = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.09, 0.12, 0.9, 10)), mats.brass);
      scope.rotation.x = Math.PI * 0.42;
      scope.position.set(sideX, 1.48, sideZ);
      const lens = new THREE.Mesh(trackG(new THREE.CircleGeometry(0.085, 10)), mats.beaconGlow);
      lens.position.set(sideX, 1.58, sideZ - 0.44);
      lens.rotation.y = Math.PI;
      group.add(leg, scope, lens);
    } else {
      const pole = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.05, 0.07, 2.9, 6)), mats.brass);
      pole.position.set(sideX, 1.45, sideZ);
      const sock = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.95, 0.36, 0.06)), mats.fabricRed);
      sock.position.set(sideX + 0.48, 2.68, sideZ);
      pennants.push(sock);
      group.add(pole, sock);
    }
  } else {
    // Zone 3 (Solar Zenith): clean marble colonnades & golden halo pedestals (NO spiky crystals!)
    if (variant === 0) {
      const plinth = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.72, 0.45, 0.72)), mats.materials.marble);
      plinth.position.set(sideX, 0.22, sideZ);
      const lantern = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.24, 10, 10)), mats.beaconGlow);
      lantern.position.set(sideX, 1.25, sideZ);
      group.add(plinth, lantern);
      floaters.push({ obj: lantern, baseY: 1.25, amp: 0.18, speed: 1.8, phase: idx * 0.9 });
    } else {
      const col = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.22, 0.28, 2.7, 10)), mats.materials.marble);
      col.position.set(sideX, 1.35, sideZ);
      const halo = new THREE.Mesh(trackG(new THREE.TorusGeometry(0.42, 0.045, 8, 18)), mats.brass);
      halo.position.set(sideX, 3.15, sideZ);
      group.add(col, halo);
      spinners.push({ obj: halo, speed: 0.65, axis: 'y' });
    }
  }
}

function createParticlePool(scene: THREE.Scene, count: number): ParticlePool {
  const geo = new THREE.DodecahedronGeometry(0.22, 0);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.9,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const px = new Float32Array(count);
  const py = new Float32Array(count);
  const pz = new Float32Array(count);
  const vx = new Float32Array(count);
  const vy = new Float32Array(count);
  const vz = new Float32Array(count);
  const life = new Float32Array(count);
  const maxLife = new Float32Array(count);
  const scaleArr = new Float32Array(count);

  const dummy = new THREE.Object3D();
  const color = new THREE.Color(0xffffff);
  let cursor = 0;

  for (let i = 0; i < count; i++) {
    dummy.position.set(0, -999, 0);
    dummy.scale.set(0, 0, 0);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, color);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  scene.add(mesh);

  const spawnBurst = (
    x: number,
    y: number,
    z: number,
    burstCount: number,
    speed: number,
    colorHex: number,
    upwardBias = 1.6,
    size = 0.75,
    duration = 0.55,
  ) => {
    color.setHex(colorHex);
    for (let i = 0; i < burstCount; i++) {
      const idx = cursor;
      cursor = (cursor + 1) % count;
      const theta = Math.random() * Math.PI * 2;
      const spd = speed * (0.45 + Math.random() * 0.75);
      px[idx] = x + (Math.random() - 0.5) * 0.45;
      py[idx] = y + Math.random() * 0.25;
      pz[idx] = z + (Math.random() - 0.5) * 0.45;
      vx[idx] = Math.cos(theta) * spd;
      vy[idx] = upwardBias + Math.random() * speed * 0.6;
      vz[idx] = Math.sin(theta) * spd;
      maxLife[idx] = duration * (0.7 + Math.random() * 0.5);
      life[idx] = maxLife[idx];
      scaleArr[idx] = size * (0.7 + Math.random() * 0.65);
      mesh.setColorAt(idx, color);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };

  const update = (dt: number) => {
    let anyChanged = false;
    for (let i = 0; i < count; i++) {
      if (life[i] <= 0) continue;
      anyChanged = true;
      life[i] -= dt;
      if (life[i] <= 0) {
        dummy.position.set(0, -999, 0);
        dummy.scale.set(0, 0, 0);
      } else {
        vy[i] -= 12.0 * dt;
        px[i] += vx[i] * dt;
        py[i] += vy[i] * dt;
        pz[i] += vz[i] * dt;
        const s = (life[i] / maxLife[i]) * scaleArr[i];
        dummy.position.set(px[i], py[i], pz[i]);
        dummy.rotation.set(life[i] * 5, life[i] * 3.5, 0);
        dummy.scale.set(s, s, s);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    if (anyChanged) mesh.instanceMatrix.needsUpdate = true;
  };

  return { mesh, count, spawnBurst, update };
}

export function buildWorld(
  scene: THREE.Scene,
  mats: MaterialLibrary,
  isSoftwareGl: boolean,
  location: LocationDef,
  isMobile = false,
): WorldVisuals {
  mats.setLocationTheme(location.shaderMode);

  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const matCache = new Map<string, THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial>();

  const sky = createSkyDome(location.shaderMode);
  worldGroup.add(sky.mesh);

  const sea = createShaderSeaPlane(location);
  worldGroup.add(sea.mesh);

  const platformVisuals = new Map<string, PlatformVisual>();
  const pennants: THREE.Mesh[] = [];
  const spinners: { obj: THREE.Object3D; speed: number; axis: 'x' | 'y' | 'z' }[] = [];
  const floaters: { obj: THREE.Object3D; baseY: number; amp: number; speed: number; phase: number }[] = [];
  const skyRings: { obj: THREE.Object3D; speed: number; bobPhase: number }[] = [];
  const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackM = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };
  const course = location.platforms;

  for (let i = 0; i < course.length; i++) {
    const def = course[i];
    const group = new THREE.Group();
    group.position.set(def.x, def.y, def.z);
    if (def.rotY) group.rotation.y = def.rotY;

    const lod = new THREE.LOD();
    lod.autoUpdate = true;
    const solidGroup = new THREE.Group(); // LOD 0: full hero composite detail
    const midGroup = new THREE.Group(); // LOD 1: clean mid-range silhouette + primary accent
    const lowGroup = new THREE.Group(); // LOD 2: lightweight far silhouette (never disappears!)

    const vis: PlatformVisual = { id: def.id, group, lod, solidGroup, def };

    if (def.rotating) {
      const r = def.rotating;
      // Central brass hub + reinforced collar
      const hubGeo = new THREE.CylinderGeometry(r.width * 0.72, r.width * 0.85, r.height * 1.4, 16);
      disposableGeos.push(hubGeo);
      const hub = new THREE.Mesh(hubGeo, mats.brass);
      hub.position.y = -r.height * 0.65;
      hub.castShadow = !isSoftwareGl;
      hub.receiveShadow = true;
      solidGroup.add(hub);

      const armMat = makeScaledMaterial(mats.materials[def.material], r.length, r.width, undefined, matCache);
      const arm1Geo = new THREE.BoxGeometry(r.length, r.height, r.width);
      disposableGeos.push(arm1Geo);
      const arm1 = new THREE.Mesh(arm1Geo, armMat);
      arm1.position.y = -r.height * 0.5;
      arm1.castShadow = !isSoftwareGl;
      arm1.receiveShadow = true;
      solidGroup.add(arm1);

      // End brass bumper caps for clear visual silhouette
      const capGeo = new THREE.BoxGeometry(0.32, r.height + 0.12, r.width + 0.14);
      disposableGeos.push(capGeo);
      const cA = new THREE.Mesh(capGeo, mats.brass);
      cA.position.set(r.length * 0.5, -r.height * 0.5, 0);
      const cB = new THREE.Mesh(capGeo, mats.brass);
      cB.position.set(-r.length * 0.5, -r.height * 0.5, 0);
      solidGroup.add(cA, cB);

      if (r.arms === 4) {
        const arm2Geo = new THREE.BoxGeometry(r.width, r.height, r.length);
        disposableGeos.push(arm2Geo);
        const arm2 = new THREE.Mesh(arm2Geo, armMat);
        arm2.position.y = -r.height * 0.5;
        arm2.castShadow = !isSoftwareGl;
        arm2.receiveShadow = true;
        solidGroup.add(arm2);

        const cC = new THREE.Mesh(new THREE.BoxGeometry(r.width + 0.14, r.height + 0.12, 0.32), mats.brass);
        cC.position.set(0, -r.height * 0.5, r.length * 0.5);
        const cD = cC.clone();
        cD.position.set(0, -r.height * 0.5, -r.length * 0.5);
        solidGroup.add(cC, cD);
      }

      // Vertical spindle beneath turbine
      const axle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.2, 4.2, 10),
        mats.materials.steel,
      );
      axle.position.y = -2.6;
      solidGroup.add(axle);

      // LOD 1 & LOD 2 turbine arms (always visible at distance!)
      const midArm1 = new THREE.Mesh(arm1Geo, mats.materials[def.material]);
      midArm1.position.y = -r.height * 0.5;
      midGroup.add(midArm1);
      const lowArm1 = new THREE.Mesh(arm1Geo, mats.materials[def.material]);
      lowArm1.position.y = -r.height * 0.5;
      lowArm1.frustumCulled = false;
      lowGroup.add(lowArm1);
      if (r.arms === 4) {
        const arm2GeoLow = new THREE.BoxGeometry(r.width, r.height, r.length);
        disposableGeos.push(arm2GeoLow);
        const midArm2 = new THREE.Mesh(arm2GeoLow, mats.materials[def.material]);
        midArm2.position.y = -r.height * 0.5;
        midGroup.add(midArm2);
        const lowArm2 = new THREE.Mesh(arm2GeoLow, mats.materials[def.material]);
        lowArm2.position.y = -r.height * 0.5;
        lowArm2.frustumCulled = false;
        lowGroup.add(lowArm2);
      }
      const midHub = new THREE.Mesh(hubGeo, mats.brass);
      midHub.position.y = -r.height * 0.65;
      midGroup.add(midHub);
    } else {
      const mat = makeScaledMaterial(
        mats.materials[def.material],
        def.w,
        def.d,
        def.colorTint,
        matCache,
      );

      const deckGeo = new THREE.BoxGeometry(def.w, def.h, def.d);
      disposableGeos.push(deckGeo);
      const mesh = new THREE.Mesh(deckGeo, mat);
      mesh.position.y = -def.h * 0.5;
      mesh.castShadow = !isSoftwareGl;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      vis.mesh = mesh;
      vis.crumbleMatDefault = mat;
      solidGroup.add(mesh);

      // LOD 1: clean deck without tiny rails/bolts/sub-rocks
      const midMesh = new THREE.Mesh(deckGeo, mat);
      midMesh.position.y = -def.h * 0.5;
      midMesh.receiveShadow = true;
      midMesh.frustumCulled = false;
      midGroup.add(midMesh);

      // LOD 2: zero-drop silhouette deck (never frustum-culled or hidden)
      const lowMesh = new THREE.Mesh(deckGeo, mat);
      lowMesh.position.y = -def.h * 0.5;
      lowMesh.frustumCulled = false;
      lowGroup.add(lowMesh);

      // Composite silhouette upgrades per platform kind
      if (def.kind === 'island' || def.kind === 'checkpoint' || def.kind === 'summit') {
        // Multi-tiered rocky crag cluster tucked neatly underneath the slab
        const baseR = Math.min(Math.min(def.w, def.d) * 0.42, 5.8);
        const mainH = Math.min(def.h * 0.85, baseR * 0.9);
        const mainRock = new THREE.Mesh(
          new THREE.DodecahedronGeometry(baseR, 0),
          mats.rockUnder,
        );
        mainRock.scale.set(1.02, mainH / Math.max(1, baseR), 1.0);
        mainRock.position.y = -def.h - mainH * 0.52;
        mainRock.rotation.y = i * 0.9;
        solidGroup.add(mainRock);

        const midRock = mainRock.clone();
        midGroup.add(midRock);

        const rockAngles = [0.4, 2.2, 4.1, 5.4];
        for (let rIdx = 0; rIdx < 3; rIdx++) {
          const ra = rockAngles[rIdx] + i * 0.5;
          const subR = baseR * (0.4 + (rIdx % 2) * 0.12);
          const subScaleY = 0.85 + (rIdx % 2) * 0.25;
          const subRock = new THREE.Mesh(
            new THREE.DodecahedronGeometry(subR, 0),
            mats.rockUnder,
          );
          subRock.scale.set(0.92, subScaleY, 0.92);
          subRock.position.set(
            Math.cos(ra) * baseR * 0.48,
            -def.h - subR * subScaleY * 1.1 - rIdx * 0.35,
            Math.sin(ra) * baseR * 0.48,
          );
          subRock.rotation.set(rIdx * 0.22, ra, rIdx * 0.16);
          solidGroup.add(subRock);
        }

        // Clean biome-matched coping trim around top perimeter
        const trimMat =
          def.kind === 'summit' || def.kind === 'checkpoint'
            ? mats.brass
            : location.shaderMode === 'aurora'
              ? mats.materials.steel
              : location.shaderMode === 'ember'
                ? mats.materials.copper
                : mats.materials.terracotta;
        const trim = new THREE.Mesh(
          new THREE.BoxGeometry(def.w + 0.32, 0.28, def.d + 0.32),
          trimMat,
        );
        trim.position.y = -0.19;
        trim.receiveShadow = true;
        solidGroup.add(trim);
        midGroup.add(trim.clone());
      } else if (def.kind === 'plank' || def.kind === 'beam') {
        const railGeo = new THREE.BoxGeometry(def.w + 0.08, 0.14, 0.14);
        const railL = new THREE.Mesh(railGeo, mats.brass);
        railL.position.set(0, -0.08, def.d * 0.5 + 0.02);
        const railR = railL.clone();
        railR.position.set(0, -0.08, -def.d * 0.5 - 0.02);
        solidGroup.add(railL, railR);
      } else if (def.kind === 'container') {
        // Brass corner castings for authentic shipping container detail
        const cornerGeo = new THREE.BoxGeometry(0.28, def.h + 0.08, 0.28);
        const xs = [-def.w * 0.5, def.w * 0.5];
        const zs = [-def.d * 0.5, def.d * 0.5];
        for (const cx of xs) {
          for (const cz of zs) {
            const c = new THREE.Mesh(cornerGeo, mats.brass);
            c.position.set(cx, -def.h * 0.5, cz);
            solidGroup.add(c);
          }
        }
      } else if (def.kind === 'bounce') {
        // Grounded sculpted brass pedestal beneath bounce ring
        const skirt = new THREE.Mesh(
          new THREE.CylinderGeometry(def.w * 0.48, def.w * 0.56, 0.55, 20),
          mats.materials.steel,
        );
        skirt.position.y = -0.3;
        const rim = new THREE.Mesh(
          new THREE.TorusGeometry(def.w * 0.44, 0.18, 10, 28),
          mats.brass,
        );
        rim.rotation.x = Math.PI * 0.5;
        rim.position.y = 0.07;
        const inner = new THREE.Mesh(
          new THREE.CylinderGeometry(def.w * 0.34, def.w * 0.38, 0.2, 24),
          new THREE.MeshStandardMaterial({
            color: 0x62e8ff,
            emissive: 0x1ea8d8,
            emissiveIntensity: 1.0,
            roughness: 0.2,
            metalness: 0.3,
          }),
        );
        inner.position.y = 0.09;
        vis.bounceInner = inner;
        solidGroup.add(skirt, rim, inner);
        const midRim = rim.clone();
        midGroup.add(midRim);
      } else if (def.kind === 'moving') {
        // Floating sled brass thruster trim + faint guide bar in world space
        const trim = new THREE.Mesh(
          new THREE.BoxGeometry(def.w + 0.26, 0.22, def.d + 0.26),
          mats.brass,
        );
        trim.position.y = -def.h * 0.5;
        solidGroup.add(trim);
        midGroup.add(trim.clone());

        const glowUnder = new THREE.Mesh(
          new THREE.CylinderGeometry(def.w * 0.28, def.w * 0.15, 0.22, 16),
          mats.beaconGlow,
        );
        glowUnder.position.y = -def.h - 0.1;
        solidGroup.add(glowUnder);

        if (def.moving) {
          const m = def.moving;
          const len = m.amplitude * 2;
          const guideGeo =
            m.axis === 'x'
              ? new THREE.BoxGeometry(len, 0.08, 0.08)
              : m.axis === 'y'
                ? new THREE.BoxGeometry(0.08, len, 0.08)
                : new THREE.BoxGeometry(0.08, 0.08, len);
          const guide = new THREE.Mesh(
            guideGeo,
            new THREE.MeshBasicMaterial({
              color: 0xf4cf85,
              transparent: true,
              opacity: 0.42,
            }),
          );
          guide.position.set(def.x, def.y - def.h * 0.5, def.z);
          guide.frustumCulled = false;
          worldGroup.add(guide);
          vis.guideLine = guide;
        }
      } else if (def.kind === 'boost') {
        // High-visibility directional speed boost pad with glowing chevron bars
        const bMat = trackM(
          new THREE.MeshStandardMaterial({
            color: 0xffd86e,
            emissive: 0xe89b1e,
            emissiveIntensity: 0.9,
            roughness: 0.25,
            metalness: 0.45,
          }),
        );
        vis.boostMat = bMat;
        const border = new THREE.Mesh(
          trackG(new THREE.BoxGeometry(def.w + 0.14, 0.16, def.d + 0.14)),
          mats.brass,
        );
        border.position.y = -0.05;
        solidGroup.add(border);
        const chevGeo = trackG(new THREE.BoxGeometry(def.w * 0.52, 0.08, 0.55));
        for (let k = -1; k <= 1; k++) {
          const ch = new THREE.Mesh(chevGeo, bMat);
          ch.position.set(0, 0.05, k * (def.d * 0.24));
          solidGroup.add(ch);
        }
        midGroup.add(border.clone());
      } else if (def.kind === 'wind' && def.wind) {
        // Rising translucent cyan wind updraft column (no crystals, ultra-light!)
        const w = def.wind;
        if (vis.mesh) vis.mesh.visible = false;
        const baseRing = new THREE.Mesh(
          trackG(new THREE.TorusGeometry(w.radius * 0.85, 0.12, 8, 28)),
          trackM(new THREE.MeshBasicMaterial({ color: 0x73e2f5, transparent: true, opacity: 0.65 })),
        );
        baseRing.rotation.x = Math.PI * 0.5;
        baseRing.position.y = 0.12;
        solidGroup.add(baseRing);
        midGroup.add(baseRing.clone());

        const windRings: THREE.Mesh[] = [];
        const rGeo = trackG(new THREE.TorusGeometry(w.radius * 0.72, 0.07, 6, 22));
        const rMat = trackM(
          new THREE.MeshBasicMaterial({
            color: 0xb8f5ff,
            transparent: true,
            opacity: 0.48,
            depthWrite: false,
          }),
        );
        for (let k = 0; k < 4; k++) {
          const wr = new THREE.Mesh(rGeo, rMat);
          wr.rotation.x = Math.PI * 0.5;
          wr.position.y = (k / 4) * w.height;
          solidGroup.add(wr);
          windRings.push(wr);
        }
        vis.windRings = windRings;
      } else if (def.kind === 'ring_gate' && def.ringGate) {
        // Mid-air Sky Dash Boost Ring Gate!
        const rg = def.ringGate;
        if (vis.mesh) vis.mesh.visible = false;
        const hoop = new THREE.Mesh(
          trackG(new THREE.TorusGeometry(rg.radius, 0.22, 10, 32)),
          mats.brass,
        );
        const innerGlow = new THREE.Mesh(
          trackG(new THREE.TorusGeometry(rg.radius - 0.24, 0.09, 8, 28)),
          trackM(new THREE.MeshBasicMaterial({ color: 0x73e2f5, transparent: true, opacity: 0.85 })),
        );
        hoop.add(innerGlow);
        solidGroup.add(hoop);
        midGroup.add(hoop.clone());
        vis.ringGateMesh = hoop;
      } else if (def.kind === 'blink') {
        // Phase/Blink platform with crisp glowing edge trim & ghost silhouette when gone
        const rimMat = trackM(
          new THREE.MeshBasicMaterial({ color: 0x73e2f5, transparent: true, opacity: 0.82 }),
        );
        const rim = new THREE.Mesh(
          trackG(new THREE.BoxGeometry(def.w + 0.16, 0.14, def.d + 0.16)),
          rimMat,
        );
        rim.position.y = -def.h * 0.5;
        solidGroup.add(rim);
        midGroup.add(rim.clone());

        const ghost = new THREE.Mesh(deckGeo, mats.crumbleGhost);
        ghost.position.y = -def.h * 0.5;
        ghost.visible = false;
        ghost.frustumCulled = false;
        group.add(ghost);
        vis.ghostMesh = ghost;
        vis.blinkDefaultMat = vis.mesh?.material as THREE.Material | undefined;
      } else if (def.kind === 'crumble') {
        // Warning copper band around edge so player instantly reads crumble slabs!
        const band = new THREE.Mesh(
          new THREE.BoxGeometry(def.w + 0.16, 0.14, def.d + 0.16),
          new THREE.MeshStandardMaterial({
            color: 0xd96b38,
            emissive: 0x702410,
            emissiveIntensity: 0.3,
            roughness: 0.72,
          }),
        );
        band.position.y = -def.h + 0.16;
        solidGroup.add(band);
        midGroup.add(band.clone());

        // Visible regenerating wireframe ghost frame (keeps route 100% readable while resetting!)
        const ghost = new THREE.Mesh(deckGeo, mats.crumbleGhost);
        ghost.position.y = -def.h * 0.5;
        ghost.visible = false;
        ghost.frustumCulled = false;
        group.add(ghost);
        vis.ghostMesh = ghost;
      } else if (def.kind === 'conveyor' && def.conveyor) {
        // EMBER SPIRE EXCLUSIVE: Industrial Steel Conveyor Belt with animated glowing orange tread bars!
        const cv = def.conveyor;
        const alongX = Math.abs(cv.dirX) > Math.abs(cv.dirZ);
        const sideRailMat = mats.materials.copper;
        const railGeo = trackG(new THREE.BoxGeometry(alongX ? def.w + 0.12 : 0.34, 0.32, alongX ? 0.34 : def.d + 0.12));
        const rL = new THREE.Mesh(railGeo, sideRailMat);
        rL.position.set(alongX ? 0 : -def.w * 0.5, 0.05, alongX ? -def.d * 0.5 : 0);
        const rR = rL.clone();
        rR.position.set(alongX ? 0 : def.w * 0.5, 0.05, alongX ? def.d * 0.5 : 0);
        solidGroup.add(rL, rR);
        midGroup.add(rL.clone(), rR.clone());

        const barMat = trackM(
          new THREE.MeshBasicMaterial({ color: 0xff8a2b, transparent: true, opacity: 0.9 }),
        );
        const barGeo = trackG(new THREE.BoxGeometry(alongX ? 0.52 : def.w * 0.72, 0.09, alongX ? def.d * 0.72 : 0.52));
        const bars: THREE.Mesh[] = [];
        for (let k = 0; k < 4; k++) {
          const bar = new THREE.Mesh(barGeo, barMat);
          bar.position.y = 0.06;
          solidGroup.add(bar);
          bars.push(bar);
        }
        vis.conveyorBars = bars;
      } else if (def.kind === 'geyser' && def.geyser) {
        // EMBER SPIRE EXCLUSIVE: Erupting Volcanic Steam/Lava Vent Crater!
        const g = def.geyser;
        if (vis.mesh) vis.mesh.visible = false;
        const rim = new THREE.Mesh(
          trackG(new THREE.TorusGeometry(g.radius * 0.78, 0.36, 10, 24)),
          mats.materials.obsidian,
        );
        rim.rotation.x = Math.PI * 0.5;
        rim.position.y = 0.14;
        const coreMat = trackM(
          new THREE.MeshBasicMaterial({ color: 0xff6b2b, transparent: true, opacity: 0.85 }),
        );
        const core = new THREE.Mesh(
          trackG(new THREE.CylinderGeometry(g.radius * 0.65, g.radius * 0.65, 0.22, 18)),
          coreMat,
        );
        core.position.y = 0.06;
        const colMat = trackM(
          new THREE.MeshBasicMaterial({
            color: 0xff9a44,
            transparent: true,
            opacity: 0.58,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
        );
        const col = new THREE.Mesh(
          trackG(new THREE.CylinderGeometry(g.radius * 0.62, g.radius * 0.42, g.height, 14, 1, true)),
          colMat,
        );
        col.position.y = g.height * 0.5;
        col.visible = false;
        solidGroup.add(rim, core, col);
        midGroup.add(rim.clone());
        vis.geyserColumn = col;
        vis.geyserCoreMat = coreMat;
      } else if (def.kind === 'ice') {
        // FROST SANCTUM: Rich deep fjord teal-blue ice deck with crisp cyan border (zero white glare!)
        const iceMat = trackM(
          new THREE.MeshStandardMaterial({
            color: 0x1b638a,
            emissive: 0x082f49,
            emissiveIntensity: 0.32,
            roughness: 0.18,
            metalness: 0.28,
          }),
        );
        if (vis.mesh) vis.mesh.material = iceMat;
        const trimMat = trackM(
          new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x0284c7,
            emissiveIntensity: 0.35,
            roughness: 0.24,
            metalness: 0.35,
          }),
        );
        const trim = new THREE.Mesh(
          trackG(new THREE.BoxGeometry(def.w + 0.26, 0.2, def.d + 0.26)),
          trimMat,
        );
        trim.position.y = -0.14;
        solidGroup.add(trim);
        midGroup.add(trim.clone());
      } else if (def.kind === 'seesaw' && def.seesaw) {
        // FROST SANCTUM: Dynamic Tilting Twilight-Slate Balance Seesaw Bridge with brass trim!
        if (vis.mesh) vis.mesh.visible = false;
        const fulcrum = new THREE.Mesh(
          trackG(new THREE.CylinderGeometry(0.45, 0.45, def.seesaw.axis === 'x' ? def.d + 0.6 : def.w + 0.6, 14)),
          mats.brass,
        );
        fulcrum.rotation.x = def.seesaw.axis === 'x' ? Math.PI * 0.5 : 0;
        fulcrum.rotation.z = def.seesaw.axis === 'z' ? Math.PI * 0.5 : 0;
        fulcrum.position.y = -def.h * 0.85;
        solidGroup.add(fulcrum);

        const sGroup = new THREE.Group();
        const plankMat = trackM(
          new THREE.MeshStandardMaterial({
            color: 0x2c4a6b,
            emissive: 0x0f253d,
            emissiveIntensity: 0.25,
            roughness: 0.36,
            metalness: 0.42,
          }),
        );
        const plank = new THREE.Mesh(deckGeo, plankMat);
        plank.position.y = -def.h * 0.5;
        plank.receiveShadow = true;
        plank.castShadow = true;
        const railEdge = new THREE.Mesh(
          trackG(new THREE.BoxGeometry(def.w + 0.16, 0.18, def.d + 0.16)),
          mats.brass,
        );
        railEdge.position.y = -def.h * 0.5;
        sGroup.add(plank, railEdge);
        solidGroup.add(sGroup);
        midGroup.add(plank.clone());
        vis.seesawGroup = sGroup;
      } else if (def.kind === 'gust' && def.gust) {
        // FROST SANCTUM EXCLUSIVE: Horizontal Blizzard Crosswind Gust Corridor!
        const gt = def.gust;
        if (vis.mesh) vis.mesh.visible = false;
        const ribbonGeo = trackG(new THREE.BoxGeometry(2.8, 0.14, 0.14));
        const ribbonMat = trackM(
          new THREE.MeshBasicMaterial({
            color: 0xe0f2fe,
            transparent: true,
            opacity: 0.72,
            depthWrite: false,
          }),
        );
        const yaw = Math.atan2(gt.dirX, gt.dirZ) + Math.PI * 0.5;
        const ribbons: THREE.Mesh[] = [];
        for (let k = 0; k < 5; k++) {
          const rb = new THREE.Mesh(ribbonGeo, ribbonMat);
          rb.rotation.y = yaw;
          rb.position.y = 0.8 + (k % 3) * 1.15;
          solidGroup.add(rb);
          ribbons.push(rb);
        }
        vis.gustRibbons = ribbons;
      }

      if (def.kind === 'checkpoint') {
        // Real Animated Multi-Part Checkpoint Beacon!
        const ring = new THREE.Mesh(
          trackG(new THREE.TorusGeometry(2.35, 0.12, 10, 32)),
          mats.checkpointIdle,
        );
        ring.rotation.x = Math.PI * 0.5;
        ring.position.y = 0.08;

        // Counter-rotating elevated energy halo ring
        const ringOuter = new THREE.Mesh(
          trackG(new THREE.TorusGeometry(2.65, 0.075, 8, 36)),
          mats.checkpointIdle,
        );
        ringOuter.position.y = 1.45;
        ringOuter.rotation.x = Math.PI * 0.5;

        // Expanding ground shockwave pulse ring
        const pulseMat = trackM(
          new THREE.MeshBasicMaterial({
            color: 0x73e2f5,
            transparent: true,
            opacity: 0.55,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        );
        const pulseRing = new THREE.Mesh(
          trackG(new THREE.RingGeometry(1.75, 2.15, 32)),
          pulseMat,
        );
        pulseRing.rotation.x = -Math.PI * 0.5;
        pulseRing.position.y = 0.06;

        // Slender vertical light pillar on the corner pedestal (keeps center player view clear!)
        const beamMat = trackM(
          new THREE.MeshBasicMaterial({
            color: 0x73e2f5,
            transparent: true,
            opacity: 0.1,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        );
        const beam = new THREE.Mesh(
          trackG(new THREE.CylinderGeometry(0.24, 0.44, 12, 12, 1, true)),
          beamMat,
        );
        beam.position.set(-def.w * 0.34, 6.6, -def.d * 0.34);

        // Smooth glowing sphere beacon core on sculpted brass pedestal (NO crystal!)
        const orb = new THREE.Mesh(
          trackG(new THREE.SphereGeometry(0.46, 16, 12)),
          mats.checkpointIdle,
        );
        orb.position.set(-def.w * 0.34, 2.35, -def.d * 0.34);
        const stand = new THREE.Mesh(
          trackG(new THREE.CylinderGeometry(0.18, 0.3, 1.85, 12)),
          mats.brass,
        );
        stand.position.set(-def.w * 0.34, 0.92, -def.d * 0.34);

        vis.beaconOrb = orb;
        vis.beaconRing = ring;
        vis.beaconRingOuter = ringOuter;
        vis.beaconPulseRing = pulseRing;
        vis.beaconPulseMat = pulseMat;
        vis.beaconBeam = beam;
        vis.beaconBeamMat = beamMat;
        solidGroup.add(ring, ringOuter, pulseRing, beam, stand, orb);
        midGroup.add(orb.clone());
      }

      if (def.decor) {
        addDecor(solidGroup, def, mats, pennants, vis, location.shaderMode);
        // Subtle distant golden summit spire beam visible from below (aligned to back edge!)
        if (def.decor === 'astrolabe') {
          const farBeam = new THREE.Mesh(
            trackG(new THREE.CylinderGeometry(0.22, 0.42, 52, 10, 1, true)),
            trackM(
              new THREE.MeshBasicMaterial({
                color: 0xffd578,
                transparent: true,
                opacity: 0.14,
                side: THREE.DoubleSide,
                depthWrite: false,
              }),
            ),
          );
          farBeam.position.set(0, 30, -def.d * 0.36);
          farBeam.frustumCulled = false;
          midGroup.add(farBeam);
          lowGroup.add(farBeam.clone());
        }
      }

      // Optional spinning sweeper obstacle bar mounted on wide decks
      if (def.sweeper) {
        const sw = def.sweeper;
        const swGroup = new THREE.Group();
        swGroup.position.y = sw.height;
        const hub = new THREE.Mesh(
          trackG(new THREE.CylinderGeometry(0.45, 0.55, sw.height + 0.35, 12)),
          mats.brass,
        );
        hub.position.y = -sw.height * 0.4;
        const barMat = trackM(
          new THREE.MeshStandardMaterial({
            color: 0xe64a3b,
            emissive: 0x6b140d,
            emissiveIntensity: 0.45,
            roughness: 0.35,
            metalness: 0.4,
          }),
        );
        const bar = new THREE.Mesh(
          trackG(new THREE.BoxGeometry(sw.length, 0.36, 0.42)),
          barMat,
        );
        bar.castShadow = true;
        swGroup.add(hub, bar);
        solidGroup.add(swGroup);
        vis.sweeperGroup = swGroup;
      }

      // EMBER SPIRE EXCLUSIVE: Overhead Swinging Iron Forge Pendulum Hammer!
      if (def.pendulum) {
        const pd = def.pendulum;
        const frameGroup = new THREE.Group();
        const postGeo = trackG(new THREE.BoxGeometry(0.65, pd.height + 0.5, 0.65));
        const pSpan = pd.axis === 'x' ? def.w * 0.48 : def.d * 0.48;
        const p1 = new THREE.Mesh(postGeo, mats.materials.steel);
        p1.position.set(pd.axis === 'x' ? -pSpan : 0, pd.height * 0.5, pd.axis === 'z' ? -pSpan : 0);
        const p2 = p1.clone();
        p2.position.set(pd.axis === 'x' ? pSpan : 0, pd.height * 0.5, pd.axis === 'z' ? pSpan : 0);
        const beam = new THREE.Mesh(
          trackG(new THREE.BoxGeometry(pd.axis === 'x' ? pSpan * 2 + 1.0 : 0.8, 0.65, pd.axis === 'z' ? pSpan * 2 + 1.0 : 0.8)),
          mats.materials.steel,
        );
        beam.position.y = pd.height;
        frameGroup.add(p1, p2, beam);
        solidGroup.add(frameGroup);

        const pivot = new THREE.Group();
        pivot.position.set(0, pd.height, 0);
        const rod = new THREE.Mesh(
          trackG(new THREE.CylinderGeometry(0.14, 0.14, pd.length, 8)),
          mats.materials.copper,
        );
        rod.position.y = -pd.length * 0.5;
        const hammerMat = trackM(
          new THREE.MeshStandardMaterial({
            color: 0xff5a1f,
            emissive: 0x9a2a08,
            emissiveIntensity: 0.72,
            roughness: 0.3,
            metalness: 0.68,
          }),
        );
        const bob = new THREE.Mesh(
          trackG(new THREE.SphereGeometry(pd.radius, 14, 12)),
          hammerMat,
        );
        bob.position.y = -pd.length;
        bob.castShadow = true;
        pivot.add(rod, bob);
        solidGroup.add(pivot);
        vis.pendulumPivot = pivot;
      }

      // INSIDE / LITTLE NIGHTMARES: Sweeping Watcher Eye Searchlight Watchtower
      if (def.searchlight) {
        const sl = def.searchlight;
        const towerIronMat = trackM(
          new THREE.MeshStandardMaterial({
            color: 0x1e2228,
            roughness: 0.72,
            metalness: 0.65,
          }),
        );
        // Dark brutalist iron tripod/column base
        const base = new THREE.Mesh(
          trackG(new THREE.CylinderGeometry(0.45, 0.78, 0.75, 6)),
          towerIronMat,
        );
        base.position.y = 0.375;
        const mast = new THREE.Mesh(
          trackG(new THREE.CylinderGeometry(0.18, 0.32, sl.towerHeight, 8)),
          towerIronMat,
        );
        mast.position.y = sl.towerHeight * 0.5;
        mast.castShadow = true;

        // Rotating spotlight turret housing + volumetric cone pointing along local +Z
        const slPivot = new THREE.Group();
        slPivot.position.y = sl.towerHeight;

        const hood = new THREE.Mesh(
          trackG(new THREE.BoxGeometry(0.86, 0.72, 1.05)),
          towerIronMat,
        );
        hood.position.set(0, 0, 0.08);
        hood.castShadow = true;

        const eyeMat = trackM(
          new THREE.MeshStandardMaterial({
            color: 0xfff3c4,
            emissive: 0xffb347,
            emissiveIntensity: 1.5,
            roughness: 0.2,
            metalness: 0.1,
          }),
        );
        const eyeLens = new THREE.Mesh(
          trackG(new THREE.SphereGeometry(0.28, 12, 10)),
          eyeMat,
        );
        eyeLens.scale.set(1, 1, 0.55);
        eyeLens.position.set(0, 0, 0.56);

        // Volumetric cone radiating outward along +Z and sloped slightly downward onto deck
        const coneLen = sl.range;
        const coneRad = Math.tan(sl.halfAngle) * coneLen;
        const coneMat = trackM(
          new THREE.MeshBasicMaterial({
            color: 0xffdf99,
            transparent: true,
            opacity: 0.19,
            side: THREE.DoubleSide,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          }),
        );
        const coneGeo = trackG(new THREE.ConeGeometry(coneRad, coneLen, 16, 1, true));
        // Default ConeGeometry tip is at +Y, base at -Y -> shift so tip sits at pivot origin and extends along +Z
        coneGeo.translate(0, -coneLen * 0.5, 0);
        coneGeo.rotateX(-Math.PI * 0.5);
        const cone = new THREE.Mesh(coneGeo, coneMat);
        cone.position.set(0, -0.05, 0.45);
        cone.rotation.x = Math.atan2(sl.towerHeight * 0.52, coneLen);

        // Subtle sweeping ground ring halo on the deck
        const groundHalo = new THREE.Mesh(
          trackG(new THREE.RingGeometry(0.75, 1.02, 20)),
          trackM(
            new THREE.MeshBasicMaterial({
              color: 0xffb347,
              transparent: true,
              opacity: 0.34,
              side: THREE.DoubleSide,
              depthWrite: false,
            }),
          ),
        );
        groundHalo.rotation.x = -Math.PI * 0.5;
        groundHalo.position.y = 0.04;

        slPivot.add(hood, eyeLens, cone);
        solidGroup.add(base, mast, groundHalo, slPivot);
        vis.searchlightPivot = slPivot;
        vis.searchlightConeMat = coneMat;
        vis.searchlightEyeMat = eyeMat;
      }

      // INSIDE: Heavy Hydraulic Iron Piston Drop-Press
      if (def.piston) {
        const ps = def.piston;
        const darkSteelMat = trackM(
          new THREE.MeshStandardMaterial({
            color: 0x262930,
            roughness: 0.62,
            metalness: 0.72,
          }),
        );
        const gantryH = ps.liftHeight + 2.35;
        const gx = ps.width * 0.5 + 0.36;
        const gz = ps.depth * 0.5 + 0.36;
        const colGeo = trackG(new THREE.BoxGeometry(0.38, gantryH, 0.38));
        const corners: [number, number][] = [
          [-gx, -gz],
          [gx, -gz],
          [-gx, gz],
          [gx, gz],
        ];
        for (const [cx, cz] of corners) {
          const col = new THREE.Mesh(colGeo, darkSteelMat);
          col.position.set(cx, gantryH * 0.5, cz);
          col.castShadow = true;
          solidGroup.add(col);
        }
        // Overhead steel bridge cap
        const cap = new THREE.Mesh(
          trackG(new THREE.BoxGeometry(ps.width + 1.25, 0.58, ps.depth + 1.25)),
          darkSteelMat,
        );
        cap.position.y = gantryH;
        solidGroup.add(cap);

        // Floor hazard footprint frame so players instantly see the crush zone
        const padFrame = new THREE.Mesh(
          trackG(new THREE.BoxGeometry(ps.width + 0.16, 0.05, ps.depth + 0.16)),
          trackM(
            new THREE.MeshBasicMaterial({
              color: 0x3b2416,
              transparent: true,
              opacity: 0.65,
            }),
          ),
        );
        padFrame.position.y = 0.025;
        solidGroup.add(padFrame);

        // Moving piston ram head + hydraulic rod + glowing warning edge rim
        const pHead = new THREE.Group();
        pHead.position.y = ps.liftHeight;
        const block = new THREE.Mesh(
          trackG(new THREE.BoxGeometry(ps.width, 1.35, ps.depth)),
          darkSteelMat,
        );
        block.position.y = 0.675;
        block.castShadow = true;

        const edgeMat = trackM(
          new THREE.MeshStandardMaterial({
            color: 0xff8c2b,
            emissive: 0xd9480f,
            emissiveIntensity: 0.55,
            roughness: 0.35,
            metalness: 0.5,
          }),
        );
        const edgeRim = new THREE.Mesh(
          trackG(new THREE.BoxGeometry(ps.width + 0.1, 0.22, ps.depth + 0.1)),
          edgeMat,
        );
        edgeRim.position.y = 0.14;

        const rod = new THREE.Mesh(
          trackG(new THREE.CylinderGeometry(0.32, 0.32, ps.liftHeight + 1.4, 10)),
          mats.materials.steel,
        );
        rod.position.y = 1.35 + (ps.liftHeight + 1.4) * 0.5;

        pHead.add(block, edgeRim, rod);
        solidGroup.add(pHead);
        vis.pistonHead = pHead;
        vis.pistonEdgeMat = edgeMat;
      }

      // INSIDE: Low Sonic Shockwave Pulse Ring Generator
      if (def.shockwave) {
        const coreBase = new THREE.Mesh(
          trackG(new THREE.CylinderGeometry(0.68, 0.92, 0.42, 16)),
          trackM(
            new THREE.MeshStandardMaterial({
              color: 0x20252c,
              roughness: 0.5,
              metalness: 0.78,
            }),
          ),
        );
        coreBase.position.y = 0.21;
        const coreGlow = new THREE.Mesh(
          trackG(new THREE.SphereGeometry(0.36, 12, 10)),
          trackM(
            new THREE.MeshStandardMaterial({
              color: 0xff6b57,
              emissive: 0xe63946,
              emissiveIntensity: 1.4,
              roughness: 0.2,
            }),
          ),
        );
        coreGlow.position.y = 0.46;

        const ringMat = trackM(
          new THREE.MeshBasicMaterial({
            color: 0xff6b57,
            transparent: true,
            opacity: 0.85,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          }),
        );
        const shockRing = new THREE.Mesh(
          trackG(new THREE.TorusGeometry(1, 0.14, 8, 32)),
          ringMat,
        );
        shockRing.rotation.x = Math.PI * 0.5;
        shockRing.position.y = 0.34;
        shockRing.visible = false;

        solidGroup.add(coreBase, coreGlow, shockRing);
        vis.shockwaveRing = shockRing;
        vis.shockwaveMat = ringMat;
      }

      // LITTLE NIGHTMARES: Swaying Iron Shepherd-Hook Lantern Cage
      if (def.lanternCage) {
        const lc = def.lanternCage;
        const ironMat = trackM(
          new THREE.MeshStandardMaterial({
            color: 0x1b1e23,
            roughness: 0.78,
            metalness: 0.65,
          }),
        );
        const cornerX = def.w * 0.43;
        const cornerZ = -def.d * 0.43;
        const pole = new THREE.Mesh(
          trackG(new THREE.CylinderGeometry(0.08, 0.13, lc.height, 6)),
          ironMat,
        );
        pole.position.set(cornerX, lc.height * 0.5, cornerZ);
        const arm = new THREE.Mesh(
          trackG(new THREE.BoxGeometry(1.7, 0.12, 0.12)),
          ironMat,
        );
        arm.position.set(cornerX - 0.78, lc.height, cornerZ);

        // Hanging swinging cage pivot
        const cagePivot = new THREE.Group();
        cagePivot.position.set(cornerX - 1.55, lc.height, cornerZ);

        const chainLen = 2.1;
        const chain = new THREE.Mesh(
          trackG(new THREE.CylinderGeometry(0.03, 0.03, chainLen, 5)),
          ironMat,
        );
        chain.position.y = -chainLen * 0.5;

        const cageCapTop = new THREE.Mesh(
          trackG(new THREE.CylinderGeometry(0.22, 0.44, 0.24, 6)),
          ironMat,
        );
        cageCapTop.position.y = -chainLen;
        const cageCapBot = new THREE.Mesh(
          trackG(new THREE.CylinderGeometry(0.42, 0.2, 0.22, 6)),
          ironMat,
        );
        cageCapBot.position.y = -chainLen - 0.88;

        const barGeo = trackG(new THREE.CylinderGeometry(0.025, 0.025, 0.82, 4));
        for (let b = 0; b < 4; b++) {
          const ang = (b / 4) * Math.PI * 2 + Math.PI * 0.25;
          const bar = new THREE.Mesh(barGeo, ironMat);
          bar.position.set(Math.cos(ang) * 0.32, -chainLen - 0.44, Math.sin(ang) * 0.32);
          cagePivot.add(bar);
        }

        const flameCore = new THREE.Mesh(
          trackG(new THREE.SphereGeometry(0.22, 10, 8)),
          trackM(
            new THREE.MeshBasicMaterial({
              color: 0xffc66b,
            }),
          ),
        );
        flameCore.position.y = -chainLen - 0.46;

        const warmGlow = new THREE.Mesh(
          trackG(new THREE.SphereGeometry(0.62, 10, 8)),
          trackM(
            new THREE.MeshBasicMaterial({
              color: 0xff9e3d,
              transparent: true,
              opacity: 0.22,
              depthWrite: false,
              blending: THREE.AdditiveBlending,
            }),
          ),
        );
        warmGlow.position.y = -chainLen - 0.46;

        cagePivot.add(chain, cageCapTop, cageCapBot, flameCore, warmGlow);
        solidGroup.add(pole, arm, cagePivot);
        vis.lanternCagePivot = cagePivot;
      }

      // Add unmistakable stage-distinct architecture & props after each checkpoint
      const zoneIdx =
        def.y < location.zones[0].maxY
          ? 0
          : def.y < location.zones[1].maxY
            ? 1
            : def.y < location.zones[2].maxY
              ? 2
              : 3;
      addStageDistinctProps(
        solidGroup,
        def,
        i,
        zoneIdx,
        mats,
        location,
        spinners,
        floaters,
        pennants,
        trackG,
        trackM,
      );
    }

    // Landmark islands (start arch, checkpoints, summit) stay at higher detail longer
    const isLandmark = def.kind === 'island' || def.kind === 'checkpoint' || def.kind === 'summit';
    lod.addLevel(solidGroup, 0);
    lod.addLevel(midGroup, isLandmark ? 62 : 38);
    lod.addLevel(lowGroup, isLandmark ? 120 : 84);
    lod.frustumCulled = false;
    group.add(lod);

    worldGroup.add(group);
    platformVisuals.set(def.id, vis);
  }

  // =========================================================
  // INSTANCED FLUFFY CUMULUS CLOUD CLUSTERS + DISTANT CRAGS
  // =========================================================
  const cloudGeo = new THREE.IcosahedronGeometry(1, 2);
  disposableGeos.push(cloudGeo);

  const seaClusters = 65;
  const ringClusters = 36;
  const puffsPerCluster = 4;
  const totalClouds = (seaClusters + ringClusters) * puffsPerCluster;
  const cloudMesh = new THREE.InstancedMesh(cloudGeo, mats.cloud, totalClouds);
  cloudMesh.frustumCulled = false;

  const cloudItems: CloudDriftItem[] = [];
  const dummy = new THREE.Object3D();
  const cColor = new THREE.Color();

  const pushCluster = (
    radius: number,
    angle: number,
    baseY: number,
    scaleBase: number,
    speed: number,
    bobPhase: number,
  ) => {
    const cx = Math.cos(angle) * radius;
    const cz = Math.sin(angle) * radius;
    const puffOffsets = [
      [0, 0.28, 0, 1.05, 0.58, 0.92],
      [-0.78, -0.04, 0.15, 0.78, 0.44, 0.74],
      [0.82, 0.02, -0.18, 0.84, 0.48, 0.78],
      [0.12, -0.08, 0.65, 0.72, 0.4, 0.72],
    ];
    for (let k = 0; k < puffsPerCluster; k++) {
      const [ox, oy, oz, px, py, pz] = puffOffsets[k];
      const wx = cx + ox * scaleBase;
      const wy = baseY + oy * scaleBase;
      const wz = cz + oz * scaleBase;
      const pAng = Math.atan2(wz, wx);
      const pRad = Math.hypot(wx, wz);
      const idx = cloudItems.length;
      cloudItems.push({
        baseX: wx,
        baseY: wy,
        baseZ: wz,
        angle: pAng,
        radius: pRad,
        speed,
        sx: px * scaleBase,
        sy: py * scaleBase,
        sz: pz * scaleBase,
        bobPhase,
      });
      // Sunlit warm cream crown, soft sky-blue lower belly
      const isTop = k === 0;
      const shade = isTop ? 0.99 : 0.89 + k * 0.015;
      cColor.setRGB(shade, shade * 0.99, Math.min(1, shade * (isTop ? 0.97 : 1.04)));
      cloudMesh.setColorAt(idx, cColor);
    }
  };

  // Vast sunlit cumulus cloud sea below
  for (let i = 0; i < seaClusters; i++) {
    const r = 18 + Math.sqrt(i / seaClusters) * 235;
    const angle = i * 2.39996 + Math.sin(i * 0.4) * 0.3;
    const scaleBase = 9.5 + (i % 4) * 3.8 + Math.random() * 5;
    const y = -18 - Math.random() * 8 - (r > 130 ? (r - 130) * 0.05 : 0);
    pushCluster(r, angle, y, scaleBase, 0.006 + Math.random() * 0.009, Math.random() * Math.PI * 2);
  }

  // Towering altitude cumulus/smoke/frost cloud ring framing the vertical climb
  for (let i = 0; i < ringClusters; i++) {
    const t = i / ringClusters;
    const y = 8 + t * (location.summitAltitude + 45);
    const radius = 48 + (i % 5) * 14 + Math.random() * 28;
    const angle = i * 1.9 + Math.random() * 0.4;
    const scaleBase = 6.2 + (i % 3) * 2.6 + Math.random() * 3.2;
    pushCluster(rSafe(radius), angle, y, scaleBase, 0.012 + Math.random() * 0.018, Math.random() * Math.PI * 2);
  }

  function rSafe(v: number): number {
    return Math.max(42, v);
  }

  for (let i = 0; i < cloudItems.length; i++) {
    const c = cloudItems[i];
    dummy.position.set(c.baseX, c.baseY, c.baseZ);
    dummy.scale.set(c.sx, c.sy, c.sz);
    dummy.rotation.set(0, c.angle, 0);
    dummy.updateMatrix();
    cloudMesh.setMatrixAt(i, dummy.matrix);
  }
  cloudMesh.instanceMatrix.needsUpdate = true;
  if (cloudMesh.instanceColor) cloudMesh.instanceColor.needsUpdate = true;
  worldGroup.add(cloudMesh);

  // =========================================================
  // 4-LAYER SKYBOUND MULTI-BACKGROUND PARALLAX ARCHITECTURE
  // Floating mini-sanctuaries, broken aqueducts, tilted spires & colossal sky halo rings
  // =========================================================
  const parallaxGroup = new THREE.Group();
  const islTopGeo = trackG(new THREE.CylinderGeometry(1, 0.72, 0.8, 7));
  const islRockGeo = trackG(new THREE.ConeGeometry(0.95, 2.6, 6));
  const templePillarGeo = trackG(new THREE.BoxGeometry(0.35, 3.2, 0.35));
  const aqueductGeo = trackG(new THREE.BoxGeometry(10, 1.1, 1.8));
  const ringMat = trackM(
    new THREE.MeshStandardMaterial({
      color: location.shaderMode === 'aurora' ? 0x62d9e8 : location.shaderMode === 'ember' ? 0xd97336 : 0xe8bf68,
      metalness: 0.8,
      roughness: 0.28,
      emissive: location.shaderMode === 'aurora' ? 0x165e6b : location.shaderMode === 'ember' ? 0x5c200b : 0x4d3a14,
      emissiveIntensity: 0.35,
    }),
  );

  // Layer 1 (near-mid y=12..26): Floating mini-temples & aqueduct fragments
  const layer1Count = isMobile ? 6 : 9;
  for (let i = 0; i < layer1Count; i++) {
    const a = (i / layer1Count) * Math.PI * 2 + 0.32;
    const dist = 62 + (i % 3) * 14;
    const y = 10 + (i % 4) * 5.2;
    const isl = new THREE.Group();
    isl.position.set(Math.cos(a) * dist, y, Math.sin(a) * dist);
    isl.rotation.y = -a;
    const sc = 4.6 + (i % 3) * 1.9;
    const deck = new THREE.Mesh(islTopGeo, mats.materials.travertine);
    deck.scale.set(sc, sc * 0.45, sc * 0.78);
    const rock = new THREE.Mesh(islRockGeo, mats.rockUnder);
    rock.rotation.x = Math.PI;
    rock.scale.set(sc * 0.9, sc * 0.75, sc * 0.75);
    rock.position.y = -sc * 1.1;
    isl.add(deck, rock);
    // Mini ruins silhouette on top
    if (i % 2 === 0) {
      const pL = new THREE.Mesh(templePillarGeo, mats.materials.marble);
      pL.position.set(-sc * 0.35, 2.2, 0);
      const pR = pL.clone();
      pR.position.x = sc * 0.35;
      const beam = new THREE.Mesh(aqueductGeo, mats.materials.terracotta);
      beam.scale.set(sc * 0.1, 0.85, 0.7);
      beam.position.set(0, 4.0, 0);
      isl.add(pL, pR, beam);
    } else {
      const span = new THREE.Mesh(aqueductGeo, mats.materials.travertine);
      span.scale.set(sc * 0.13, 1.0, 1.0);
      span.position.set(0, 2.1, 0);
      isl.add(span);
    }
    isl.frustumCulled = false;
    parallaxGroup.add(isl);
    floaters.push({ obj: isl, baseY: y, amp: 0.75, speed: 0.35 + (i % 3) * 0.08, phase: i * 1.4 });
  }

  // Layer 2 (mid y=42..68): Elevated monolith towers & sky bridges
  const layer2Count = isMobile ? 6 : 10;
  for (let i = 0; i < layer2Count; i++) {
    const a = (i / layer2Count) * Math.PI * 2 + 0.15;
    const dist = 94 + (i % 4) * 16;
    const y = 38 + (i % 4) * 9.5;
    const tower = new THREE.Group();
    tower.position.set(Math.cos(a) * dist, y, Math.sin(a) * dist);
    tower.rotation.set((i % 2 === 0 ? 1 : -1) * 0.06, -a, (i % 3 - 1) * 0.05);
    const body = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(4.5 + (i % 3) * 1.5, 22 + (i % 4) * 6, 4.5)),
      i % 2 === 0 ? mats.materials.marble : mats.materials.obsidian,
    );
    const cap = new THREE.Mesh(trackG(new THREE.ConeGeometry(4.2, 7.5, 4)), ringMat);
    cap.position.y = 14 + (i % 4) * 3;
    cap.rotation.y = Math.PI * 0.25;
    tower.add(body, cap);
    tower.frustumCulled = false;
    parallaxGroup.add(tower);
  }

  // Layer 3: BIOME-UNIQUE colossal background sky architecture!
  const ringCount = isMobile ? 6 : 8;
  if (location.shaderMode === 'ember') {
    // EMBER SPIRE: Colossal forged-iron canyon monolith ribs framing the molten climb!
    const ribMat = trackM(
      new THREE.MeshStandardMaterial({
        color: 0x261816,
        emissive: 0x7c2d12,
        emissiveIntensity: 0.35,
        roughness: 0.65,
        metalness: 0.55,
      }),
    );
    for (let i = 0; i < ringCount; i++) {
      const t = i / (ringCount - 1);
      const ry = 22 + t * (location.summitAltitude + 10);
      const rib = new THREE.Group();
      const leftPillar = new THREE.Mesh(trackG(new THREE.BoxGeometry(5.5, 44, 5.5)), ribMat);
      leftPillar.position.set(-64, 0, 0);
      const rightPillar = leftPillar.clone();
      rightPillar.position.x = 64;
      const cross = new THREE.Mesh(trackG(new THREE.BoxGeometry(132, 3.2, 4.0)), ringMat);
      cross.position.set(0, 18, 0);
      rib.add(leftPillar, rightPillar, cross);
      rib.position.y = ry;
      rib.rotation.y = (i % 2 === 0 ? 0.15 : -0.15);
      rib.frustumCulled = false;
      parallaxGroup.add(rib);
    }
  } else if (location.shaderMode === 'aurora') {
    // FROST SANCTUM: Shimmering vertical teal/emerald aurora curtain ribbons + polar portal frames!
    const curtainMat = trackM(
      new THREE.MeshBasicMaterial({
        color: 0x5eead4,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    for (let i = 0; i < ringCount; i++) {
      const a = (i / ringCount) * Math.PI * 2;
      const curtain = new THREE.Mesh(
        trackG(new THREE.PlaneGeometry(58, location.summitAltitude * 0.68)),
        curtainMat,
      );
      curtain.position.set(Math.cos(a) * 112, location.summitAltitude * 0.42, Math.sin(a) * 112);
      curtain.rotation.y = -a + Math.PI * 0.5;
      curtain.frustumCulled = false;
      parallaxGroup.add(curtain);
      skyRings.push({ obj: curtain, speed: 0.015 * (i % 2 === 0 ? 1 : -1), bobPhase: i * 1.1 });
    }
  } else {
    // SUNLIT CITADEL: Colossal golden sky halo rings scaling across the spiral megatower
    for (let i = 0; i < ringCount; i++) {
      const t = i / (ringCount - 1);
      const ry = 24 + t * (location.summitAltitude + 10);
      const rr = 58 + (i % 3) * 18;
      const rt = 0.65 + (i % 2) * 0.25;
      const rMesh = new THREE.Mesh(trackG(new THREE.TorusGeometry(rr, rt, 8, 48)), ringMat);
      rMesh.position.y = ry;
      rMesh.rotation.set(Math.PI * 0.5 + ((i % 2 === 0 ? 1 : -1) * 0.16), 0, ((i % 3 - 1) * 0.1));
      rMesh.frustumCulled = false;
      parallaxGroup.add(rMesh);
      skyRings.push({ obj: rMesh, speed: (i % 2 === 0 ? 1 : -1) * (0.032 + (i % 3) * 0.01), bobPhase: i * 1.5 });
    }
  }

  // Layer 4 (MULTIPLIED batched InstancedMesh Skybound background — huge scale, minimal draw calls!)
  const multiIslCount = isMobile ? 32 : 56;
  const multiIslDeck = new THREE.InstancedMesh(islTopGeo, mats.materials.travertine, multiIslCount);
  const multiIslRock = new THREE.InstancedMesh(islRockGeo, mats.rockUnder, multiIslCount);
  for (let i = 0; i < multiIslCount; i++) {
    const a = i * 2.39996 + 0.4;
    const dist = 68 + (i % 5) * 26 + ((i * 17) % 19);
    const y = -6 + ((i * 13) % Math.max(40, location.summitAltitude + 34));
    const sc = 3.2 + (i % 4) * 2.2;
    const x = Math.cos(a) * dist;
    const z = Math.sin(a) * dist;

    dummy.position.set(x, y, z);
    dummy.rotation.set(0, a, 0);
    dummy.scale.set(sc, sc * 0.42, sc * 0.85);
    dummy.updateMatrix();
    multiIslDeck.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, y - sc * 0.98, z);
    dummy.rotation.set(Math.PI, a, (i % 2 === 0 ? 1 : -1) * 0.06);
    dummy.scale.set(sc * 0.88, sc * 0.82, sc * 0.78);
    dummy.updateMatrix();
    multiIslRock.setMatrixAt(i, dummy.matrix);
  }
  multiIslDeck.instanceMatrix.needsUpdate = true;
  multiIslRock.instanceMatrix.needsUpdate = true;
  multiIslDeck.frustumCulled = false;
  multiIslRock.frustumCulled = false;
  parallaxGroup.add(multiIslDeck, multiIslRock);

  // Multiplied distant sky monolith towers (clean flat-topped ruins — NO crystal crowns!)
  const multiTowerCount = isMobile ? 16 : 26;
  const multiTowerGeo = trackG(new THREE.BoxGeometry(4.2, 20, 4.2));
  const multiTowers = new THREE.InstancedMesh(multiTowerGeo, mats.materials.travertine, multiTowerCount);
  for (let i = 0; i < multiTowerCount; i++) {
    const a = (i / multiTowerCount) * Math.PI * 2 + 0.11;
    const dist = 114 + (i % 4) * 32;
    const y = 8 + ((i * 19) % Math.max(40, location.summitAltitude + 26));
    const hs = 0.72 + (i % 4) * 0.42;
    const x = Math.cos(a) * dist;
    const z = Math.sin(a) * dist;

    dummy.position.set(x, y, z);
    dummy.rotation.set(0, -a, (i % 3 - 1) * 0.04);
    dummy.scale.set(0.85 + (i % 3) * 0.3, hs, 0.85 + (i % 3) * 0.3);
    dummy.updateMatrix();
    multiTowers.setMatrixAt(i, dummy.matrix);
  }
  multiTowers.instanceMatrix.needsUpdate = true;
  multiTowers.frustumCulled = false;
  parallaxGroup.add(multiTowers);
  worldGroup.add(parallaxGroup);

  const particles = createParticlePool(scene, 140);
  const detailField = buildDetailField(worldGroup, mats, location, isSoftwareGl, isMobile);

  return {
    group: worldGroup,
    sky,
    sea,
    platformVisuals,
    cloudMesh,
    cloudItems,
    pennants,
    spinners,
    floaters,
    skyRings,
    particles,
    detailField,
    lastCloudSync: -1,
    dispose: () => {
      detailField.dispose();
      scene.remove(worldGroup);
      scene.remove(particles.mesh);
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      matCache.forEach((m) => {
        m.map?.dispose();
        m.normalMap?.dispose();
        m.roughnessMap?.dispose();
        m.dispose();
      });
      sky.mesh.geometry.dispose();
      sky.material.dispose();
      sea.mesh.geometry.dispose();
      sea.material.dispose();
      particles.mesh.geometry.dispose();
      (particles.mesh.material as THREE.Material).dispose();
    },
  };
}

const _dummy = new THREE.Object3D();

export function syncWorldVisuals(
  world: WorldVisuals,
  platforms: RuntimePlatformState[],
  mats: MaterialLibrary,
  simTime: number,
  playerY: number,
  activeCheckpointIndex: number,
  dt: number,
  isMobile = false,
): void {
  world.sky.uniforms.uTime.value = simTime;
  world.sea.uniforms.uTime.value = simTime;
  mats.shaderTimeUniform.value = simTime;

  // Update dynamic platforms with strict zero-lag vertical culling for huge megatowers!
  const cullDistY = isMobile ? 64 : 88;
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    const vis = world.platformVisuals.get(p.id);
    if (!vis) continue;

    const dy = Math.abs(p.cy - playerY);
    const keepVisible =
      dy <= cullDistY || p.def.kind === 'summit' || p.def.kind === 'island';
    if (!keepVisible) {
      vis.group.visible = false;
      if (vis.guideLine) vis.guideLine.visible = false;
      continue;
    }
    if (vis.guideLine) vis.guideLine.visible = true;

    if (p.crumbleState === 'gone' || p.blinkState === 'gone') {
      if (vis.lod) vis.lod.visible = false;
      if (vis.ghostMesh) vis.ghostMesh.visible = true;
      mats.crumbleGhost.opacity = 0.34 + Math.sin(simTime * 8) * 0.18;
      vis.group.visible = true;
      vis.group.position.set(p.cx, p.cy, p.cz);
      vis.group.rotation.y = p.angle;
      continue;
    }
    if (vis.lod) vis.lod.visible = true;
    if (vis.ghostMesh) vis.ghostMesh.visible = false;
    vis.group.visible = true;

    let shakeX = 0;
    let shakeZ = 0;
    if (p.crumbleState === 'shaking') {
      shakeX = Math.sin(simTime * 52) * 0.14;
      shakeZ = Math.cos(simTime * 46) * 0.14;
      if (vis.mesh && vis.mesh.material !== mats.crumbleWarn) {
        vis.mesh.material = mats.crumbleWarn;
      }
    } else if (p.def.kind === 'crumble' && vis.mesh && vis.crumbleMatDefault && vis.mesh.material !== vis.crumbleMatDefault) {
      vis.mesh.material = vis.crumbleMatDefault;
    } else if (p.def.kind === 'blink' && vis.mesh) {
      if (p.blinkState === 'warn') {
        vis.mesh.material = mats.crumbleWarn;
      } else if (vis.blinkDefaultMat && vis.mesh.material !== vis.blinkDefaultMat) {
        vis.mesh.material = vis.blinkDefaultMat;
      }
    }

    vis.group.position.set(p.cx + shakeX, p.cy, p.cz + shakeZ);
    vis.group.rotation.y = p.angle;

    if (vis.sweeperGroup) {
      vis.sweeperGroup.rotation.y = p.sweeperAngle;
    }
    if (vis.windRings && p.def.wind) {
      const h = p.def.wind.height;
      for (let k = 0; k < vis.windRings.length; k++) {
        const wr = vis.windRings[k];
        const phase = ((simTime * 1.4 + k / vis.windRings.length) % 1);
        wr.position.y = phase * h;
        const sc = 0.85 + Math.sin(phase * Math.PI) * 0.25;
        wr.scale.set(sc, sc, 1);
      }
    }
    if (vis.ringGateMesh) {
      vis.ringGateMesh.rotation.z = simTime * 1.6;
      const ready = p.ringCooldown <= 0;
      vis.ringGateMesh.scale.setScalar(ready ? 1 + Math.sin(simTime * 3.8) * 0.05 : 0.78);
    }
    if (vis.boostMat) {
      vis.boostMat.emissiveIntensity = 0.75 + p.boostPulse * 1.6 + Math.sin(simTime * 6) * 0.2;
    }

    // Live animation: EMBER Conveyor tread bars
    if (vis.conveyorBars && p.def.conveyor) {
      const cv = p.def.conveyor;
      const alongX = Math.abs(cv.dirX) > Math.abs(cv.dirZ);
      const span = alongX ? p.def.w : p.def.d;
      const dirSign = (alongX ? cv.dirX : cv.dirZ) >= 0 ? 1 : -1;
      for (let k = 0; k < vis.conveyorBars.length; k++) {
        const phase = (((simTime * Math.abs(cv.speed) * 0.22 * dirSign + k / vis.conveyorBars.length) % 1) + 1) % 1;
        const pos = (phase - 0.5) * span * 0.88;
        vis.conveyorBars[k].position.x = alongX ? pos : 0;
        vis.conveyorBars[k].position.z = alongX ? 0 : pos;
      }
    }

    // Live animation: EMBER Erupting Geyser Vent
    if (vis.geyserColumn && vis.geyserCoreMat) {
      if (p.geyserState === 'erupt') {
        vis.geyserColumn.visible = true;
        const pulse = 0.92 + Math.sin(simTime * 22) * 0.12;
        vis.geyserColumn.scale.set(pulse, 1, pulse);
        vis.geyserCoreMat.color.setHex(0xffd27a);
      } else if (p.geyserState === 'warn') {
        vis.geyserColumn.visible = false;
        const blink = Math.sin(simTime * 20) > 0;
        vis.geyserCoreMat.color.setHex(blink ? 0xffae33 : 0xd9480f);
      } else {
        vis.geyserColumn.visible = false;
        vis.geyserCoreMat.color.setHex(0x6e1f0e);
      }
    }

    // Live animation: EMBER Swinging Iron Pendulum Hammer
    if (vis.pendulumPivot && p.def.pendulum) {
      if (p.def.pendulum.axis === 'x') {
        vis.pendulumPivot.rotation.z = p.pendulumAngle;
      } else {
        vis.pendulumPivot.rotation.x = -p.pendulumAngle;
      }
    }

    // Live animation: FROST Dynamic Tilting Seesaw Bridge
    if (vis.seesawGroup && p.def.seesaw) {
      if (p.def.seesaw.axis === 'x') {
        vis.seesawGroup.rotation.z = -p.seesawTilt;
      } else {
        vis.seesawGroup.rotation.x = p.seesawTilt;
      }
    }

    // Live animation: FROST Blizzard Crosswind Gust Ribbons
    if (vis.gustRibbons && p.def.gust) {
      const gt = p.def.gust;
      const mag = Math.hypot(gt.dirX, gt.dirZ) || 1;
      const dx = gt.dirX / mag;
      const dz = gt.dirZ / mag;
      for (let k = 0; k < vis.gustRibbons.length; k++) {
        const phase = ((simTime * 1.65 + k / vis.gustRibbons.length) % 1);
        const offset = (phase - 0.5) * gt.radius * 2.1;
        vis.gustRibbons[k].position.x = dx * offset;
        vis.gustRibbons[k].position.z = dz * offset;
      }
    }

    // Live animation: INSIDE / Little Nightmares Watcher Eye Searchlight
    if (vis.searchlightPivot && vis.searchlightConeMat && vis.searchlightEyeMat) {
      vis.searchlightPivot.rotation.y = p.searchlightAngle - p.angle;
      if (p.searchlightAlert) {
        vis.searchlightConeMat.color.setHex(0xff2e2e);
        vis.searchlightConeMat.opacity = 0.34 + Math.sin(simTime * 34) * 0.08;
        vis.searchlightEyeMat.color.setHex(0xff5252);
        vis.searchlightEyeMat.emissive.setHex(0xe60000);
        vis.searchlightEyeMat.emissiveIntensity = 2.4;
      } else {
        vis.searchlightConeMat.color.setHex(0xffdf99);
        vis.searchlightConeMat.opacity = 0.19;
        vis.searchlightEyeMat.color.setHex(0xfff3c4);
        vis.searchlightEyeMat.emissive.setHex(0xffb347);
        vis.searchlightEyeMat.emissiveIntensity = 1.45;
      }
    }

    // Live animation: INSIDE Heavy Hydraulic Piston Press
    if (vis.pistonHead && vis.pistonEdgeMat) {
      vis.pistonHead.position.y = p.pistonHeight;
      if (p.pistonState === 'slam') {
        vis.pistonEdgeMat.color.setHex(0xff3838);
        vis.pistonEdgeMat.emissive.setHex(0xc90000);
        vis.pistonEdgeMat.emissiveIntensity = 1.85;
      } else if (p.pistonState === 'warn') {
        const blink = Math.sin(simTime * 28) > 0;
        vis.pistonEdgeMat.color.setHex(blink ? 0xffc048 : 0xd9480f);
        vis.pistonEdgeMat.emissive.setHex(blink ? 0xff9f1a : 0x7f1d1d);
        vis.pistonEdgeMat.emissiveIntensity = blink ? 1.7 : 0.45;
      } else {
        vis.pistonEdgeMat.color.setHex(0xd9822b);
        vis.pistonEdgeMat.emissive.setHex(0x8a3a08);
        vis.pistonEdgeMat.emissiveIntensity = 0.42;
      }
    }

    // Live animation: INSIDE Low Sonic Shockwave Pulse Ring
    if (vis.shockwaveRing && vis.shockwaveMat && p.def.shockwave) {
      if (p.shockwaveActive && p.shockwaveRadius > 0.15) {
        vis.shockwaveRing.visible = true;
        vis.shockwaveRing.scale.setScalar(p.shockwaveRadius);
        const fade = Math.max(0.18, 1 - p.shockwaveRadius / p.def.shockwave.maxRadius);
        vis.shockwaveMat.opacity = fade * 0.92;
      } else {
        vis.shockwaveRing.visible = false;
      }
    }

    // Live animation: LITTLE NIGHTMARES Swaying Hanging Lantern Cage
    if (vis.lanternCagePivot && p.def.lanternCage) {
      const ph = p.def.lanternCage.phase;
      vis.lanternCagePivot.rotation.z = Math.sin(simTime * 1.45 + ph) * 0.14;
      vis.lanternCagePivot.rotation.x = Math.cos(simTime * 1.12 + ph * 0.7) * 0.08;
    }

    if (vis.bounceInner) {
      const pulse = p.bouncePulse;
      vis.bounceInner.position.y = 0.08 + pulse * 0.36;
      const sc = 1 + pulse * 0.16;
      vis.bounceInner.scale.set(sc, 1 + pulse * 0.45, sc);
    }

    if (p.def.kind === 'checkpoint') {
      const active = (p.def.checkpointIndex ?? 0) <= activeCheckpointIndex;
      const targetMat = active ? mats.checkpointActive : mats.checkpointIdle;
      if (vis.beaconOrb) {
        vis.beaconOrb.material = targetMat;
        vis.beaconOrb.rotation.y = simTime * (active ? 2.4 : 1.0);
        vis.beaconOrb.position.y = 2.35 + Math.sin(simTime * (active ? 3.2 : 1.9)) * 0.22;
        const orbScale = active ? 1.05 + Math.sin(simTime * 5.0) * 0.08 : 0.96;
        vis.beaconOrb.scale.setScalar(orbScale);
      }
      if (vis.beaconRing) {
        vis.beaconRing.material = targetMat;
        vis.beaconRing.rotation.z = simTime * (active ? 1.6 : 0.55);
      }
      if (vis.beaconRingOuter) {
        vis.beaconRingOuter.material = targetMat;
        vis.beaconRingOuter.rotation.z = -simTime * (active ? 1.85 : 0.65);
        vis.beaconRingOuter.rotation.x = Math.PI * 0.5 + Math.sin(simTime * (active ? 2.1 : 1.1)) * 0.28;
        vis.beaconRingOuter.position.y = active ? 1.6 + Math.sin(simTime * 2.8) * 0.35 : 1.35;
      }
      if (vis.beaconPulseRing && vis.beaconPulseMat) {
        const cycle = (simTime * (active ? 1.15 : 0.55)) % 1;
        const s = 0.85 + cycle * (active ? 1.45 : 0.75);
        vis.beaconPulseRing.scale.set(s, s, 1);
        vis.beaconPulseMat.color.setHex(active ? 0xffd56b : 0x73e2f5);
        vis.beaconPulseMat.opacity = (1 - cycle) * (active ? 0.72 : 0.32);
      }
      if (vis.beaconBeam && vis.beaconBeamMat) {
        vis.beaconBeamMat.color.setHex(active ? 0xffd268 : 0x73e2f5);
        vis.beaconBeamMat.opacity = active
          ? 0.14 + Math.sin(simTime * 3.8) * 0.05
          : 0.06 + Math.sin(simTime * 2.0) * 0.02;
        vis.beaconBeam.scale.set(
          active ? 1.05 + Math.sin(simTime * 3.2) * 0.05 : 0.8,
          active ? 1.2 : 0.7,
          active ? 1.05 + Math.sin(simTime * 3.2) * 0.05 : 0.8,
        );
      }
      if (vis.flagCloth) vis.flagCloth.material = targetMat;
    }

    if (vis.astrolabeOuter && vis.astrolabeInner && vis.beaconOrb) {
      vis.astrolabeOuter.rotation.y = simTime * 0.45;
      vis.astrolabeOuter.rotation.z = Math.sin(simTime * 0.3) * 0.25;
      vis.astrolabeInner.rotation.x = simTime * 0.72;
      vis.astrolabeInner.rotation.y = -simTime * 0.5;
      vis.beaconOrb.rotation.y = simTime * 1.2;
      vis.beaconOrb.position.y = 4.8 + Math.sin(simTime * 1.8) * 0.2;
    }
  }

  // Gentle wind wave on pennants & flags
  for (let i = 0; i < world.pennants.length; i++) {
    const f = world.pennants[i];
    f.rotation.y = Math.sin(simTime * 3.8 + i * 1.1) * 0.18;
  }

  // Spinning stage windmills, sundials, halos & obelisks
  for (let i = 0; i < world.spinners.length; i++) {
    const s = world.spinners[i];
    s.obj.rotation[s.axis] = simTime * s.speed;
  }

  // Gentle vertical bob on flames, floating obelisks & distant sanctuary islands
  for (let i = 0; i < world.floaters.length; i++) {
    const f = world.floaters[i];
    f.obj.position.y = f.baseY + Math.sin(simTime * f.speed + f.phase) * f.amp;
  }

  // Monumental rotating halo sky-rings framing the multi-layer background
  for (let i = 0; i < world.skyRings.length; i++) {
    const r = world.skyRings[i];
    r.obj.rotation.z = Math.sin(simTime * r.speed + r.bobPhase) * 0.18 + simTime * r.speed * 0.25;
  }

  // Slowly orbit atmospheric clouds around the tower (throttled ~12Hz to keep Sprint silky smooth)
  if (world.lastCloudSync < 0 || simTime - world.lastCloudSync >= (isMobile ? 0.085 : 0.05)) {
    world.lastCloudSync = simTime;
    for (let i = 0; i < world.cloudItems.length; i++) {
      const c = world.cloudItems[i];
      const ang = c.angle + simTime * c.speed;
      _dummy.position.set(
        Math.cos(ang) * c.radius,
        c.baseY + Math.sin(simTime * 0.35 + c.bobPhase) * 0.9,
        Math.sin(ang) * c.radius,
      );
      _dummy.rotation.set(0, ang * 0.4, 0);
      _dummy.scale.set(c.sx, c.sy, c.sz);
      _dummy.updateMatrix();
      world.cloudMesh.setMatrixAt(i, _dummy.matrix);
    }
    world.cloudMesh.instanceMatrix.needsUpdate = true;
  }

  updateDetailField(world.detailField, simTime);
  world.particles.update(dt);
}
