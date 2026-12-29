import { getZoneForY, START_SPAWN, SUMMIT_ALTITUDE } from './levelData';
import type {
  GameMode,
  LocationId,
  MaterialId,
  PhysicsEvent,
  PhysicsInput,
  PlatformDef,
  PlayerState,
  RuntimePlatformState,
  WorldBoxCollider,
} from './types';

export const PHYSICS = {
  GRAVITY: 26.0,
  RUN_SPEED: 8.6,
  SPRINT_SPEED: 11.2,
  GROUND_ACCEL: 58.0,
  GROUND_DECEL: 46.0,
  AIR_ACCEL: 28.0,
  AIR_DRAG: 3.8,
  JUMP_VELOCITY: 12.6,
  JUMP_CUT_MULT: 0.48,
  COYOTE_TIME: 0.15,
  JUMP_BUFFER_TIME: 0.16,
  DASH_SPEED: 18.0,
  DASH_DURATION: 0.18,
  DASH_COOLDOWN: 1.2,
  PLAYER_RADIUS: 0.42,
  PLAYER_HEIGHT: 1.72,
  MANTLE_MAX_HEIGHT: 1.0,
  MANTLE_BOOST_VY: 9.0,
  CRUMBLE_SHAKE_TIME: 0.85,
  CRUMBLE_RESPAWN_TIME: 2.8,
  FALL_RESET_Y: -13.5,
  TERMINAL_VELOCITY: -36.0,
  MAX_DT: 0.05,
} as const;

export function createInitialPlayerState(): PlayerState {
  return {
    x: START_SPAWN.x,
    y: START_SPAWN.y,
    z: START_SPAWN.z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0, // facing -Z toward the first stone step & arch
    grounded: true,
    groundPlatformId: 'start_island',
    groundMaterial: 'travertine',
    coyoteTimer: PHYSICS.COYOTE_TIME,
    jumpBufferTimer: 0,
    dashCooldown: 0,
    dashTimer: 0,
    dashDirX: 0,
    dashDirZ: -1,
    dashAvailable: true,
    mantleTimer: 0,
    walkDistance: 0,
    peakY: 0,
    falls: 0,
    activeCheckpointIndex: 0,
    activeCheckpointPos: { ...START_SPAWN },
    lastSurfaceY: 0,
    squashX: 1,
    squashY: 1,
    lastLandSpeed: 0,
    hitstopTimer: 0,
    reachedSummit: false,
  };
}

export function createRuntimePlatforms(defs: PlatformDef[]): RuntimePlatformState[] {
  return defs.map((def) => ({
    id: def.id,
    def,
    cx: def.x,
    cy: def.y,
    cz: def.z,
    prevCx: def.x,
    prevCy: def.y,
    prevCz: def.z,
    angle: def.rotY ?? def.rotating?.phase ?? 0,
    prevAngle: def.rotY ?? def.rotating?.phase ?? 0,
    crumbleState: 'solid',
    crumbleTimer: 0,
    bouncePulse: 0,
  }));
}

export function advancePlatforms(
  platforms: RuntimePlatformState[],
  simTime: number,
  dt: number,
): void {
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    p.prevCx = p.cx;
    p.prevCy = p.cy;
    p.prevCz = p.cz;
    p.prevAngle = p.angle;

    if (p.def.moving) {
      const m = p.def.moving;
      const offset = Math.sin(simTime * m.speed + m.phase) * m.amplitude;
      p.cx = p.def.x + (m.axis === 'x' ? offset : 0);
      p.cy = p.def.y + (m.axis === 'y' ? offset : 0);
      p.cz = p.def.z + (m.axis === 'z' ? offset : 0);
    }

    if (p.def.rotating) {
      p.angle = p.def.rotating.phase + simTime * p.def.rotating.speed;
    }

    if (p.crumbleState === 'shaking') {
      p.crumbleTimer -= dt;
      if (p.crumbleTimer <= 0) {
        p.crumbleState = 'gone';
        p.crumbleTimer = PHYSICS.CRUMBLE_RESPAWN_TIME;
      }
    } else if (p.crumbleState === 'gone') {
      p.crumbleTimer -= dt;
      if (p.crumbleTimer <= 0) {
        p.crumbleState = 'solid';
        p.crumbleTimer = 0;
      }
    }

    if (p.bouncePulse > 0) {
      p.bouncePulse = Math.max(0, p.bouncePulse - dt * 3.8);
    }
  }
}

