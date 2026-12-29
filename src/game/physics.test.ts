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

      if (curr.viaBounce) {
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

