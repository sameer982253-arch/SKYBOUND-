import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advancePlatforms,
  collectColliders,
  computeSpringArmDistance,
  createInitialPlayerState,
  createRuntimePlatforms,
  horizontalGapBetweenPlatforms,
  maxBounceHeight,
  maxJumpHeight,
  PHYSICS,
  stepPlayerPhysics,
} from './physics';
import { LEVEL_PLATFORMS, LOCATIONS, START_SPAWN } from './levelData';
import type { PhysicsEvent, PhysicsInput, WorldBoxCollider } from './types';

function neutralInput(overrides: Partial<PhysicsInput> = {}): PhysicsInput {
  return {
    moveX: 0,
    moveZ: 0,
    sprint: false,
    jumpHeld: false,
    jumpJustPressed: false,
    dashJustPressed: false,
    cameraYaw: 0,
    ...overrides,
  };
}

test('spawn island supports player at rest with no drift', () => {
  const player = createInitialPlayerState();
  const platforms = createRuntimePlatforms(LEVEL_PLATFORMS);
  const colliders: WorldBoxCollider[] = [];
  const events: PhysicsEvent[] = [];

  for (let i = 0; i < 60; i++) {
    advancePlatforms(platforms, i * (1 / 60), 1 / 60);
    collectColliders(platforms, colliders);
    stepPlayerPhysics(player, neutralInput(), platforms, colliders, 'assisted', 1 / 60, events);
  }

  assert.equal(player.grounded, true);
  assert.ok(Math.abs(player.y - START_SPAWN.y) < 0.05);
  assert.equal(player.falls, 0);
});

test('jump rises near theoretical peak and lands back on start island', () => {
  const player = createInitialPlayerState();
  const platforms = createRuntimePlatforms(LEVEL_PLATFORMS);
  const colliders: WorldBoxCollider[] = [];
  const events: PhysicsEvent[] = [];

  let peak = player.y;
  for (let i = 0; i < 90; i++) {
    advancePlatforms(platforms, i * (1 / 60), 1 / 60);
    collectColliders(platforms, colliders);
    stepPlayerPhysics(
      player,
      neutralInput({ jumpHeld: i < 40, jumpJustPressed: i === 0 }),
      platforms,
      colliders,
      'assisted',
      1 / 60,
      events,
    );
    if (player.y > peak) peak = player.y;
  }

  const expected = maxJumpHeight();
  assert.ok(peak > expected * 0.85, `expected peak near ${expected}, got ${peak}`);
  assert.equal(player.grounded, true);
  assert.ok(events.some((e) => e.type === 'jump'));
  assert.ok(events.some((e) => e.type === 'land'));
});

test('coyote time lets player jump briefly after walking off ledge', () => {
  const player = createInitialPlayerState();
  const platforms = createRuntimePlatforms([
    {
      id: 'tiny',
      kind: 'stone',
      material: 'travertine',
      x: 0,
      y: 0,
      z: 0,
      w: 2,
      h: 1,
      d: 2,
    },
  ]);
  const colliders: WorldBoxCollider[] = [];
  const events: PhysicsEvent[] = [];

  // Place player just past edge while still holding coyote timer
  player.x = 2.0;
  player.y = 0;
  player.z = 0;
  player.grounded = false;
  player.coyoteTimer = 0.08;

  advancePlatforms(platforms, 0, 1 / 60);
  collectColliders(platforms, colliders);
  stepPlayerPhysics(
    player,
    neutralInput({ jumpHeld: true, jumpJustPressed: true }),
    platforms,
    colliders,
    'assisted',
    1 / 60,
    events,
  );

  assert.ok(player.vy > PHYSICS.JUMP_VELOCITY * 0.9);
  assert.ok(events.some((e) => e.type === 'jump'));
});