export function collectColliders(
  platforms: RuntimePlatformState[],
  out: WorldBoxCollider[],
): WorldBoxCollider[] {
  out.length = 0;
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (p.crumbleState === 'gone') continue;

    const dx = p.cx - p.prevCx;
    const dy = p.cy - p.prevCy;
    const dz = p.cz - p.prevCz;
    const dAngle = p.angle - p.prevAngle;

    if (p.def.rotating) {
      const r = p.def.rotating;
      // Central hub disc approximation
      out.push({
        cx: p.cx,
        topY: p.cy,
        bottomY: p.cy - r.height,
        cz: p.cz,
        halfW: r.width * 0.65,
        halfD: r.width * 0.65,
        rotY: p.angle,
        platformId: p.id,
        kind: p.def.kind,
        material: p.def.material,
        dx,
        dy,
        dz,
        dAngle,
        bounceVelocity: 0,
      });
      // Arm 1 along local X
      out.push({
        cx: p.cx,
        topY: p.cy,
        bottomY: p.cy - r.height,
        cz: p.cz,
        halfW: r.length * 0.5,
        halfD: r.width * 0.5,
        rotY: p.angle,
        platformId: p.id,
        kind: p.def.kind,
        material: p.def.material,
        dx,
        dy,
        dz,
        dAngle,
        bounceVelocity: 0,
      });
      if (r.arms === 4) {
        // Arm 2 perpendicular along local Z
        out.push({
          cx: p.cx,
          topY: p.cy,
          bottomY: p.cy - r.height,
          cz: p.cz,
          halfW: r.width * 0.5,
          halfD: r.length * 0.5,
          rotY: p.angle,
          platformId: p.id,
          kind: p.def.kind,
          material: p.def.material,
          dx,
          dy,
          dz,
          dAngle,
          bounceVelocity: 0,
        });
      }
    } else {
      out.push({
        cx: p.cx,
        topY: p.cy,
        bottomY: p.cy - p.def.h,
        cz: p.cz,
        halfW: p.def.w * 0.5,
        halfD: p.def.d * 0.5,
        rotY: p.angle,
        platformId: p.id,
        kind: p.def.kind,
        material: p.def.material,
        dx,
        dy,
        dz,
        dAngle,
        bounceVelocity: p.def.bounceVelocity ?? 0,
      });
    }
  }
  return out;
}

export function pointToBoxLocal(
  wx: number,
  wz: number,
  box: WorldBoxCollider,
): { lx: number; lz: number } {
  const rx = wx - box.cx;
  const rz = wz - box.cz;
  if (box.rotY === 0) return { lx: rx, lz: rz };
  const c = Math.cos(-box.rotY);
  const s = Math.sin(-box.rotY);
  return {
    lx: rx * c + rz * s,
    lz: -rx * s + rz * c,
  };
}

export function boxLocalToWorldDelta(
  lx: number,
  lz: number,
  rotY: number,
): { wx: number; wz: number } {
  if (rotY === 0) return { wx: lx, wz: lz };
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  return {
    wx: lx * c + lz * s,
    wz: -lx * s + lz * c,
  };
}

function getPlatformById(
  platforms: RuntimePlatformState[],
  id: string | null,
): RuntimePlatformState | null {
  if (!id) return null;
  for (let i = 0; i < platforms.length; i++) {
    if (platforms[i].id === id) return platforms[i];
  }
  return null;
}

function wrapAngle(a: number): number {
  let res = a % (Math.PI * 2);
  if (res > Math.PI) res -= Math.PI * 2;
  if (res < -Math.PI) res += Math.PI * 2;
  return res;
}

export function dampValue(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  const diff = wrapAngle(target - current);
  return current + diff * (1 - Math.exp(-lambda * dt));
}

/** Cast vertically downward from (x, y + 0.5, z) to place contact shadow cleanly */
export function findSurfaceBelow(
  x: number,
  y: number,
  z: number,
  colliders: WorldBoxCollider[],
): number {
  let bestY = -100;
  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    if (b.topY > y + 0.45) continue;
    if (b.topY <= bestY) continue;
    const { lx, lz } = pointToBoxLocal(x, z, b);
    if (Math.abs(lx) <= b.halfW + 0.1 && Math.abs(lz) <= b.halfD + 0.1) {
      bestY = b.topY;
    }
  }
  return bestY;
}

