import * as THREE from 'three';
import { createContactShadowTexture, type MaterialLibrary } from './pbrMaterials';
import type { LocationDef, PlatformDef, RuntimePlatformState, SkyShaderMode } from './types';

export interface PlayerRig {
  root: THREE.Group;
  bodyTilt: THREE.Group;
  torso: THREE.Mesh;
  headGroup: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  scarfSegments: THREE.Mesh[];
  packLightMat: THREE.MeshStandardMaterial;
  shadowDisc: THREE.Mesh;
  shadowMat: THREE.MeshBasicMaterial;
  dispose: () => void;
}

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
  astrolabeOuter?: THREE.Mesh;
  astrolabeInner?: THREE.Mesh;
  crumbleMatDefault?: THREE.Material;
  guideLine?: THREE.Mesh;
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
  wispMesh: THREE.InstancedMesh;
  wispData: { x: number; y: number; z: number; speed: number; phase: number }[];
  pennants: THREE.Mesh[];
  particles: ParticlePool;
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

export function createPlayerRig(
  mats: MaterialLibrary,
  scene: THREE.Scene,
  accentColorHex?: string,
): PlayerRig {
  const root = new THREE.Group();
  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  const localMats: THREE.Material[] = [];
  const accentMat = accentColorHex
    ? new THREE.MeshStandardMaterial({
        color: new THREE.Color(accentColorHex),
        roughness: 0.72,
        metalness: 0.06,
        side: THREE.DoubleSide,
      })
    : mats.fabricRed;
  if (accentColorHex) localMats.push(accentMat);

  const jacketMat = accentColorHex
    ? new THREE.MeshStandardMaterial({
        color: new THREE.Color(accentColorHex).multiplyScalar(0.55),
        roughness: 0.76,
        metalness: 0.1,
      })
    : mats.fabricSlate;
  if (accentColorHex) localMats.push(jacketMat);

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xe3b896,
    roughness: 0.68,
    metalness: 0.0,
  });
  localMats.push(skinMat);

  const bootMat = mats.leather;
  const packLightMat = new THREE.MeshStandardMaterial({
    color: accentColorHex ? new THREE.Color(accentColorHex) : 0x73e2f5,
    emissive: accentColorHex ? new THREE.Color(accentColorHex) : 0x3ec8e8,
    emissiveIntensity: 0.95,
    roughness: 0.22,
    metalness: 0.4,
  });
  localMats.push(packLightMat);

  const visorLensMat = new THREE.MeshStandardMaterial({
    color: accentColorHex ? new THREE.Color(accentColorHex) : 0x3ec8e8,
    emissive: accentColorHex ? new THREE.Color(accentColorHex) : 0x1c7a9c,
    emissiveIntensity: 0.45,
    roughness: 0.12,
    metalness: 0.85,
  });
  localMats.push(visorLensMat);

  // Legs (hip-pivoted for natural distance-synced stride)
  const makeLeg = (xOff: number): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(xOff, 0.72, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.42, 0.24), jacketMat);
    thigh.position.y = -0.2;
    thigh.castShadow = !accentColorHex;
    const calf = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.32, 0.21), bootMat);
    calf.position.y = -0.49;
    calf.castShadow = !accentColorHex;
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.32), bootMat);
    foot.position.set(0, -0.66, -0.05);
    foot.castShadow = !accentColorHex;
    g.add(thigh, calf, foot);
    return g;
  };
  const legL = makeLeg(-0.14);
  const legR = makeLeg(0.14);
  bodyTilt.add(legL, legR);

  // Sculpted Torso (expedition jacket + harness + belt)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.62, 0.32), jacketMat);
  torso.position.y = 1.03;
  torso.castShadow = !accentColorHex;
  bodyTilt.add(torso);

  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.345), mats.materials.travertine);
  chestPlate.position.set(0, 1.09, 0);
  bodyTilt.add(chestPlate);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.09, 0.345), bootMat);
  belt.position.set(0, 0.76, 0);
  bodyTilt.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.05), mats.brass);
  buckle.position.set(0, 0.76, -0.18);
  bodyTilt.add(buckle);

  // Backpack + brass altimeter ring
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.44, 0.19), mats.leather);
  pack.position.set(0, 1.07, 0.24);
  pack.castShadow = !accentColorHex;
  bodyTilt.add(pack);

  const packRim = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.025, 8, 18), mats.brass);
  packRim.position.set(0, 1.1, 0.34);
  bodyTilt.add(packRim);

  const packCore = new THREE.Mesh(new THREE.CircleGeometry(0.08, 16), packLightMat);
  packCore.position.set(0, 1.1, 0.345);
  bodyTilt.add(packCore);

  // Arms (shoulder-pivoted)
  const makeArm = (xOff: number): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(xOff, 1.28, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.42, 0.18), jacketMat);
    upper.position.y = -0.18;
    upper.castShadow = !accentColorHex;
    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.22, 0.16), bootMat);
    glove.position.y = -0.46;
    glove.castShadow = !accentColorHex;
    g.add(upper, glove);
    return g;
  };
  const armL = makeArm(-0.36);
  const armR = makeArm(0.36);
  bodyTilt.add(armL, armR);

  // Head + Cowl + Brass Visor Goggles
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.5, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), skinMat);
  head.castShadow = !accentColorHex;
  const cowl = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
    accentMat,
  );
  cowl.rotation.x = 0.25;
  cowl.position.y = 0.02;
  const visorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.1), mats.brass);
  visorFrame.position.set(0, 0.04, -0.17);
  const visorLens = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.03), visorLensMat);
  visorLens.position.set(0, 0.04, -0.22);
  headGroup.add(head, cowl, visorFrame, visorLens);
  bodyTilt.add(headGroup);

  // Collar + 3-segment wind-reactive trailing scarf
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.055, 8, 16), accentMat);
  collar.rotation.x = Math.PI * 0.5;
  collar.position.set(0, 1.34, 0);
  bodyTilt.add(collar);

  const scarfSegments: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const seg = new THREE.Mesh(new THREE.BoxGeometry(0.2 - i * 0.03, 0.04, 0.34), accentMat);
    seg.castShadow = !accentColorHex;
    seg.position.set(0, 1.31, 0.28 + i * 0.26);
    bodyTilt.add(seg);
    scarfSegments.push(seg);
  }

  scene.add(root);

  // Projected radial contact shadow disc for razor-sharp 3D platform depth judgment
  const shadowTex = createContactShadowTexture();
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.45), shadowMat);
  shadowDisc.rotation.x = -Math.PI * 0.5;
  shadowDisc.renderOrder = 1;
  scene.add(shadowDisc);

  return {
    root,
    bodyTilt,
    torso,
    headGroup,
    armL,
    armR,
    legL,
    legR,
    scarfSegments,
    packLightMat,
    shadowDisc,
    shadowMat,
    dispose: () => {
      scene.remove(root);
      scene.remove(shadowDisc);
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
      });
      shadowDisc.geometry.dispose();
      shadowTex.dispose();
      shadowMat.dispose();
      localMats.forEach((m) => m.dispose());
    },
  };
}