test('crumble platform shakes then disappears and respawns', () => {
  const platforms = createRuntimePlatforms([
    {
      id: 'c1',
      kind: 'crumble',
      material: 'terracotta',
      x: 0,
      y: 0,
      z: 0,
      w: 4,
      h: 1,
      d: 4,
    },
  ]);
  const colliders: WorldBoxCollider[] = [];
  const player = createInitialPlayerState();
  player.x = 0;
  player.y = 0.02;
  player.z = 0;
  const events: PhysicsEvent[] = [];

  collectColliders(platforms, colliders);
  stepPlayerPhysics(player, neutralInput(), platforms, colliders, 'assisted', 1 / 60, events);
  assert.equal(platforms[0].crumbleState, 'shaking');
  assert.ok(events.some((e) => e.type === 'crumbleStart'));

  // Advance past shake timer
  for (let i = 0; i < 60; i++) {
    advancePlatforms(platforms, i * 0.02, 0.02);
  }
  assert.equal(platforms[0].crumbleState, 'gone');
  collectColliders(platforms, colliders);
  assert.equal(colliders.length, 0);

  // Advance past respawn timer
  for (let i = 0; i < 200; i++) {
    advancePlatforms(platforms, 1.2 + i * 0.02, 0.02);
  }
  assert.equal(platforms[0].crumbleState, 'solid');
});

test('every sequential jump across all 3 locations is physically reachable', () => {
  const normalMaxRise = 2.0; // comfortable jump even without mantle (jump peak is 3.05m)
  const maxSafeGap = 3.0; // comfortable casual non-sprint horizontal gap

  for (const loc of LOCATIONS) {
    const course = loc.platforms;
    assert.ok(course.length >= 25, `${loc.id} should have a substantial vertical course`);
    for (let i = 1; i < course.length; i++) {
      const prev = course[i - 1];
      const curr = course[i];
      const dy = curr.y - prev.y;
      const gap = horizontalGapBetweenPlatforms(prev, curr);

      if (
        curr.kind === 'ring_gate' ||
        curr.kind === 'geyser' ||
        curr.kind === 'gust' ||
        curr.viaAssist ||
        prev.kind === 'wind' ||
        prev.kind === 'ring_gate' ||
        prev.kind === 'boost' ||
        prev.kind === 'geyser' ||
        prev.kind === 'gust'
      ) {
        continue;
      } else if (curr.viaBounce) {
        assert.equal(prev.kind, 'bounce', `${loc.id}: ${curr.id} marked viaBounce must follow a bounce pad`);
        const maxB = maxBounceHeight(prev.bounceVelocity ?? 18.0);
        assert.ok(
          dy <= maxB - 1.2,
          `${loc.id}: Bounce jump ${prev.id} -> ${curr.id} rise ${dy.toFixed(2)} exceeds safe bounce ${maxB.toFixed(2)}`,
        );
        assert.ok(
          gap <= 4.0,
          `${loc.id}: Bounce jump ${prev.id} -> ${curr.id} horizontal gap ${gap.toFixed(2)} too wide`,
        );
      } else {
        assert.ok(
          dy <= normalMaxRise,
          `${loc.id}: Jump ${prev.id} -> ${curr.id} rise ${dy.toFixed(2)} exceeds comfortable rise ${normalMaxRise.toFixed(2)}`,
        );
        assert.ok(
          gap <= maxSafeGap,
          `${loc.id}: Jump ${prev.id} -> ${curr.id} gap ${gap.toFixed(2)} exceeds comfortable gap ${maxSafeGap}`,
        );
      }
    }

    const summit = course[course.length - 1];
    assert.equal(summit.kind, 'summit', `${loc.id} must end on summit`);
    assert.equal(summit.y, loc.summitAltitude, `${loc.id} summit altitude mismatch`);
  }
});

test('falling below cloud sea resets to checkpoint in assisted mode and start in classic mode', () => {
  const platforms = createRuntimePlatforms(LEVEL_PLATFORMS);
  const colliders: WorldBoxCollider[] = [];
  collectColliders(platforms, colliders);

  const player = createInitialPlayerState();
  player.activeCheckpointIndex = 1;
  player.activeCheckpointPos = { x: 9.6, y: 41.2, z: -1.4 };
  player.y = PHYSICS.FALL_RESET_Y - 1;
  const events: PhysicsEvent[] = [];

  stepPlayerPhysics(player, neutralInput(), platforms, colliders, 'assisted', 1 / 60, events);
  assert.equal(player.falls, 1);
  assert.ok(Math.abs(player.y - 41.32) < 0.05);

  player.y = PHYSICS.FALL_RESET_Y - 1;
  stepPlayerPhysics(player, neutralInput(), platforms, colliders, 'classic', 1 / 60, events);
  assert.equal(player.falls, 2);
  assert.ok(Math.abs(player.y - 0.12) < 0.05);
});

