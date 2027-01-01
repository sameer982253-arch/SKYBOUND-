import * as THREE from 'three';
import { getOutfit, type OutfitDef } from './outfits';
import { createContactShadowTexture, type MaterialLibrary } from './pbrMaterials';
import type { OutfitId } from './types';

export interface PlayerRig {
  root: THREE.Group;
  bodyTilt: THREE.Group;
  torso: THREE.Mesh;
  headGroup: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  elbowL: THREE.Group;
  elbowR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  kneeL: THREE.Group;
  kneeR: THREE.Group;
  scarfSegments: THREE.Mesh[];
  packLightMat: THREE.MeshStandardMaterial;
  shadowDisc: THREE.Mesh;
  shadowMat: THREE.MeshBasicMaterial;
  applyOutfit: (outfitId: OutfitId, overrideTint?: string) => void;
  heroDetailCount: number;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Builds a high-craft, human-proportioned articulated hero character rig with
 * sculpted chest/shoulders/waist/limbs/boots/face/hair, swappable outfits & headgear,
 * backpieces (pack/wings/cape/quiver), and a batched GPU-instanced armor/cloth
 * micro-weave layer (10,000 micro-elements on desktop GPUs in 1 draw call;
 * smartly scaled down on mobile/software GPUs so gameplay never hangs).
 */
export function createPlayerRig(
  _mats: MaterialLibrary,
  scene: THREE.Scene,
  accentHex?: string,
  initialOutfitId: OutfitId = 'sky_nomad',
  options?: { isLocalHero?: boolean; isMobile?: boolean; isSoftwareGl?: boolean },
): PlayerRig {
  const isLocalHero = options?.isLocalHero ?? false;
  const isMobile = options?.isMobile ?? false;
  const isSoftwareGl = options?.isSoftwareGl ?? false;

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackM = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const root = new THREE.Group();
  const bodyTilt = new THREE.Group();
  bodyTilt.position.y = 0.88; // hip height above feet
  root.add(bodyTilt);

  // Per-rig swappable PBR materials so each player & outfit renders distinctly
  const jacketMat = trackM(new THREE.MeshStandardMaterial({ roughness: 0.72, metalness: 0.08 }));
  const pantsMat = trackM(new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0.05 }));
  const bootMat = trackM(new THREE.MeshStandardMaterial({ roughness: 0.56, metalness: 0.14 }));
  const armorMat = trackM(
    new THREE.MeshStandardMaterial({ roughness: 0.26, metalness: 0.82 }),
  );
  const skinMat = trackM(new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.02 }));
  const hairMat = trackM(new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.04 }));
  const scarfMat = trackM(
    new THREE.MeshStandardMaterial({ roughness: 0.84, metalness: 0.02, side: THREE.DoubleSide }),
  );
  const packLightMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x73e2f5,
      emissive: 0x73e2f5,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    }),
  );
  const eyeMat = trackM(new THREE.MeshStandardMaterial({ color: 0x16202e, roughness: 0.25 }));

  // =========================================================================
  // HUMAN ANATOMY: Hips / Waist / Athletic Chest / Collar / Shoulder Plates
  // =========================================================================
  const pelvis = new THREE.Mesh(
    trackG(new THREE.CylinderGeometry(0.165, 0.155, 0.18, 12)),
    pantsMat,
  );
  pelvis.scale.set(1.12, 1, 0.78);
  pelvis.position.y = 0.02;
  pelvis.castShadow = true;
  bodyTilt.add(pelvis);

  const belt = new THREE.Mesh(
    trackG(new THREE.CylinderGeometry(0.175, 0.175, 0.065, 14)),
    bootMat,
  );
  belt.scale.set(1.14, 1, 0.82);
  belt.position.y = 0.1;
  bodyTilt.add(belt);

  const beltBuckle = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(0.095, 0.065, 0.04)),
    armorMat,
  );
  beltBuckle.position.set(0, 0.1, -0.145);
  bodyTilt.add(beltBuckle);

  // Tapered athletic torso jacket
  const torsoGeo = trackG(new THREE.CylinderGeometry(0.215, 0.168, 0.44, 14));
  const torso = new THREE.Mesh(torsoGeo, jacketMat);
  torso.scale.set(1.12, 1, 0.76);
  torso.position.y = 0.34;
  torso.castShadow = true;
  bodyTilt.add(torso);

  // Sculpted athletic front chest armor (flush beveled plate + glowing sternum crest + harness straps)
  const chestPlate = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(0.3, 0.2, 0.055)),
    armorMat,
  );
  chestPlate.position.set(0, 0.38, -0.145);
  chestPlate.rotation.x = -0.05;
  bodyTilt.add(chestPlate);

  const sternumCrest = new THREE.Mesh(
    trackG(new THREE.OctahedronGeometry(0.052, 0)),
    packLightMat,
  );
  sternumCrest.scale.set(0.85, 1.35, 0.45);
  sternumCrest.position.set(0, 0.4, -0.175);
  bodyTilt.add(sternumCrest);

  // Diagonal leather shoulder harness straps across torso
  const strapGeo = trackG(new THREE.BoxGeometry(0.055, 0.48, 0.315));
  const strapL = new THREE.Mesh(strapGeo, bootMat);
  strapL.position.set(-0.085, 0.34, 0);
  strapL.rotation.z = -0.22;
  const strapR = new THREE.Mesh(strapGeo, bootMat);
  strapR.position.set(0.085, 0.34, 0);
  strapR.rotation.z = 0.22;
  bodyTilt.add(strapL, strapR);

  // Belt utility pouches for authentic explorer silhouette
  const pouchGeo = trackG(new THREE.BoxGeometry(0.08, 0.1, 0.06));
  const pouchL = new THREE.Mesh(pouchGeo, bootMat);
  pouchL.position.set(-0.19, 0.08, -0.05);
  const pouchR = pouchL.clone();
  pouchR.position.x = 0.19;
  bodyTilt.add(pouchL, pouchR);

  const backHarness = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(0.26, 0.26, 0.04)),
    armorMat,
  );
  backHarness.position.set(0, 0.37, 0.145);
  bodyTilt.add(backHarness);

  // High collar & neck
  const collar = new THREE.Mesh(
    trackG(new THREE.TorusGeometry(0.115, 0.036, 8, 16)),
    scarfMat,
  );
  collar.rotation.x = Math.PI * 0.5;
  collar.position.y = 0.57;
  bodyTilt.add(collar);

  const neck = new THREE.Mesh(
    trackG(new THREE.CylinderGeometry(0.068, 0.078, 0.11, 10)),
    skinMat,
  );
  neck.position.y = 0.61;
  bodyTilt.add(neck);

  // =========================================================================
  // SCULPTED HUMAN HEAD + FACE + EYES + BROWS + SWAPPABLE HEADGEAR
  // =========================================================================
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.66, 0);
  bodyTilt.add(headGroup);

  const cranium = new THREE.Mesh(
    trackG(new THREE.SphereGeometry(0.145, 16, 14)),
    skinMat,
  );
  cranium.scale.set(0.92, 1.06, 0.96);
  cranium.position.y = 0.12;
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Soft jaw taper so silhouette reads genuinely human instead of round ball
  const jaw = new THREE.Mesh(
    trackG(new THREE.CylinderGeometry(0.112, 0.072, 0.1, 10)),
    skinMat,
  );
  jaw.position.set(0, 0.04, -0.025);
  jaw.scale.set(0.96, 1, 0.88);
  headGroup.add(jaw);

  // Subtle nose + ears
  const nose = new THREE.Mesh(trackG(new THREE.ConeGeometry(0.018, 0.052, 5)), skinMat);
  nose.rotation.x = -Math.PI * 0.45;
  nose.position.set(0, 0.105, -0.14);
  headGroup.add(nose);

  const earGeo = trackG(new THREE.SphereGeometry(0.026, 6, 6));
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.position.set(-0.132, 0.11, 0.01);
  earL.scale.set(0.55, 1.15, 0.8);
  const earR = earL.clone();
  earR.position.x = 0.132;
  headGroup.add(earL, earR);

  // Eyes (with crisp whites & pupils) + expressive brows + subtle mouth
  const scleraMat = trackM(new THREE.MeshBasicMaterial({ color: 0xf7f5f0 }));
  const mouthMat = trackM(new THREE.MeshBasicMaterial({ color: 0x8f5646 }));
  const scleraGeo = trackG(new THREE.SphereGeometry(0.022, 8, 8));
  const pupilGeo = trackG(new THREE.SphereGeometry(0.013, 8, 8));
  const scleraL = new THREE.Mesh(scleraGeo, scleraMat);
  scleraL.position.set(-0.046, 0.132, -0.128);
  scleraL.scale.set(1.1, 0.85, 0.55);
  const scleraR = scleraL.clone();
  scleraR.position.x = 0.046;
  const eyeL = new THREE.Mesh(pupilGeo, eyeMat);
  eyeL.position.set(-0.046, 0.132, -0.139);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.046;
  const browGeo = trackG(new THREE.BoxGeometry(0.048, 0.013, 0.02));
  const browL = new THREE.Mesh(browGeo, hairMat);
  browL.position.set(-0.046, 0.16, -0.132);
  browL.rotation.z = -0.08;
  const browR = browL.clone();
  browR.position.x = 0.046;
  browR.rotation.z = 0.08;
  const mouth = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.046, 0.01, 0.014)), mouthMat);
  mouth.position.set(0, 0.058, -0.118);
  headGroup.add(scleraL, scleraR, eyeL, eyeR, browL, browR, mouth);

  // Base stylized hair cap tilted BACKWARD so face, eyes, and forehead read cleanly!
  const hairCap = new THREE.Mesh(
    trackG(new THREE.SphereGeometry(0.152, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52)),
    hairMat,
  );
  hairCap.scale.set(0.95, 1.04, 1.04);
  hairCap.position.set(0, 0.135, 0.028);
  hairCap.rotation.x = 0.34;
  headGroup.add(hairCap);

  // Swappable swept-back athletic hairstyle (never spikes straight up like ears!)
  const hairSpikeGroup = new THREE.Group();
  const quiff = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.085, 10, 8)), hairMat);
  quiff.scale.set(1.25, 0.62, 1.15);
  quiff.position.set(0, 0.255, -0.042);
  quiff.rotation.x = 0.28;
  hairSpikeGroup.add(quiff);
  const backHair = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.24, 0.15, 0.085)), hairMat);
  backHair.position.set(0, 0.12, 0.125);
  backHair.rotation.x = -0.12;
  hairSpikeGroup.add(backHair);
  const sideLockGeo = trackG(new THREE.BoxGeometry(0.036, 0.12, 0.065));
  const sideL = new THREE.Mesh(sideLockGeo, hairMat);
  sideL.position.set(-0.125, 0.15, -0.015);
  const sideR = sideL.clone();
  sideR.position.x = 0.125;
  hairSpikeGroup.add(sideL, sideR);
  headGroup.add(hairSpikeGroup);

  const hoodGroup = new THREE.Group();
  const hoodShell = new THREE.Mesh(
    trackG(new THREE.SphereGeometry(0.178, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.68)),
    jacketMat,
  );
  hoodShell.position.set(0, 0.125, 0.03);
  hoodShell.rotation.x = 0.28;
  const hoodTip = new THREE.Mesh(trackG(new THREE.ConeGeometry(0.09, 0.2, 6)), jacketMat);
  hoodTip.rotation.x = 1.1;
  hoodTip.position.set(0, 0.2, 0.18);
  hoodGroup.add(hoodShell, hoodTip);
  headGroup.add(hoodGroup);

  const roninHatGroup = new THREE.Group();
  const hatCone = new THREE.Mesh(trackG(new THREE.ConeGeometry(0.36, 0.17, 16)), armorMat);
  hatCone.position.set(0, 0.285, 0);
  const hatBand = new THREE.Mesh(trackG(new THREE.TorusGeometry(0.155, 0.02, 6, 16)), scarfMat);
  hatBand.rotation.x = Math.PI * 0.5;
  hatBand.position.set(0, 0.22, 0);
  roninHatGroup.add(hatCone, hatBand);
  headGroup.add(roninHatGroup);

  const crownGroup = new THREE.Group();
  const crownBase = new THREE.Mesh(trackG(new THREE.TorusGeometry(0.145, 0.022, 6, 14)), armorMat);
  crownBase.rotation.x = Math.PI * 0.5;
  crownBase.position.set(0, 0.22, 0);
  crownGroup.add(crownBase);
  const prongGeo = trackG(new THREE.ConeGeometry(0.025, 0.11, 4));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const pr = new THREE.Mesh(prongGeo, armorMat);
    pr.position.set(Math.sin(a) * 0.135, 0.275, -Math.cos(a) * 0.135);
    crownGroup.add(pr);
  }
  headGroup.add(crownGroup);

  const visorGroup = new THREE.Group();
  const visorArc = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(0.24, 0.055, 0.045)),
    packLightMat,
  );
  visorArc.position.set(0, 0.135, -0.145);
  const visorBand = new THREE.Mesh(trackG(new THREE.TorusGeometry(0.148, 0.016, 6, 16)), armorMat);
  visorBand.rotation.x = Math.PI * 0.5;
  visorBand.position.set(0, 0.14, 0);
  visorGroup.add(visorArc, visorBand);
  headGroup.add(visorGroup);

  // =========================================================================
  // ARTICULATED HUMAN ARMS (Pauldrons + Bicep + Elbow Joint + Forearm + Hand)
  // =========================================================================
  const makeArm = (side: -1 | 1): { arm: THREE.Group; elbow: THREE.Group } => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.265, 0.49, 0);

    const pauldron = new THREE.Mesh(
      trackG(new THREE.SphereGeometry(0.088, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62)),
      armorMat,
    );
    pauldron.position.set(side * 0.015, 0.025, 0);
    pauldron.rotation.z = side * -0.45;
    arm.add(pauldron);

    const upperArm = new THREE.Mesh(
      trackG(new THREE.CylinderGeometry(0.062, 0.054, 0.28, 10)),
      jacketMat,
    );
    upperArm.position.y = -0.13;
    upperArm.castShadow = true;
    arm.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.265, 0);
    arm.add(elbow);

    const bracer = new THREE.Mesh(
      trackG(new THREE.CylinderGeometry(0.054, 0.046, 0.24, 10)),
      armorMat,
    );
    bracer.position.set(0, -0.115, 0);
    bracer.castShadow = true;
    elbow.add(bracer);

    const hand = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.052, 8, 8)), bootMat);
    hand.scale.set(0.85, 1.05, 0.95);
    hand.position.set(0, -0.25, 0);
    elbow.add(hand);

    bodyTilt.add(arm);
    return { arm, elbow };
  };
  const { arm: armL, elbow: elbowL } = makeArm(-1);
  const { arm: armR, elbow: elbowR } = makeArm(1);

  // =========================================================================
  // ARTICULATED HUMAN LEGS (Thigh + Knee Joint + Shin + Boot + Sole)
  // =========================================================================
  const makeLeg = (side: -1 | 1): { leg: THREE.Group; knee: THREE.Group } => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.11, -0.04, 0);

    const thigh = new THREE.Mesh(
      trackG(new THREE.CylinderGeometry(0.088, 0.072, 0.39, 10)),
      pantsMat,
    );
    thigh.position.y = -0.2;
    thigh.castShadow = true;
    leg.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.395, 0);
    leg.add(knee);

    const kneePad = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(0.095, 0.095, 0.05)),
      armorMat,
    );
    kneePad.position.set(0, 0, -0.068);
    knee.add(kneePad);

    const shin = new THREE.Mesh(
      trackG(new THREE.CylinderGeometry(0.068, 0.058, 0.36, 10)),
      bootMat,
    );
    shin.position.y = -0.185;
    shin.castShadow = true;
    knee.add(shin);

    const foot = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.115, 0.105, 0.24)), bootMat);
    foot.position.set(0, -0.385, -0.048);
    foot.castShadow = true;
    knee.add(foot);

    bodyTilt.add(leg);
    return { leg, knee };
  };
  const { leg: legL, knee: kneeL } = makeLeg(-1);
  const { leg: legR, knee: kneeR } = makeLeg(1);

  // =========================================================================
  // SWAPPABLE BACKPIECES (Explorer Pack / Sky Wings / Hero Cape / Quiver)
  // =========================================================================
  const packGroup = new THREE.Group();
  const packBox = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.32, 0.36, 0.16)), bootMat);
  packBox.position.set(0, 0.36, 0.21);
  const packCore = new THREE.Mesh(
    trackG(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 14)),
    packLightMat,
  );
  packCore.rotation.x = Math.PI * 0.5;
  packCore.position.set(0, 0.37, 0.29);
  const packRing = new THREE.Mesh(trackG(new THREE.TorusGeometry(0.088, 0.016, 8, 16)), armorMat);
  packRing.position.set(0, 0.37, 0.295);
  packGroup.add(packBox, packCore, packRing);
  bodyTilt.add(packGroup);

  const wingsGroup = new THREE.Group();
  wingsGroup.position.set(0, 0.42, 0.18);
  const wingBladeGeo = trackG(new THREE.BoxGeometry(0.55, 0.16, 0.025));
  for (const side of [-1, 1]) {
    for (let f = 0; f < 3; f++) {
      const feather = new THREE.Mesh(wingBladeGeo, f === 0 ? armorMat : packLightMat);
      feather.scale.set(1 - f * 0.22, 0.9 - f * 0.18, 1);
      feather.position.set(side * (0.28 - f * 0.04), 0.12 - f * 0.16, 0.08);
      feather.rotation.z = side * (0.38 - f * 0.24);
      feather.rotation.y = side * -0.32;
      wingsGroup.add(feather);
    }
  }
  bodyTilt.add(wingsGroup);

  const capeGroup = new THREE.Group();
  const capeGeo = trackG(new THREE.BoxGeometry(0.46, 0.88, 0.025));
  const cape = new THREE.Mesh(capeGeo, scarfMat);
  cape.position.set(0, 0.14, 0.19);
  cape.rotation.x = 0.18;
  capeGroup.add(cape);
  bodyTilt.add(capeGroup);

  const quiverGroup = new THREE.Group();
  const quiverTube = new THREE.Mesh(
    trackG(new THREE.CylinderGeometry(0.065, 0.052, 0.42, 8)),
    bootMat,
  );
  quiverTube.position.set(0.08, 0.42, 0.21);
  quiverTube.rotation.z = 0.45;
  quiverGroup.add(quiverTube);
  const fletchGeo = trackG(new THREE.ConeGeometry(0.02, 0.09, 4));
  for (let i = 0; i < 3; i++) {
    const fletch = new THREE.Mesh(fletchGeo, scarfMat);
    fletch.position.set(-0.02 + i * 0.028, 0.62, 0.21 + (i - 1) * 0.015);
    quiverGroup.add(fletch);
  }
  bodyTilt.add(quiverGroup);

  // Flowing scarf ribbon tail (animated in SkyboundEngine!)
  const scarfSegments: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(0.14 - i * 0.015, 0.032, 0.18)),
      scarfMat,
    );
    seg.position.set(0, 0.56 - i * 0.05, 0.18 + i * 0.14);
    bodyTilt.add(seg);
    scarfSegments.push(seg);
  }

  // =========================================================================
  // GPU-INSTANCED HERO MICRO-DETAIL WEAVE (10,000 elements on Desktop GPU!)
  // Adds subtle metallic rivets, armor scales & woven cloth micro-relief to the hero.
  // Scales down smartly on Mobile (900) / Software GL (160) so FPS stays locked 60!
  // =========================================================================
  const heroDetailCount = isSoftwareGl
    ? isLocalHero
      ? 160
      : 48
    : isMobile
      ? isLocalHero
        ? 900
        : 120
      : isLocalHero
        ? 10000
        : 320;

  const microGeo = trackG(new THREE.BoxGeometry(0.008, 0.008, 0.005));
  const microMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.42,
      metalness: 0.55,
    }),
  );
  const microMesh = new THREE.InstancedMesh(microGeo, microMat, heroDetailCount);
  microMesh.frustumCulled = false;

  const rng = seededRand(133742);
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();

  for (let i = 0; i < heroDetailCount; i++) {
    // Tightly wrap metallic fabric weave micro-rivets flush on the athletic torso cylinder
    const ang = rng() * Math.PI * 2;
    const h = rng() * 0.4;
    const rad = 0.168 + (h / 0.4) * 0.046;
    const x = Math.cos(ang) * rad * 1.125;
    const z = Math.sin(ang) * rad * 0.765;
    const y = 0.14 + h;
    cTmp.setScalar(0.84 + rng() * 0.16);
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, -ang + Math.PI * 0.5, 0);
    const s = 0.65 + rng() * 0.55;
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    microMesh.setMatrixAt(i, dummy.matrix);
    microMesh.setColorAt(i, cTmp);
  }
  microMesh.instanceMatrix.needsUpdate = true;
  if (microMesh.instanceColor) microMesh.instanceColor.needsUpdate = true;
  bodyTilt.add(microMesh);

  // Soft radial contact shadow decal beneath feet
  const shadowTex = createContactShadowTexture();
  const shadowMat = trackM(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    }),
  );
  const shadowDisc = new THREE.Mesh(trackG(new THREE.PlaneGeometry(1.3, 1.3)), shadowMat);
  shadowDisc.rotation.x = -Math.PI * 0.5;
  shadowDisc.position.y = 0.03;

  scene.add(root);
  scene.add(shadowDisc);

  const applyOutfit = (outfitId: OutfitId, overrideTint?: string) => {
    const def: OutfitDef = getOutfit(outfitId);
    jacketMat.color.setHex(overrideTint ? new THREE.Color(overrideTint).getHex() : def.jacket);
    pantsMat.color.setHex(def.pants);
    bootMat.color.setHex(def.boots);
    armorMat.color.setHex(def.armor);
    armorMat.metalness = def.armorMetal;
    armorMat.roughness = def.armorRough;
    skinMat.color.setHex(def.skin);
    hairMat.color.setHex(def.hair);
    scarfMat.color.setHex(def.scarf);
    packLightMat.color.setHex(def.glow);
    packLightMat.emissive.setHex(def.glow);
    microMat.color.setHex(def.armor);

    hairSpikeGroup.visible = def.headgear === 'hair';
    hoodGroup.visible = def.headgear === 'hood';
    roninHatGroup.visible = def.headgear === 'ronin_hat';
    crownGroup.visible = def.headgear === 'crown';
    visorGroup.visible = def.headgear === 'visor';

    packGroup.visible = def.backpiece === 'pack';
    wingsGroup.visible = def.backpiece === 'wings';
    capeGroup.visible = def.backpiece === 'cape';
    quiverGroup.visible = def.backpiece === 'quiver';
  };

  applyOutfit(initialOutfitId, accentHex);

  return {
    root,
    bodyTilt,
    torso,
    headGroup,
    armL,
    armR,
    elbowL,
    elbowR,
    legL,
    legR,
    kneeL,
    kneeR,
    scarfSegments,
    packLightMat,
    shadowDisc,
    shadowMat,
    applyOutfit,
    heroDetailCount,
    dispose: () => {
      scene.remove(root);
      scene.remove(shadowDisc);
      shadowTex.dispose();
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