function makeScaledMaterial(
  base: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  w: number,
  d: number,
  tintHex?: number,
): THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial {
  const m = base.clone();
  const rx = Math.max(1, Math.round(w / 3.2));
  const ry = Math.max(1, Math.round(d / 3.2));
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
  return m;
}

function addDecor(
  group: THREE.Group,
  def: PlatformDef,
  mats: MaterialLibrary,
  pennants: THREE.Mesh[],
  extraRef: Partial<PlatformVisual>,
): void {
  const hw = def.w * 0.5;
  const hd = def.d * 0.5;

  if (def.decor === 'arch') {
    // Ancient stone victory arch framing the initial jump forward (-Z)!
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
  } else if (def.decor === 'flag') {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 3.8, 8), mats.brass);
    pole.position.set(hw - 1.0, 1.9, -hd + 1.0);
    pole.castShadow = true;
    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), mats.beaconGlow);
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
    const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.25, 0), mats.foliage);
    crown1.position.set(hw - 1.2, 2.6, hd - 1.3);
    crown1.scale.set(1.15, 0.78, 1.1);
    crown1.castShadow = true;
    const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 0), mats.foliage);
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
    const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), mats.beaconGlow);
    lantern.position.set(hw - 1.28, 2.25, hd - 0.85);
    group.add(post, arm, lantern);
  } else if (def.decor === 'ring') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.09, 10, 28), mats.brass);
    ring.position.set(0, 1.65, 0);
    ring.rotation.y = Math.PI * 0.25;
    ring.castShadow = true;
    group.add(ring);
  } else if (def.decor === 'astrolabe') {
    // Grand Sky Crown Summit Monument!
    const numCols = 6;
    const radius = 4.9;
    for (let i = 0; i < numCols; i++) {
      const a = (i / numCols) * Math.PI * 2;
      const cx = Math.cos(a) * radius;
      const cz = Math.sin(a) * radius;
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.44, 5.2, 12),
        mats.materials.marble,
      );
      col.position.set(cx, 2.6, cz);
      col.castShadow = true;
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.4, 1.05), mats.brass);
      base.position.set(cx, 0.2, cz);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.42, 1.1), mats.brass);
      cap.position.set(cx, 5.3, cz);
      group.add(col, base, cap);
    }

    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.3, 1.8, 1.2, 12),
      mats.materials.obsidian,
    );
    pedestal.position.y = 0.6;
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.16, 12, 36), mats.brass);
    outerRing.position.y = 4.4;
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.12, 12, 32), mats.brass);
    innerRing.position.y = 4.4;
    innerRing.rotation.x = Math.PI * 0.35;
    const crownCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 1), mats.beaconGlow);
    crownCore.position.y = 4.4;

    // Towering Sky Beacon Beam visible from far below
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.9, 65, 14, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffd578,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    beam.position.y = 36;

    extraRef.astrolabeOuter = outerRing;
    extraRef.astrolabeInner = innerRing;
    extraRef.beaconOrb = crownCore;
    group.add(pedestal, outerRing, innerRing, crownCore, beam);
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
): WorldVisuals {
  mats.setLocationTheme(location.shaderMode);

  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  const sky = createSkyDome(location.shaderMode);
  worldGroup.add(sky.mesh);

  const sea = createShaderSeaPlane(location);
  worldGroup.add(sea.mesh);

  const platformVisuals = new Map<string, PlatformVisual>();
  const pennants: THREE.Mesh[] = [];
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

      const armMat = makeScaledMaterial(mats.materials[def.material], r.length, r.width);
      disposableMats.push(armMat);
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
      );
      disposableMats.push(mat);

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
        // Multi-tiered rocky crag cluster instead of a single sharp gray cone
        const baseR = Math.min(def.w, def.d) * 0.56;
        const mainRock = new THREE.Mesh(
          new THREE.DodecahedronGeometry(baseR, 0),
          mats.rockUnder,
        );
        mainRock.scale.set(1.06, (def.h * 0.95) / Math.max(1, baseR), 1.02);
        mainRock.position.y = -def.h - def.h * 0.25;
        mainRock.rotation.y = i * 0.9;
        solidGroup.add(mainRock);

        const midRock = mainRock.clone();
        midGroup.add(midRock);

        const rockAngles = [0.4, 2.2, 4.1, 5.4];
        for (let rIdx = 0; rIdx < 3; rIdx++) {
          const ra = rockAngles[rIdx] + i * 0.5;
          const subR = baseR * (0.48 + (rIdx % 2) * 0.14);
          const subRock = new THREE.Mesh(
            new THREE.DodecahedronGeometry(subR, 0),
            mats.rockUnder,
          );
          subRock.scale.set(0.95, 1.35 + (rIdx % 2) * 0.35, 0.95);
          subRock.position.set(
            Math.cos(ra) * baseR * 0.45,
            -def.h - def.h * (0.35 + rIdx * 0.16),
            Math.sin(ra) * baseR * 0.45,
          );
          subRock.rotation.set(rIdx * 0.25, ra, rIdx * 0.18);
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
      }

      if (def.kind === 'checkpoint') {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(2.1, 0.11, 10, 32),
          mats.checkpointIdle,
        );
        ring.rotation.x = Math.PI * 0.5;
        ring.position.y = 0.08;
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), mats.checkpointIdle);
        orb.position.set(-def.w * 0.34, 2.2, -def.d * 0.34);
        const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.8, 10), mats.brass);
        stand.position.set(-def.w * 0.34, 0.9, -def.d * 0.34);
        vis.beaconOrb = orb;
        vis.beaconRing = ring;
        solidGroup.add(ring, stand, orb);
        midGroup.add(orb.clone());
      }

      if (def.decor) {
        addDecor(solidGroup, def, mats, pennants, vis);
        // Keep the towering golden summit beacon beam ALWAYS visible across all LOD tiers!
        if (def.decor === 'astrolabe') {
          const farBeam = new THREE.Mesh(
            new THREE.CylinderGeometry(0.45, 0.9, 65, 10, 1, true),
            new THREE.MeshBasicMaterial({
              color: 0xffd578,
              transparent: true,
              opacity: 0.24,
              side: THREE.DoubleSide,
              depthWrite: false,
            }),
          );
          farBeam.position.y = 36;
          farBeam.frustumCulled = false;
          midGroup.add(farBeam);
          lowGroup.add(farBeam.clone());
        }
      }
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

  // Distant floating rocky archipelagos (kept off center sightline!)
  const spireGeo = new THREE.DodecahedronGeometry(9.5, 0);
  disposableGeos.push(spireGeo);
  const spireCount = 10;
  const spires = new THREE.InstancedMesh(spireGeo, mats.rockUnder, spireCount);
  for (let i = 0; i < spireCount; i++) {
    const a = 0.55 + (i / spireCount) * (Math.PI * 2 - 1.1);
    const angleShifted = a - Math.PI * 0.5;
    const dist = 128 + (i % 3) * 32;
    const h = 14 + (i % 4) * 34;
    dummy.position.set(Math.cos(angleShifted) * dist, h, Math.sin(angleShifted) * dist);
    dummy.rotation.set(i * 0.3, angleShifted, (i % 2 === 0 ? 1 : -1) * 0.14);
    const s = 0.8 + (i % 3) * 0.35;
    dummy.scale.set(s, s * 1.9, s * 0.9);
    dummy.updateMatrix();
    spires.setMatrixAt(i, dummy.matrix);
  }
  spires.instanceMatrix.needsUpdate = true;
  spires.frustumCulled = false;
  spires.computeBoundingSphere();
  worldGroup.add(spires);

  // Rising atmospheric wind-wisps / ember sparks / frost crystals
  const wispGeo = new THREE.BoxGeometry(0.06, 2.8, 0.06);
  const wispMat = new THREE.MeshBasicMaterial({
    color: location.wispColor,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const wispCount = 54;
  const wispMesh = new THREE.InstancedMesh(wispGeo, wispMat, wispCount);
  wispMesh.frustumCulled = false;
  const wispData = Array.from({ length: wispCount }, () => ({
    x: (Math.random() - 0.5) * 44,
    y: Math.random() * 48,
    z: (Math.random() - 0.5) * 44,
    speed: 4 + Math.random() * 6,
    phase: Math.random() * Math.PI * 2,
  }));
  worldGroup.add(wispMesh);

  const particles = createParticlePool(scene, 140);

  return {
    group: worldGroup,
    sky,
    sea,
    platformVisuals,
    cloudMesh,
    cloudItems,
    wispMesh,
    wispData,
    pennants,
    particles,
    dispose: () => {
      scene.remove(worldGroup);
      scene.remove(particles.mesh);
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      sky.mesh.geometry.dispose();
      sky.material.dispose();
      sea.mesh.geometry.dispose();
      sea.material.dispose();
      wispGeo.dispose();
      wispMat.dispose();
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
): void {
  world.sky.uniforms.uTime.value = simTime;
  world.sea.uniforms.uTime.value = simTime;
  mats.shaderTimeUniform.value = simTime;

  // Update dynamic platforms
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    const vis = world.platformVisuals.get(p.id);
    if (!vis) continue;

    if (p.crumbleState === 'gone') {
      // Keep crumble slab visibly readable as a regenerating amber wireframe ghost (never vanish!)
      if (vis.lod) vis.lod.visible = false;
      if (vis.ghostMesh) vis.ghostMesh.visible = true;
      mats.crumbleGhost.opacity = 0.34 + Math.sin(simTime * 8) * 0.18;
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
    }

    vis.group.position.set(p.cx + shakeX, p.cy, p.cz + shakeZ);
    vis.group.rotation.y = p.angle;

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
        vis.beaconOrb.rotation.y = simTime * 1.4;
        vis.beaconOrb.position.y = 2.25 + Math.sin(simTime * 2.4) * 0.18;
      }
      if (vis.beaconRing) vis.beaconRing.material = targetMat;
      if (vis.flagCloth) vis.flagCloth.material = targetMat;
    }

    if (vis.astrolabeOuter && vis.astrolabeInner && vis.beaconOrb) {
      vis.astrolabeOuter.rotation.y = simTime * 0.45;
      vis.astrolabeOuter.rotation.z = Math.sin(simTime * 0.3) * 0.25;
      vis.astrolabeInner.rotation.x = simTime * 0.72;
      vis.astrolabeInner.rotation.y = -simTime * 0.5;
      vis.beaconOrb.rotation.y = simTime * 1.2;
      vis.beaconOrb.position.y = 4.4 + Math.sin(simTime * 1.8) * 0.25;
    }
  }

  // Gentle wind wave on pennants & flags
  for (let i = 0; i < world.pennants.length; i++) {
    const f = world.pennants[i];
    f.rotation.y = Math.sin(simTime * 3.8 + i * 1.1) * 0.18;
  }

  // Slowly orbit atmospheric clouds around the tower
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

  // Wind wisps follow player altitude band so air always feels alive
  for (let i = 0; i < world.wispData.length; i++) {
    const w = world.wispData[i];
    w.y += w.speed * dt;
    if (w.y > playerY + 26) w.y = playerY - 14 - Math.random() * 6;
    if (w.y < playerY - 22) w.y = playerY + 18 + Math.random() * 8;
    _dummy.position.set(
      w.x + Math.sin(simTime * 0.7 + w.phase) * 1.2,
      w.y,
      w.z + Math.cos(simTime * 0.6 + w.phase) * 1.2,
    );
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    world.wispMesh.setMatrixAt(i, _dummy.matrix);
  }
  world.wispMesh.instanceMatrix.needsUpdate = true;

  world.particles.update(dt);
}