test('spring-arm camera collision sweep pulls camera in front of obstacles', () => {
  const platforms = createRuntimePlatforms([
    {
      id: 'blocker',
      kind: 'stone',
      material: 'travertine',
      x: 0,
      y: 4,
      z: 4,
      w: 4,
      h: 4,
      d: 2,
    },
    {
      id: 'side',
      kind: 'stone',
      material: 'travertine',
      x: 12,
      y: 4,
      z: 4,
      w: 4,
      h: 4,
      d: 2,
    },
  ]);
  const colliders: WorldBoxCollider[] = [];
  collectColliders(platforms, colliders);

  // Blocked directly along +Z behind player pivot (0, 2, 0) -> (0, 2, 8)
  const blocked = computeSpringArmDistance(0, 2, 0, 0, 2, 8, colliders, 0.35, 1.5);
  assert.ok(blocked < 3.1 && blocked >= 1.5, `expected pull-in before z=3, got ${blocked}`);

  // Unobstructed ray looking toward -Z should stay at full distance
  const clear = computeSpringArmDistance(0, 2, 0, 0, 2, -8, colliders, 0.35, 1.5);
  assert.ok(Math.abs(clear - 8) < 0.01, `expected full arm distance 8, got ${clear}`);
});

test('all 3 maps have distinct layouts, zero banned push/fly/hoop mechanics, walkable ring platforms, and zero overlaps', () => {
  const citadel = LOCATIONS.find((l) => l.id === 'sunlit_citadel')!;
  const ember = LOCATIONS.find((l) => l.id === 'volcanic_forge')!;
  const frost = LOCATIONS.find((l) => l.id === 'aurora_glacier')!;

  const banned = new Set(['boost', 'conveyor', 'wind', 'geyser', 'gust', 'ring_gate']);
  const halfFootprint = (p: (typeof citadel.platforms)[number]) => {
    if (p.rotating) {
      const r = p.rotating.length * 0.5;
      return { hx: r, hz: r };
    }
    const c = Math.abs(Math.cos(p.rotY ?? 0));
    const s = Math.abs(Math.sin(p.rotY ?? 0));
    return {
      hx: (p.w * c + p.d * s) * 0.5,
      hz: (p.w * s + p.d * c) * 0.5,
    };
  };

  for (const loc of [citadel, ember, frost]) {
    assert.equal(loc.platforms.filter((p) => banned.has(p.kind)).length, 0, `${loc.id} must have zero boost/conveyor/wind/geyser/gust/ring_gate`);
    assert.ok(loc.platforms.filter((p) => p.decor === 'ring').length >= 15, `${loc.id} must have walkable ring platforms`);

    for (let i = 0; i < loc.platforms.length; i++) {
      const a = loc.platforms[i];
      const ha = halfFootprint(a);
      for (let j = i + 1; j < loc.platforms.length; j++) {
        const b = loc.platforms[j];
        if (Math.abs(a.y - b.y) > 2.4) continue;
        const hb = halfFootprint(b);
        const ox = (ha.hx + hb.hx) - Math.abs(a.x - b.x);
        const oz = (ha.hz + hb.hz) - Math.abs(a.z - b.z);
        assert.ok(
          !(ox > 0.05 && oz > 0.05),
          `${loc.id}: platforms ${a.id} and ${b.id} overlap by ${ox.toFixed(2)}x${oz.toFixed(2)} (dy=${(b.y - a.y).toFixed(2)})`,
        );
      }
    }
  }

  // Sunlit Citadel does NOT use Ember pendulums or Frost ice/seesaws
  assert.equal(citadel.platforms.filter((p) => !!p.pendulum || p.kind === 'ice' || p.kind === 'seesaw').length, 0);

  // Ember Spire keeps its signature swinging forge pendulums (NOT Frost ice/seesaws)
  assert.ok(ember.platforms.filter((p) => !!p.pendulum).length >= 15, 'Ember should have pendulums');
  assert.equal(ember.platforms.filter((p) => p.kind === 'ice' || p.kind === 'seesaw').length, 0);

  // Frost Sanctum keeps its signature ice decks & seesaws with non-white tinted slate/teal decks
  assert.ok(frost.platforms.filter((p) => p.kind === 'ice').length >= 30, 'Frost should have ice decks');
  assert.ok(frost.platforms.filter((p) => p.kind === 'seesaw').length >= 20, 'Frost should have seesaws');
  assert.equal(frost.platforms.filter((p) => !!p.pendulum).length, 0);
  assert.equal(frost.platforms.filter((p) => p.material === 'marble').length, 0, 'Frost should not use white marble decks');
});