export function resetPlayerToCheckpoint(
  player: PlayerState,
  mode: GameMode,
  events: PhysicsEvent[],
  countAsFall: boolean,
): void {
  if (countAsFall) player.falls += 1;
  const target =
    mode === 'assisted' && player.activeCheckpointIndex > 0
      ? player.activeCheckpointPos
      : START_SPAWN;

  player.x = target.x;
  player.y = target.y + 0.12;
  player.z = target.z;
  player.vx = 0;
  player.vy = 0;
  player.vz = 0;
  player.grounded = true;
  player.groundPlatformId = null;
  player.coyoteTimer = PHYSICS.COYOTE_TIME;
  player.jumpBufferTimer = 0;
  player.dashTimer = 0;
  player.dashAvailable = true;
  player.mantleTimer = 0;
  player.squashX = 1.22;
  player.squashY = 0.78;

  events.push({
    type: 'fallReset',
    intensity: 1,
    x: player.x,
    y: player.y,
    z: player.z,
  });
}

export function stepPlayerPhysics(
  player: PlayerState,
  input: PhysicsInput,
  platforms: RuntimePlatformState[],
  colliders: WorldBoxCollider[],
  mode: GameMode,
  rawDt: number,
  events: PhysicsEvent[],
  locationId: LocationId = 'sunlit_citadel',
  summitAltitude: number = SUMMIT_ALTITUDE,
): void {
  const dt = Math.min(Math.max(rawDt, 0), PHYSICS.MAX_DT);
  if (dt <= 0) return;

  const prevZone = getZoneForY(player.y, locationId);

  // Decay visual squash-and-stretch smoothly even during hitstop
  player.squashX = dampValue(player.squashX, 1, 14, dt);
  player.squashY = dampValue(player.squashY, 1, 14, dt);

  if (player.hitstopTimer > 0) {
    player.hitstopTimer = Math.max(0, player.hitstopTimer - dt);
    return;
  }

  // Carry player with the platform they were standing on before running movement
  if (player.grounded && player.groundPlatformId) {
    const plat = getPlatformById(platforms, player.groundPlatformId);
    if (plat && plat.crumbleState !== 'gone') {
      const dx = plat.cx - plat.prevCx;
      const dy = plat.cy - plat.prevCy;
      const dz = plat.cz - plat.prevCz;
      const dAngle = plat.angle - plat.prevAngle;

      player.x += dx;
      player.y += dy;
      player.z += dz;

      if (Math.abs(dAngle) > 1e-6) {
        // Rotate player position around platform center
        const rx = player.x - plat.cx;
        const rz = player.z - plat.cz;
        const c = Math.cos(dAngle);
        const s = Math.sin(dAngle);
        player.x = plat.cx + rx * c + rz * s;
        player.z = plat.cz - rx * s + rz * c;
        player.yaw = wrapAngle(player.yaw + dAngle);
      }
    } else {
      player.grounded = false;
      player.groundPlatformId = null;
    }
  }

  // Cooldowns & buffers
  player.dashCooldown = Math.max(0, player.dashCooldown - dt);
  player.mantleTimer = Math.max(0, player.mantleTimer - dt);

  if (input.jumpJustPressed) {
    player.jumpBufferTimer = PHYSICS.JUMP_BUFFER_TIME;
  } else {
    player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
  }

  if (player.grounded) {
    player.coyoteTimer = PHYSICS.COYOTE_TIME;
    player.dashAvailable = true;
  } else {
    player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
  }

  // Compute camera-relative movement vector
  const forwardX = -Math.sin(input.cameraYaw);
  const forwardZ = -Math.cos(input.cameraYaw);
  const rightX = Math.cos(input.cameraYaw);
  const rightZ = -Math.sin(input.cameraYaw);

  let wishX = forwardX * input.moveZ + rightX * input.moveX;
  let wishZ = forwardZ * input.moveZ + rightZ * input.moveX;
  const wishMag = Math.hypot(wishX, wishZ);
  if (wishMag > 1e-4) {
    const scale = Math.min(1, wishMag) / wishMag;
    wishX *= scale;
    wishZ *= scale;
  } else {
    wishX = 0;
    wishZ = 0;
  }

  // Dash initiation (edge-triggered, works in air or on ground)
  if (input.dashJustPressed && player.dashCooldown <= 0 && player.dashAvailable) {
    const dx = wishMag > 0.15 ? wishX : -Math.sin(player.yaw);
    const dz = wishMag > 0.15 ? wishZ : -Math.cos(player.yaw);
    const len = Math.hypot(dx, dz) || 1;
    player.dashDirX = dx / len;
    player.dashDirZ = dz / len;
    player.dashTimer = PHYSICS.DASH_DURATION;
    player.dashCooldown = PHYSICS.DASH_COOLDOWN;
    player.dashAvailable = false;
    player.vx = player.dashDirX * PHYSICS.DASH_SPEED;
    player.vz = player.dashDirZ * PHYSICS.DASH_SPEED;
    player.vy = Math.max(player.vy, 2.2);
    player.grounded = false;
    player.groundPlatformId = null;
    player.yaw = Math.atan2(-player.dashDirX, -player.dashDirZ);
    player.squashX = 0.82;
    player.squashY = 1.2;

    events.push({
      type: 'dash',
      intensity: 0.9,
      x: player.x,
      y: player.y + 0.9,
      z: player.z,
    });
  }

  // Horizontal velocity update
  const targetMaxSpeed = input.sprint ? PHYSICS.SPRINT_SPEED : PHYSICS.RUN_SPEED;
  if (player.dashTimer > 0) {
    player.dashTimer = Math.max(0, player.dashTimer - dt);
    player.vx = player.dashDirX * PHYSICS.DASH_SPEED;
    player.vz = player.dashDirZ * PHYSICS.DASH_SPEED;
  } else {
    const targetVx = wishX * targetMaxSpeed;
    const targetVz = wishZ * targetMaxSpeed;
    const accel = player.grounded
      ? wishMag > 0.05
        ? PHYSICS.GROUND_ACCEL
        : PHYSICS.GROUND_DECEL
      : wishMag > 0.05
        ? PHYSICS.AIR_ACCEL
        : PHYSICS.AIR_DRAG;

    const maxDelta = accel * dt;
    const dvx = targetVx - player.vx;
    const dvz = targetVz - player.vz;
    const dLen = Math.hypot(dvx, dvz);
    if (dLen <= maxDelta) {
      player.vx = targetVx;
      player.vz = targetVz;
    } else if (dLen > 1e-6) {
      player.vx += (dvx / dLen) * maxDelta;
      player.vz += (dvz / dLen) * maxDelta;
    }
  }

  // Facing direction smoothly follows input direction
  if (wishMag > 0.12 && player.dashTimer <= 0) {
    const desiredYaw = Math.atan2(-wishX, -wishZ);
    player.yaw = dampAngle(player.yaw, desiredYaw, player.grounded ? 14 : 7, dt);
  }

  // Jump execution (buffered + coyote time)
  if (player.jumpBufferTimer > 0 && player.coyoteTimer > 0) {
    player.vy = PHYSICS.JUMP_VELOCITY;
    player.grounded = false;
    player.coyoteTimer = 0;
    player.jumpBufferTimer = 0;
    player.groundPlatformId = null;
    player.squashX = 0.84;
    player.squashY = 1.2;

    events.push({
      type: 'jump',
      intensity: 0.7,
      material: player.groundMaterial,
      x: player.x,
      y: player.y,
      z: player.z,
    });
  }

  // Variable jump height cut when releasing jump early while ascending
  if (!input.jumpHeld && player.vy > 3.6 && player.mantleTimer <= 0) {
    player.vy = Math.max(3.6, player.vy - PHYSICS.GRAVITY * 1.45 * dt);
  }

  // Gravity
  if (!player.grounded) {
    const gravScale = player.dashTimer > 0 ? 0.25 : 1.0;
    player.vy = Math.max(
      PHYSICS.TERMINAL_VELOCITY,
      player.vy - PHYSICS.GRAVITY * gravScale * dt,
    );
  } else {
    player.vy = -0.35; // gentle downward stick to keep contact with slight vertical oscillation
  }

  // Sub-step movement to prevent tunneling through thin platforms on fast falls
  const steps = Math.abs(player.vy * dt) > 0.45 ? 3 : 2;
  const subDt = dt / steps;
  const prevGrounded = player.grounded;
  const fallSpeedBeforeStep = player.vy;

  let landedThisFrame = false;
  let landedMaterial: MaterialId = player.groundMaterial;
  let bouncedThisFrame = false;
  let mantledThisFrame = false;

  for (let s = 0; s < steps; s++) {
    const prevY = player.y;
    player.x += player.vx * subDt;
    player.z += player.vz * subDt;
    player.y += player.vy * subDt;

    let supportedBox: WorldBoxCollider | null = null;
    let highestSupportY = -Infinity;

    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      const { lx, lz } = pointToBoxLocal(player.x, player.z, b);
      const ex = b.halfW + PHYSICS.PLAYER_RADIUS * 0.72;
      const ez = b.halfD + PHYSICS.PLAYER_RADIUS * 0.72;

      const insideXZ = Math.abs(lx) <= ex && Math.abs(lz) <= ez;
      if (!insideXZ) continue;

      // 1) Top surface landing check
      const prevFeetAbove = prevY >= b.topY - 0.34;
      const nowAtOrBelow = player.y <= b.topY + 0.08;
      if (player.vy <= 0.15 && prevFeetAbove && nowAtOrBelow && b.topY > highestSupportY) {
        highestSupportY = b.topY;
        supportedBox = b;
        continue;
      }

      // 2) Side collision + automatic Parkour Ledge Mantle!
      const overlapsVertical =
        player.y < b.topY - 0.08 && player.y + PHYSICS.PLAYER_HEIGHT > b.bottomY + 0.05;
      if (!overlapsVertical) continue;

      const penX = b.halfW + PHYSICS.PLAYER_RADIUS - Math.abs(lx);
      const penZ = b.halfD + PHYSICS.PLAYER_RADIUS - Math.abs(lz);

      if (penX > 0 && penZ > 0) {
        const ledgeGap = b.topY - player.y;
        const movingToward = wishMag > 0.2;
        if (
          !player.grounded &&
          ledgeGap > 0.05 &&
          ledgeGap <= PHYSICS.MANTLE_MAX_HEIGHT &&
          movingToward &&
          player.vy > -12 &&
          player.mantleTimer <= 0 &&
          b.kind !== 'crumble'
        ) {
          // Smooth Parkour Mantle Vault up onto the ledge!
          player.y = b.topY + 0.06;
          player.vy = PHYSICS.MANTLE_BOOST_VY * 0.42;
          player.grounded = true;
          player.groundPlatformId = b.platformId;
          player.groundMaterial = b.material;
          player.mantleTimer = 0.22;
          player.dashAvailable = true;
          player.squashX = 1.15;
          player.squashY = 0.85;
          supportedBox = b;
          highestSupportY = b.topY;
          mantledThisFrame = true;
          break;
        }

        // Standard horizontal push-out in local box coordinates
        let pushLx = 0;
        let pushLz = 0;
        if (penX < penZ) {
          pushLx = lx >= 0 ? penX : -penX;
        } else {
          pushLz = lz >= 0 ? penZ : -penZ;
        }
        const worldPush = boxLocalToWorldDelta(pushLx, pushLz, b.rotY);
        player.x += worldPush.wx;
        player.z += worldPush.wz;

        // Damp velocity into the wall slightly so player glides cleanly along ledges
        if (penX < penZ) {
          const n = boxLocalToWorldDelta(lx >= 0 ? 1 : -1, 0, b.rotY);
          const vn = player.vx * n.wx + player.vz * n.wz;
          if (vn < 0) {
            player.vx -= vn * n.wx;
            player.vz -= vn * n.wz;
          }
        } else {
          const n = boxLocalToWorldDelta(0, lz >= 0 ? 1 : -1, b.rotY);
          const vn = player.vx * n.wx + player.vz * n.wz;
          if (vn < 0) {
            player.vx -= vn * n.wx;
            player.vz -= vn * n.wz;
          }
        }
      }
    }

    if (supportedBox) {
      player.y = highestSupportY;
      player.groundPlatformId = supportedBox.platformId;
      player.groundMaterial = supportedBox.material;
      landedMaterial = supportedBox.material;

      // Trigger bounce pad immediately!
      if (supportedBox.kind === 'bounce' && supportedBox.bounceVelocity > 0) {
        player.vy = supportedBox.bounceVelocity;
        player.grounded = false;
        player.coyoteTimer = 0;
        player.dashAvailable = true;
        player.squashX = 0.78;
        player.squashY = 1.28;
        bouncedThisFrame = true;

        const plat = getPlatformById(platforms, supportedBox.platformId);
        if (plat) plat.bouncePulse = 1.0;

        events.push({
          type: 'bounce',
          intensity: 1.0,
          x: player.x,
          y: player.y,
          z: player.z,
        });
        break;
      }

      // Trigger crumble slab telegraph!
      if (supportedBox.kind === 'crumble') {
        const plat = getPlatformById(platforms, supportedBox.platformId);
        if (plat && plat.crumbleState === 'solid') {
          plat.crumbleState = 'shaking';
          plat.crumbleTimer = PHYSICS.CRUMBLE_SHAKE_TIME;
          events.push({
            type: 'crumbleStart',
            intensity: 0.75,
            material: supportedBox.material,
            x: plat.cx,
            y: plat.cy,
            z: plat.cz,
          });
        }
      }

      // Activate checkpoint beacon!
      if (supportedBox.kind === 'checkpoint') {
        const plat = getPlatformById(platforms, supportedBox.platformId);
        const cpIdx = plat?.def.checkpointIndex ?? 0;
        if (cpIdx > player.activeCheckpointIndex) {
          player.activeCheckpointIndex = cpIdx;
          player.activeCheckpointPos = {
            x: plat!.def.x,
            y: plat!.def.y,
            z: plat!.def.z,
          };
          events.push({
            type: 'checkpoint',
            intensity: 1.0,
            x: plat!.def.x,
            y: plat!.def.y + 1.5,
            z: plat!.def.z,
            label: plat!.def.checkpointLabel ?? `Checkpoint ${cpIdx}`,
          });
        }
      }

      // Check summit victory!
      if (supportedBox.kind === 'summit' && !player.reachedSummit) {
        player.reachedSummit = true;
        player.peakY = Math.max(player.peakY, summitAltitude);
        events.push({
          type: 'summit',
          intensity: 1.0,
          x: player.x,
          y: player.y + 1.0,
          z: player.z,
          label: 'Sky Crown Sanctuary',
        });
      }

      if (!prevGrounded && !mantledThisFrame) {
        landedThisFrame = true;
      }
      player.grounded = true;
      player.vy = 0;
    } else {
      player.grounded = false;
      player.groundPlatformId = null;
    }
  }

  if (mantledThisFrame) {
    events.push({
      type: 'mantle',
      intensity: 0.65,
      material: landedMaterial,
      x: player.x,
      y: player.y,
      z: player.z,
    });
  } else if (landedThisFrame && !bouncedThisFrame) {
    const impact = Math.min(1, Math.max(0.2, Math.abs(fallSpeedBeforeStep) / 26));
    player.lastLandSpeed = Math.abs(fallSpeedBeforeStep);
    player.squashX = 1 + impact * 0.24;
    player.squashY = 1 - impact * 0.26;
    if (Math.abs(fallSpeedBeforeStep) > 22) {
      player.hitstopTimer = 0.04;
    }
    events.push({
      type: 'land',
      intensity: impact,
      material: landedMaterial,
      x: player.x,
      y: player.y,
      z: player.z,
    });
  }

  // Distance-synced footstep cycle for animation & footsteps audio
  const speedXZ = Math.hypot(player.vx, player.vz);
  if (player.grounded && speedXZ > 1.2) {
    const prevStride = Math.floor(player.walkDistance / 2.2);
    player.walkDistance += speedXZ * dt;
    const nextStride = Math.floor(player.walkDistance / 2.2);
    if (nextStride > prevStride) {
      events.push({
        type: 'step',
        intensity: Math.min(1, speedXZ / PHYSICS.SPRINT_SPEED),
        material: player.groundMaterial,
        x: player.x,
        y: player.y,
        z: player.z,
      });
    }
  }

  // Track peak altitude & update shadow surface
  if (player.y > player.peakY) {
    player.peakY = player.y;
  }
  player.lastSurfaceY = findSurfaceBelow(player.x, player.y, player.z, colliders);

  // Zone transition notification
  const nextZone = getZoneForY(player.y, locationId);
  if (nextZone.id !== prevZone.id && player.y > prevZone.maxY - 2) {
    events.push({
      type: 'zoneChange',
      intensity: 0.8,
      x: player.x,
      y: player.y,
      z: player.z,
      label: nextZone.name,
    });
  }

  // Cloud sea fall recovery
  if (player.y < PHYSICS.FALL_RESET_Y) {
    resetPlayerToCheckpoint(player, mode, events, true);
  }
}

