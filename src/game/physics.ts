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
  SPRINT_SPEED: 14.0,
  GROUND_ACCEL: 58.0,
  GROUND_DECEL: 46.0,
  AIR_ACCEL: 28.0,
  AIR_DRAG: 3.8,
  JUMP_VELOCITY: 13.0,
  JUMP_CUT_MULT: 0.48,
  COYOTE_TIME: 0.15,
  JUMP_BUFFER_TIME: 0.16,
  DASH_SPEED: 22.5,
  DASH_DURATION: 0.22,
  DASH_COOLDOWN: 0.85,
  DASH_BUFFER_TIME: 0.16,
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
    dashBufferTimer: 0,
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
    boostTimer: 0,
    inWind: false,
    onIce: false,
    inGust: false,
    airFlipTimer: 0,
    landRecovery: 0,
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
    blinkState: 'solid',
    sweeperAngle: def.sweeper?.phase ?? 0,
    ringCooldown: 0,
    boostPulse: 0,
    geyserState: 'idle',
    geyserCooldown: 0,
    pendulumAngle: def.pendulum?.phase ?? 0,
    seesawTilt: 0,
    searchlightAngle: def.searchlight?.phase ?? 0,
    searchlightAlert: false,
    searchlightCooldown: 0,
    pistonState: 'up',
    pistonHeight: def.piston?.liftHeight ?? 4.8,
    pistonCooldown: 0,
    shockwaveRadius: 0,
    shockwaveActive: false,
    shockwaveCooldown: 0,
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

    if (p.def.blink) {
      const { period, onRatio, phase } = p.def.blink;
      const t = ((simTime + phase) % period + period) % period;
      const onTime = period * onRatio;
      if (t < onTime - 0.65) {
        p.blinkState = 'solid';
      } else if (t < onTime) {
        p.blinkState = 'warn';
      } else {
        p.blinkState = 'gone';
      }
    }

    if (p.def.sweeper) {
      p.sweeperAngle += p.def.sweeper.speed * dt;
    }

    if (p.ringCooldown > 0) {
      p.ringCooldown = Math.max(0, p.ringCooldown - dt);
    }

    if (p.boostPulse > 0) {
      p.boostPulse = Math.max(0, p.boostPulse - dt * 3.5);
    }

    if (p.geyserCooldown > 0) {
      p.geyserCooldown = Math.max(0, p.geyserCooldown - dt);
    }

    if (p.def.geyser) {
      const g = p.def.geyser;
      const t = ((simTime + g.phase) % g.period + g.period) % g.period;
      if (t < g.activeDuration) {
        p.geyserState = 'erupt';
      } else if (t > g.period - 0.95) {
        p.geyserState = 'warn';
      } else {
        p.geyserState = 'idle';
      }
    }

    if (p.def.pendulum) {
      const pd = p.def.pendulum;
      p.pendulumAngle = Math.sin(simTime * pd.speed + pd.phase) * pd.maxAngle;
    }

    if (p.def.seesaw) {
      p.seesawTilt = dampValue(p.seesawTilt, 0, 1.8, dt);
    }

    // INSIDE / Little Nightmares: Sweeping Watcher Eye Searchlight
    if (p.def.searchlight) {
      p.searchlightAngle += p.def.searchlight.speed * dt;
      p.searchlightCooldown = Math.max(0, p.searchlightCooldown - dt);
      p.searchlightAlert = false;
    }

    // INSIDE: Heavy Hydraulic Piston Press cycle (up -> warn -> slam -> lift)
    if (p.def.piston) {
      const ps = p.def.piston;
      p.pistonCooldown = Math.max(0, p.pistonCooldown - dt);
      const t = (((simTime + ps.phase) % ps.period) + ps.period) % ps.period;
      const frac = t / ps.period;
      if (frac < 0.45) {
        p.pistonState = 'up';
        p.pistonHeight = ps.liftHeight;
      } else if (frac < 0.62) {
        // Subtle rumble telegraph before dropping
        p.pistonState = 'warn';
        p.pistonHeight = ps.liftHeight - 0.35 + Math.sin(simTime * 48) * 0.14;
      } else if (frac < 0.72) {
        // Rapid crushing slam straight down onto the deck!
        const dropT = (frac - 0.62) / 0.1;
        p.pistonState = 'slam';
        p.pistonHeight = Math.max(0, ps.liftHeight * (1 - dropT * dropT));
      } else if (frac < 0.84) {
        p.pistonState = 'slam';
        p.pistonHeight = 0;
      } else {
        // Slow heavy hydraulic lift back up
        const liftT = (frac - 0.84) / 0.16;
        p.pistonState = 'lift';
        p.pistonHeight = ps.liftHeight * liftT;
      }
    }

    // INSIDE: Sonic Shockwave Pulse Ring expanding across generator deck
    if (p.def.shockwave) {
      const sw = p.def.shockwave;
      p.shockwaveCooldown = Math.max(0, p.shockwaveCooldown - dt);
      const t = (((simTime + sw.phase) % sw.period) + sw.period) % sw.period;
      const activeDur = sw.period * 0.58;
      if (t < activeDur) {
        p.shockwaveActive = true;
        p.shockwaveRadius = (t / activeDur) * sw.maxRadius;
      } else {
        p.shockwaveActive = false;
        p.shockwaveRadius = 0;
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
    if (p.crumbleState === 'gone' || p.blinkState === 'gone') continue;
    if (p.def.kind === 'wind' || p.def.kind === 'ring_gate' || p.def.kind === 'geyser' || p.def.kind === 'gust') continue;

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
        boost: p.def.boost,
        conveyor: p.def.conveyor,
        seesawAxis: p.def.seesaw?.axis,
        seesawTilt: p.seesawTilt,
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
  player.dashBufferTimer = 0;
  player.dashCooldown = 0;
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
  player.boostTimer = Math.max(0, player.boostTimer - dt);
  player.airFlipTimer = Math.max(0, player.airFlipTimer - dt);
  player.landRecovery = Math.max(0, player.landRecovery - dt);
  player.inWind = false;
  player.inGust = false;

  // Carry conveyor drift, ice state, and dynamic tilting seesaw physics from platform underneath
  let standingOnIce = false;
  if (player.grounded && player.groundPlatformId) {
    const plat = getPlatformById(platforms, player.groundPlatformId);
    if (plat) {
      if (plat.def.kind === 'ice') {
        standingOnIce = true;
      }
      if (plat.def.conveyor) {
        const cv = plat.def.conveyor;
        const mag = Math.hypot(cv.dirX, cv.dirZ) || 1;
        player.x += (cv.dirX / mag) * cv.speed * dt;
        player.z += (cv.dirZ / mag) * cv.speed * dt;
      }
      if (plat.def.seesaw) {
        const sw = plat.def.seesaw;
        const rx = player.x - plat.cx;
        const rz = player.z - plat.cz;
        const cos = Math.cos(-plat.angle);
        const sin = Math.sin(-plat.angle);
        const lx = rx * cos + rz * sin;
        const lz = -rx * sin + rz * cos;
        const offset = sw.axis === 'x' ? lx : lz;
        const halfSpan = Math.max(1.5, (sw.axis === 'x' ? plat.def.w : plat.def.d) * 0.45);
        const norm = Math.max(-1, Math.min(1, offset / halfSpan));
        const targetTilt = norm * sw.maxTilt;
        plat.seesawTilt = dampValue(plat.seesawTilt, targetTilt, 6.2, dt);
        // Gentle downhill slide along tilted seesaw plank
        const slideAcc = Math.sin(plat.seesawTilt) * 9.5;
        const slideLocalX = sw.axis === 'x' ? slideAcc * dt : 0;
        const slideLocalZ = sw.axis === 'z' ? slideAcc * dt : 0;
        const wd = boxLocalToWorldDelta(slideLocalX, slideLocalZ, plat.angle);
        player.vx += wd.wx;
        player.vz += wd.wz;
      }
    }
  }
  player.onIce = standingOnIce;

  if (input.jumpJustPressed) {
    player.jumpBufferTimer = PHYSICS.JUMP_BUFFER_TIME;
  } else {
    player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
  }

  if (input.dashJustPressed) {
    player.dashBufferTimer = PHYSICS.DASH_BUFFER_TIME;
  } else {
    player.dashBufferTimer = Math.max(0, player.dashBufferTimer - dt);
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

  // Dash initiation (buffered, works on ground or in air)
  if (player.dashBufferTimer > 0 && player.dashCooldown <= 0 && player.dashAvailable) {
    const dx = wishMag > 0.15 ? wishX : -Math.sin(player.yaw);
    const dz = wishMag > 0.15 ? wishZ : -Math.cos(player.yaw);
    const len = Math.hypot(dx, dz) || 1;
    player.dashDirX = dx / len;
    player.dashDirZ = dz / len;
    player.dashTimer = PHYSICS.DASH_DURATION;
    player.dashBufferTimer = 0;
    player.dashCooldown = PHYSICS.DASH_COOLDOWN;
    player.dashAvailable = false;
    player.vx = player.dashDirX * PHYSICS.DASH_SPEED;
    player.vz = player.dashDirZ * PHYSICS.DASH_SPEED;
    player.vy = Math.max(player.vy, 3.0);
    player.grounded = false;
    player.groundPlatformId = null;
    player.yaw = Math.atan2(-player.dashDirX, -player.dashDirZ);
    player.squashX = 0.8;
    player.squashY = 1.24;

    events.push({
      type: 'dash',
      intensity: 0.9,
      x: player.x,
      y: player.y + 0.9,
      z: player.z,
    });
  }

  // Horizontal velocity update (ice skating momentum vs crisp stone grip!)
  const iceSpeedMult = player.onIce ? 1.24 : 1.0;
  const targetMaxSpeed = (input.sprint ? PHYSICS.SPRINT_SPEED : PHYSICS.RUN_SPEED) * iceSpeedMult;
  if (player.dashTimer > 0) {
    player.dashTimer = Math.max(0, player.dashTimer - dt);
    player.vx = player.dashDirX * PHYSICS.DASH_SPEED;
    player.vz = player.dashDirZ * PHYSICS.DASH_SPEED;
  } else if (player.boostTimer > 0) {
    // Allow steering gently during boost pad surge while preserving forward momentum
    player.vx = dampValue(player.vx, wishX * Math.max(targetMaxSpeed, 14.5), 1.8, dt);
    player.vz = dampValue(player.vz, wishZ * Math.max(targetMaxSpeed, 14.5), 1.8, dt);
  } else {
    const targetVx = wishX * targetMaxSpeed;
    const targetVz = wishZ * targetMaxSpeed;
    const accel = player.grounded
      ? player.onIce
        ? wishMag > 0.05
          ? 16.5
          : 5.0
        : wishMag > 0.05
          ? input.sprint
            ? PHYSICS.GROUND_ACCEL * 1.35
            : PHYSICS.GROUND_ACCEL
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
        player.airFlipTimer = 0.52;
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

      // Trigger speed boost pad surge!
      if (supportedBox.kind === 'boost' && supportedBox.boost) {
        const b = supportedBox.boost;
        const mag = Math.hypot(b.dirX, b.dirZ) || 1;
        const dx = b.dirX / mag;
        const dz = b.dirZ / mag;
        player.vx = dx * b.speed;
        player.vz = dz * b.speed;
        if (b.liftY && b.liftY > 0) {
          player.vy = Math.max(player.vy, b.liftY);
          player.grounded = false;
        }
        player.yaw = Math.atan2(-dx, -dz);
        player.boostTimer = 0.45;
        player.dashAvailable = true;
        player.squashX = 0.84;
        player.squashY = 1.16;
        const plat = getPlatformById(platforms, supportedBox.platformId);
        if (plat && plat.boostPulse <= 0.1) {
          plat.boostPulse = 1.0;
          events.push({
            type: 'boost',
            intensity: 0.95,
            x: player.x,
            y: player.y + 0.3,
            z: player.z,
          });
        }
        if (b.liftY && b.liftY > 0) break;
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
    player.landRecovery = Math.min(0.32, 0.08 + impact * 0.22);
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

  // Trigger non-solid volumes: Wind Updrafts, Sky Dash Ring Gates & Spinning Sweeper Obstacles
  for (let i = 0; i < platforms.length; i++) {
    const plat = platforms[i];
    if (Math.abs(player.y - plat.cy) > 22) continue;

    if (plat.def.wind && plat.def.kind === 'wind') {
      const w = plat.def.wind;
      const distXZ = Math.hypot(player.x - plat.cx, player.z - plat.cz);
      if (distXZ <= w.radius && player.y >= plat.cy - 0.8 && player.y <= plat.cy + w.height) {
        player.inWind = true;
        player.grounded = false;
        player.dashAvailable = true;
        player.vy = Math.min(w.lift * 0.85, player.vy + (PHYSICS.GRAVITY + w.lift) * dt);
      }
    }

    if (plat.def.ringGate && plat.def.kind === 'ring_gate' && plat.ringCooldown <= 0) {
      const rg = plat.def.ringGate;
      const dist3 = Math.hypot(player.x - plat.cx, player.y + 0.9 - plat.cy, player.z - plat.cz);
      if (dist3 <= rg.radius + 0.45) {
        plat.ringCooldown = 1.1;
        player.dashAvailable = true;
        player.dashCooldown = 0;
        const dirX = -Math.sin(player.yaw);
        const dirZ = -Math.cos(player.yaw);
        player.vx = dirX * Math.max(Math.hypot(player.vx, player.vz), rg.boostSpeed);
        player.vz = dirZ * Math.max(Math.hypot(player.vx, player.vz), rg.boostSpeed);
        player.vy = Math.max(player.vy, rg.liftY);
        player.airFlipTimer = 0.46;
        events.push({
          type: 'ringGate',
          intensity: 0.9,
          x: plat.cx,
          y: plat.cy,
          z: plat.cz,
        });
      }
    }

    if (plat.def.sweeper && plat.crumbleState !== 'gone' && plat.blinkState !== 'gone') {
      const sw = plat.def.sweeper;
      const relY = player.y - plat.cy;
      if (relY >= -0.25 && relY <= sw.height + 0.55) {
        const dx = player.x - plat.cx;
        const dz = player.z - plat.cz;
        const cos = Math.cos(-plat.sweeperAngle);
        const sin = Math.sin(-plat.sweeperAngle);
        const lx = dx * cos + dz * sin;
        const lz = -dx * sin + dz * cos;
        if (Math.abs(lx) <= sw.length * 0.5 + 0.35 && Math.abs(lz) <= 0.55) {
          const pushSign = lz >= 0 ? 1 : -1;
          const wx = Math.sin(plat.sweeperAngle) * pushSign;
          const wz = Math.cos(plat.sweeperAngle) * pushSign;
          player.vx = wx * 11.5;
          player.vz = wz * 11.5;
          player.vy = Math.max(player.vy, 7.2);
          player.grounded = false;
          player.hitstopTimer = 0.04;
          events.push({
            type: 'sweeperHit',
            intensity: 0.95,
            x: player.x,
            y: player.y + 0.8,
            z: player.z,
          });
        }
      }
    }

    // EMBER SPIRE EXCLUSIVE: Erupting Lava/Steam Geyser blast!
    if (plat.def.geyser && plat.def.kind === 'geyser' && plat.geyserState === 'erupt') {
      const g = plat.def.geyser;
      const distXZ = Math.hypot(player.x - plat.cx, player.z - plat.cz);
      if (distXZ <= g.radius + 0.35 && player.y >= plat.cy - 0.8 && player.y <= plat.cy + g.height) {
        player.vy = Math.max(player.vy, g.lift);
        player.grounded = false;
        player.dashAvailable = true;
        player.airFlipTimer = 0.52;
        if (plat.geyserCooldown <= 0) {
          plat.geyserCooldown = 0.7;
          events.push({
            type: 'geyser',
            intensity: 1.0,
            x: plat.cx,
            y: plat.cy + 0.5,
            z: plat.cz,
          });
        }
      }
    }

    // EMBER SPIRE EXCLUSIVE: Swinging Iron Forge Pendulum Hammer!
    if (plat.def.pendulum && plat.crumbleState !== 'gone' && plat.blinkState !== 'gone') {
      const pd = plat.def.pendulum;
      const pivotY = plat.cy + pd.height;
      const swing = Math.sin(plat.pendulumAngle) * pd.length;
      const bobX = plat.cx + (pd.axis === 'x' ? swing : 0);
      const bobZ = plat.cz + (pd.axis === 'z' ? swing : 0);
      const bobY = pivotY - Math.cos(plat.pendulumAngle) * pd.length;
      const dist = Math.hypot(player.x - bobX, player.y + 0.9 - bobY, player.z - bobZ);
      if (dist <= pd.radius + 0.58) {
        const pushX = pd.axis === 'x' ? (player.x >= bobX ? 1 : -1) : (player.x - bobX);
        const pushZ = pd.axis === 'z' ? (player.z >= bobZ ? 1 : -1) : (player.z - bobZ);
        const mag = Math.hypot(pushX, pushZ) || 1;
        player.vx = (pushX / mag) * 12.8;
        player.vz = (pushZ / mag) * 12.8;
        player.vy = Math.max(player.vy, 7.6);
        player.grounded = false;
        player.hitstopTimer = 0.05;
        events.push({
          type: 'pendulumHit',
          intensity: 1.0,
          x: bobX,
          y: bobY,
          z: bobZ,
        });
      }
    }

    // FROST SANCTUM EXCLUSIVE: Horizontal Blizzard Crosswind Gust Tunnel!
    if (plat.def.gust && plat.def.kind === 'gust') {
      const gt = plat.def.gust;
      const distXZ = Math.hypot(player.x - plat.cx, player.z - plat.cz);
      if (distXZ <= gt.radius + 0.3 && player.y >= plat.cy - 0.6 && player.y <= plat.cy + gt.height) {
        const mag = Math.hypot(gt.dirX, gt.dirZ) || 1;
        player.vx += (gt.dirX / mag) * gt.force * dt;
        player.vz += (gt.dirZ / mag) * gt.force * dt;
        player.inGust = true;
      }
    }

    // INSIDE / Little Nightmares: Sweeping Watcher Eye Searchlight beam detection!
    if (plat.def.searchlight && plat.crumbleState !== 'gone' && plat.blinkState !== 'gone') {
      const sl = plat.def.searchlight;
      const relY = player.y - plat.cy;
      if (relY >= -0.6 && relY <= sl.towerHeight + 1.0) {
        const dx = player.x - plat.cx;
        const dz = player.z - plat.cz;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.6 && dist <= sl.range) {
          const beamDirX = Math.sin(plat.searchlightAngle);
          const beamDirZ = Math.cos(plat.searchlightAngle);
          const dot = (dx * beamDirX + dz * beamDirZ) / dist;
          if (dot >= Math.cos(sl.halfAngle)) {
            plat.searchlightAlert = true;
            if (plat.searchlightCooldown <= 0) {
              plat.searchlightCooldown = 0.85;
              const pushX = dx / dist;
              const pushZ = dz / dist;
              player.vx = pushX * 11.2;
              player.vz = pushZ * 11.2;
              player.vy = Math.max(player.vy, 6.2);
              player.grounded = false;
              player.hitstopTimer = 0.04;
              events.push({
                type: 'searchlightHit',
                intensity: 1.0,
                x: player.x,
                y: player.y + 0.9,
                z: player.z,
              });
            }
          }
        }
      }
    }

    // INSIDE: Heavy Hydraulic Piston Press crush check!
    if (plat.def.piston && plat.pistonHeight <= 1.45 && plat.pistonState === 'slam' && plat.pistonCooldown <= 0) {
      const ps = plat.def.piston;
      const relY = player.y - plat.cy;
      const dx = Math.abs(player.x - plat.cx);
      const dz = Math.abs(player.z - plat.cz);
      if (relY >= -0.4 && relY <= 1.8 && dx <= ps.width * 0.5 + 0.25 && dz <= ps.depth * 0.5 + 0.25) {
        plat.pistonCooldown = 0.75;
        const pushX = player.x >= plat.cx ? 1 : -1;
        const pushZ = player.z >= plat.cz ? 1 : -1;
        player.vx = pushX * 10.5;
        player.vz = pushZ * 10.5;
        player.vy = Math.max(player.vy, 7.2);
        player.grounded = false;
        player.hitstopTimer = 0.05;
        events.push({
          type: 'pistonHit',
          intensity: 1.0,
          x: plat.cx,
          y: plat.cy + 0.6,
          z: plat.cz,
        });
      }
    }

    // INSIDE: Low Sonic Shockwave Pulse Ring (jump cleanly over it!)
    if (plat.def.shockwave && plat.shockwaveActive && plat.shockwaveCooldown <= 0) {
      const relY = player.y - plat.cy;
      if (relY >= -0.3 && relY <= 0.85) {
        const dx = player.x - plat.cx;
        const dz = player.z - plat.cz;
        const dist = Math.hypot(dx, dz);
        if (Math.abs(dist - plat.shockwaveRadius) <= 0.62 && dist > 0.3) {
          plat.shockwaveCooldown = 0.75;
          player.vx = (dx / dist) * 11.8;
          player.vz = (dz / dist) * 11.8;
          player.vy = Math.max(player.vy, 6.4);
          player.grounded = false;
          player.hitstopTimer = 0.035;
          events.push({
            type: 'shockwaveHit',
            intensity: 0.95,
            x: player.x,
            y: player.y + 0.4,
            z: player.z,
          });
        }
      }
    }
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

  // Dynamic fall recovery relative to active checkpoint (fast reset even 400m up on megatower!)
  const dynamicResetY =
    player.activeCheckpointIndex > 0
      ? Math.max(PHYSICS.FALL_RESET_Y, player.activeCheckpointPos.y - 26)
      : PHYSICS.FALL_RESET_Y;
  if (player.y < dynamicResetY) {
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

