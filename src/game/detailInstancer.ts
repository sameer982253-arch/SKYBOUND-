import * as THREE from 'three';
import type { MaterialLibrary } from './pbrMaterials';
import type { LocationDef } from './types';

export interface DetailFieldRig {
  group: THREE.Group;
  totalInstances: number;
  dispose: () => void;
}

/** Deterministic fast PRNG so every biome trims identically across multiplayer peers */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seedFromId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Ultra-lean, crystal-free instanced architectural edge trim (1 single static draw call).
 * All floating crystals, octahedron shards, spiky flora cones, pebbles, and dust motes
 * have been removed so mobile & desktop run silky smooth with clean sightlines.
 */
export function buildDetailField(
  parent: THREE.Group,
  mats: MaterialLibrary,
  location: LocationDef,
  isSoftwareGl: boolean,
  isMobile = false,
): DetailFieldRig {
  const group = new THREE.Group();
  const rng = mulberry32(seedFromId(location.id) ^ 0x9e3779b9);

  const trimCount = isSoftwareGl ? 60 : isMobile ? 160 : 280;
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  const platforms = location.platforms;
  const staticPlatforms = platforms.filter((p) => !p.moving && !p.rotating && p.kind !== 'crumble');
  const pool = staticPlatforms.length > 0 ? staticPlatforms : platforms;

  const isEmber = location.shaderMode === 'ember';
  const dummy = new THREE.Object3D();

  // Single batched draw call: carved brass/copper edge cornice blocks on platform rims
  const trimGeo = new THREE.BoxGeometry(0.28, 0.14, 0.24);
  disposableGeos.push(trimGeo);
  const trimMesh = new THREE.InstancedMesh(
    trimGeo,
    isEmber ? mats.materials.copper : mats.brass,
    trimCount,
  );
  trimMesh.frustumCulled = false;

  for (let i = 0; i < trimCount; i++) {
    const p = pool[Math.floor(rng() * pool.length)];
    const side = Math.floor(rng() * 4);
    const u = (rng() - 0.5) * 0.94;
    let lx = 0;
    let lz = 0;
    if (side === 0) {
      lx = u * p.w;
      lz = p.d * 0.5 + 0.04;
    } else if (side === 1) {
      lx = u * p.w;
      lz = -p.d * 0.5 - 0.04;
    } else if (side === 2) {
      lx = p.w * 0.5 + 0.04;
      lz = u * p.d;
    } else {
      lx = -p.w * 0.5 - 0.04;
      lz = u * p.d;
    }

    const rot = p.rotY ?? 0;
    const cR = Math.cos(rot);
    const sR = Math.sin(rot);
    const wx = p.x + lx * cR + lz * sR;
    const wz = p.z - lx * sR + lz * cR;

    const bandY = rng() < 0.5 ? -0.14 : -Math.min(p.h - 0.14, 0.5);
    dummy.position.set(wx, p.y + bandY, wz);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(0.85 + rng() * 0.6, 0.72 + rng() * 0.4, 0.55);
    dummy.updateMatrix();
    trimMesh.setMatrixAt(i, dummy.matrix);
  }
  trimMesh.instanceMatrix.needsUpdate = true;
  group.add(trimMesh);

  parent.add(group);

  return {
    group,
    totalInstances: trimCount,
    dispose: () => {
      parent.remove(group);
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
    },
  };
}

/** Static batched trim needs zero per-frame CPU/GPU work! */
export function updateDetailField(_field: DetailFieldRig, _simTime: number): void {
  // No-op: zero per-frame overhead
}