/**
 * Pure reachability calculator used in unit tests to guarantee every sequential jump
 * in the vertical course is physically clearable with standard sprint-jump + auto-mantle.
 */
export function maxJumpHeight(): number {
  return (PHYSICS.JUMP_VELOCITY * PHYSICS.JUMP_VELOCITY) / (2 * PHYSICS.GRAVITY);
}

export function maxBounceHeight(bounceVelocity: number): number {
  return (bounceVelocity * bounceVelocity) / (2 * PHYSICS.GRAVITY);
}

export function horizontalGapBetweenPlatforms(a: PlatformDef, b: PlatformDef): number {
  // Approximate center-to-center distance minus conservative half-extents projected on line
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 1e-4) return 0;
  const rA = Math.min(a.w, a.d) * 0.5;
  const rB = Math.min(b.w, b.d) * 0.5;
  const maxExtA = Math.hypot(a.w * 0.5, a.d * 0.5);
  const maxExtB = Math.hypot(b.w * 0.5, b.d * 0.5);
  const nx = Math.abs(dx / dist);
  const nz = Math.abs(dz / dist);
  const estA = Math.min(maxExtA, Math.max(rA, (nx * a.w + nz * a.d) * 0.45));
  const estB = Math.min(maxExtB, Math.max(rB, (nx * b.w + nz * b.d) * 0.45));
  return Math.max(0, dist - estA - estB);
}