test('conveyor pushes player, ice preserves drift, seesaw tilts, and geyser launches upward', () => {
  // 1) Conveyor belt carries grounded player along -Z
  const convPlats = createRuntimePlatforms([
    { id: 'c1', kind: 'conveyor', material: 'steel', x: 0, y: 0, z: 0, w: 8, h: 1, d: 12, conveyor: { dirX: 0, dirZ: -1, speed: 6.0 } },
  ]);
  const convCol: WorldBoxCollider[] = [];
  collectColliders(convPlats, convCol);
  const pConv = createInitialPlayerState();
  pConv.x = 0; pConv.y = 0; pConv.z = 0; pConv.grounded = true; pConv.groundPlatformId = 'c1';
  const ev: PhysicsEvent[] = [];
  for (let i = 0; i < 30; i++) stepPlayerPhysics(pConv, neutralInput(), convPlats, convCol, 'assisted', 1 / 60, ev);
  assert.ok(pConv.z < -2.2, `expected conveyor to push player toward -Z, got z=${pConv.z}`);

  // 2) Ice skating deck retains more speed after releasing forward input
  const icePlats = createRuntimePlatforms([
    { id: 'i1', kind: 'ice', material: 'marble', x: 0, y: 0, z: 0, w: 20, h: 1, d: 20 },
  ]);
  const iceCol: WorldBoxCollider[] = [];
  collectColliders(icePlats, iceCol);
  const pIce = createInitialPlayerState();
  pIce.x = 0; pIce.y = 0; pIce.z = 0; pIce.vx = 0; pIce.vz = -10; pIce.grounded = true; pIce.groundPlatformId = 'i1';
  stepPlayerPhysics(pIce, neutralInput(), icePlats, iceCol, 'assisted', 0.1, ev);
  assert.ok(pIce.onIce && Math.abs(pIce.vz) > 9.0, `expected ice drift, got vz=${pIce.vz}`);

  // 3) Seesaw plank tilts toward player offset from center
  const seePlats = createRuntimePlatforms([
    { id: 's1', kind: 'seesaw', material: 'steel', x: 0, y: 0, z: 0, w: 12, h: 0.7, d: 5, seesaw: { axis: 'x', maxTilt: 0.25 } },
  ]);
  const seeCol: WorldBoxCollider[] = [];
  collectColliders(seePlats, seeCol);
  const pSee = createInitialPlayerState();
  pSee.x = 4.0; pSee.y = 0; pSee.z = 0; pSee.grounded = true; pSee.groundPlatformId = 's1';
  for (let i = 0; i < 20; i++) stepPlayerPhysics(pSee, neutralInput(), seePlats, seeCol, 'assisted', 1 / 60, ev);
  assert.ok(seePlats[0].seesawTilt > 0.08, `expected positive seesaw tilt, got ${seePlats[0].seesawTilt}`);

  // 4) Erupting geyser launches player skyward
  const geyPlats = createRuntimePlatforms([
    { id: 'g1', kind: 'geyser', material: 'obsidian', x: 0, y: 0, z: 0, w: 4, h: 0.5, d: 4, geyser: { period: 4, activeDuration: 2, phase: 0, height: 10, lift: 16, radius: 2.5 } },
  ]);
  geyPlats[0].geyserState = 'erupt';
  const geyCol: WorldBoxCollider[] = [];
  collectColliders(geyPlats, geyCol);
  const pGey = createInitialPlayerState();
  pGey.x = 0; pGey.y = 0.2; pGey.z = 0; pGey.grounded = false;
  const gEv: PhysicsEvent[] = [];
  stepPlayerPhysics(pGey, neutralInput(), geyPlats, geyCol, 'assisted', 1 / 60, gEv);
  assert.ok(pGey.vy >= 15.0 && gEv.some((e) => e.type === 'geyser'), `expected geyser launch, got vy=${pGey.vy}`);
});

test('expanded 600/520/560m maps have zero INSIDE / Little Nightmares elements', () => {
  const expected: Record<string, number> = {
    sunlit_citadel: 600,
    volcanic_forge: 520,
    aurora_glacier: 560,
  };
  for (const loc of LOCATIONS) {
    assert.equal(loc.summitAltitude, expected[loc.id], `${loc.id} summit altitude`);
    assert.equal(loc.platforms.filter((p) => !!p.searchlight).length, 0, `${loc.id} searchlights removed`);
    assert.equal(loc.platforms.filter((p) => !!p.piston).length, 0, `${loc.id} pistons removed`);
    assert.equal(loc.platforms.filter((p) => !!p.shockwave).length, 0, `${loc.id} shockwaves removed`);
    assert.equal(loc.platforms.filter((p) => !!p.lanternCage).length, 0, `${loc.id} lantern cages removed`);
  }
});

test('searchlight alerts & knocks back, piston crushes only when slammed, shockwave can be jumped over', () => {
  // 1) Searchlight pointing along +Z catches player at (0, 0, 4)
  const slPlats = createRuntimePlatforms([
    {
      id: 'sl1',
      kind: 'stone',
      material: 'steel',
      x: 0,
      y: 0,
      z: 0,
      w: 14,
      h: 1,
      d: 14,
      searchlight: { speed: 0, range: 9, halfAngle: 0.35, phase: 0, towerHeight: 5 },
    },
  ]);
  slPlats[0].searchlightAngle = 0; // beam along +Z
  const slCol: WorldBoxCollider[] = [];
  collectColliders(slPlats, slCol);
  const pSl = createInitialPlayerState();
  pSl.x = 0; pSl.y = 0; pSl.z = 4; pSl.grounded = true;
  const slEv: PhysicsEvent[] = [];
  stepPlayerPhysics(pSl, neutralInput(), slPlats, slCol, 'assisted', 1 / 60, slEv);
  assert.equal(slPlats[0].searchlightAlert, true);
  assert.ok(slEv.some((e) => e.type === 'searchlightHit'));
  assert.ok(pSl.vz > 5.0);

  // 2) Hydraulic piston lets player pass safely when up, crushes when slammed
  const psPlats = createRuntimePlatforms([
    {
      id: 'ps1',
      kind: 'stone',
      material: 'steel',
      x: 0,
      y: 0,
      z: 0,
      w: 10,
      h: 1,
      d: 10,
      piston: { period: 4, phase: 0, width: 5, depth: 5, liftHeight: 5.4 },
    },
  ]);
  const psCol: WorldBoxCollider[] = [];
  collectColliders(psPlats, psCol);
  const pPs = createInitialPlayerState();
  pPs.x = 0.5; pPs.y = 0; pPs.z = 0.5; pPs.grounded = true;
  psPlats[0].pistonState = 'up';
  psPlats[0].pistonHeight = 5.4;
  const psEvUp: PhysicsEvent[] = [];
  stepPlayerPhysics(pPs, neutralInput(), psPlats, psCol, 'assisted', 1 / 60, psEvUp);
  assert.equal(psEvUp.some((e) => e.type === 'pistonHit'), false);

  psPlats[0].pistonState = 'slam';
  psPlats[0].pistonHeight = 0;
  const psEvSlam: PhysicsEvent[] = [];
  stepPlayerPhysics(pPs, neutralInput(), psPlats, psCol, 'assisted', 1 / 60, psEvSlam);
  assert.ok(psEvSlam.some((e) => e.type === 'pistonHit'));
  assert.ok(pPs.vy >= 7.0);

  // 3) Shockwave hits grounded player on ring radius, clears jumping player above 0.85m
  const swPlats = createRuntimePlatforms([
    {
      id: 'sw1',
      kind: 'stone',
      material: 'steel',
      x: 0,
      y: 0,
      z: 0,
      w: 16,
      h: 1,
      d: 16,
      shockwave: { period: 4, maxRadius: 7, phase: 0 },
    },
  ]);
  swPlats[0].shockwaveActive = true;
  swPlats[0].shockwaveRadius = 4.0;
  const swCol: WorldBoxCollider[] = [];
  collectColliders(swPlats, swCol);

  const pAir = createInitialPlayerState();
  pAir.x = 4.0; pAir.y = 1.4; pAir.z = 0; pAir.grounded = false;
  const swEvAir: PhysicsEvent[] = [];
  stepPlayerPhysics(pAir, neutralInput(), swPlats, swCol, 'assisted', 1 / 60, swEvAir);
  assert.equal(swEvAir.some((e) => e.type === 'shockwaveHit'), false);

  const pGround = createInitialPlayerState();
  pGround.x = 4.0; pGround.y = 0; pGround.z = 0; pGround.grounded = true;
  const swEvGround: PhysicsEvent[] = [];
  stepPlayerPhysics(pGround, neutralInput(), swPlats, swCol, 'assisted', 1 / 60, swEvGround);
  assert.ok(swEvGround.some((e) => e.type === 'shockwaveHit'));
  assert.ok(pGround.vx > 6.0);
});