/**
 * Unreal Engine USpringArmComponent-style collision probe.
 * Sweeps segment from pivot (px, py, pz) to target camera (tx, ty, tz) against
 * oriented platform colliders and returns safe clipped arm length [minDist..fullDist].
 */
export function computeSpringArmDistance(
  px: number,
  py: number,
  pz: number,
  tx: number,
  ty: number,
  tz: number,
  colliders: WorldBoxCollider[],
  padding = 0.35,
  minDist = 1.8,
): number {
  const dx = tx - px;
  const dy = ty - py;
  const dz = tz - pz;
  const fullDist = Math.hypot(dx, dy, dz);
  if (fullDist < 1e-4) return minDist;

  let bestT = 1.0;

  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    // Transform ray origin & direction into box local XZ frame
    const rx0 = px - b.cx;
    const rz0 = pz - b.cz;
    let ox = rx0;
    let oz = rz0;
    let vx = dx;
    let vz = dz;
    if (b.rotY !== 0) {
      const c = Math.cos(-b.rotY);
      const s = Math.sin(-b.rotY);
      ox = rx0 * c + rz0 * s;
      oz = -rx0 * s + rz0 * c;
      vx = dx * c + dz * s;
      vz = -dx * s + dz * c;
    }

    const hw = b.halfW + padding * 0.5;
    const hd = b.halfD + padding * 0.5;
    const minY = b.bottomY - padding * 0.4;
    const maxY = b.topY + padding * 0.4;

    // Slab intersection along X, Y, Z
    let tMin = 0.0;
    let tMax = bestT;

    if (Math.abs(vx) < 1e-6) {
      if (ox < -hw || ox > hw) continue;
    } else {
      const inv = 1 / vx;
      let t1 = (-hw - ox) * inv;
      let t2 = (hw - ox) * inv;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      if (t1 > tMin) tMin = t1;
      if (t2 < tMax) tMax = t2;
      if (tMin > tMax) continue;
    }

    if (Math.abs(dy) < 1e-6) {
      if (py < minY || py > maxY) continue;
    } else {
      const inv = 1 / dy;
      let t1 = (minY - py) * inv;
      let t2 = (maxY - py) * inv;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      if (t1 > tMin) tMin = t1;
      if (t2 < tMax) tMax = t2;
      if (tMin > tMax) continue;
    }

    if (Math.abs(vz) < 1e-6) {
      if (oz < -hd || oz > hd) continue;
    } else {
      const inv = 1 / vz;
      let t1 = (-hd - oz) * inv;
      let t2 = (hd - oz) * inv;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      if (t1 > tMin) tMin = t1;
      if (t2 < tMax) tMax = t2;
      if (tMin > tMax) continue;
    }

    // Ignore box if camera pivot itself starts inside/grazing the slab the player stands on
    if (tMin > 0.04 && tMin < bestT) {
      bestT = tMin;
    }
  }

  const hitDist = bestT * fullDist - (bestT < 1.0 ? padding * 0.65 : 0);
  return Math.max(minDist, Math.min(fullDist, hitDist));
}