test('sprint is significantly faster than run and dash fires immediately and buffers across cooldown', () => {
  const flatPlats = createRuntimePlatforms([
    { id: 'floor', kind: 'stone', material: 'travertine', x: 0, y: 0, z: 0, w: 60, h: 1, d: 60 },
  ]);
  const cols: WorldBoxCollider[] = [];
  collectColliders(flatPlats, cols);

  // 1) Sprint vs Run horizontal speed after 0.5s
  const pRun = createInitialPlayerState();
  const pSprint = createInitialPlayerState();
  const ev: PhysicsEvent[] = [];
  for (let i = 0; i < 30; i++) {
    stepPlayerPhysics(pRun, neutralInput({ moveZ: 1, sprint: false }), flatPlats, cols, 'assisted', 1 / 60, ev);
    stepPlayerPhysics(pSprint, neutralInput({ moveZ: 1, sprint: true }), flatPlats, cols, 'assisted', 1 / 60, ev);
  }
  const runSpeed = Math.hypot(pRun.vx, pRun.vz);
  const sprintSpeed = Math.hypot(pSprint.vx, pSprint.vz);
  assert.ok(sprintSpeed > runSpeed * 1.45, `expected sprint (${sprintSpeed.toFixed(2)}) >> run (${runSpeed.toFixed(2)})`);

  // 2) Dash triggers immediately even with neutral joystick input and covers strong forward burst
  const pDash = createInitialPlayerState();
  pDash.x = 0; pDash.y = 0; pDash.z = 0; pDash.grounded = true;
  const dEv: PhysicsEvent[] = [];
  stepPlayerPhysics(pDash, neutralInput({ dashJustPressed: true }), flatPlats, cols, 'assisted', 1 / 60, dEv);
  assert.ok(dEv.some((e) => e.type === 'dash'), 'expected dash event');
  assert.ok(pDash.dashTimer > 0 && Math.abs(pDash.vz) >= PHYSICS.DASH_SPEED * 0.99);

  // 3) Dash pressed 0.08s before cooldown expires buffers and fires automatically when ready
  const bEv: PhysicsEvent[] = [];
  pDash.grounded = true;
  pDash.dashAvailable = true;
  pDash.dashTimer = 0;
  pDash.dashCooldown = 0.08;
  stepPlayerPhysics(pDash, neutralInput({ dashJustPressed: true }), flatPlats, cols, 'assisted', 1 / 60, bEv);
  assert.equal(bEv.some((e) => e.type === 'dash'), false, 'should wait for cooldown');
  for (let i = 0; i < 8; i++) {
    stepPlayerPhysics(pDash, neutralInput(), flatPlats, cols, 'assisted', 1 / 60, bEv);
  }
  assert.ok(bEv.some((e) => e.type === 'dash'), 'buffered dash should fire when cooldown completes');
});

