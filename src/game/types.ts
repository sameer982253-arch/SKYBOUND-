export type GameState = 'title' | 'playing' | 'paused' | 'victory';

export type GameMode = 'assisted' | 'classic';

export type LocationId = 'sunlit_citadel' | 'volcanic_forge' | 'aurora_glacier';

export type SkyShaderMode = 'clouds' | 'ember' | 'aurora';

export interface LocationDef {
  id: LocationId;
  name: string;
  tagline: string;
  summitAltitude: number;
  shaderMode: SkyShaderMode;
  defaultRoom: string;
  accentHex: string;
  seaTopColor: number;
  seaDeepColor: number;
  seaEmissiveColor: number;
  wispColor: number;
  zones: ZoneDef[];
  platforms: PlatformDef[];
}

export type PlatformKind =
  | 'island'
  | 'stone'
  | 'plank'
  | 'beam'
  | 'container'
  | 'moving'
  | 'rotating'
  | 'bounce'
  | 'crumble'
  | 'marble'
  | 'checkpoint'
  | 'summit';

export type MaterialId =
  | 'travertine'
  | 'terracotta'
  | 'timber'
  | 'copper'
  | 'steel'
  | 'marble'
  | 'obsidian'
  | 'bounce';

export type ZoneId = 'ruins' | 'foundry' | 'spire' | 'zenith';

export interface ZoneDef {
  id: ZoneId;
  name: string;
  minY: number;
  maxY: number;
  skyTop: number;
  skyMid: number;
  skyHorizon: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  accentHex: string;
}

export interface MovingSpec {
  axis: 'x' | 'y' | 'z';
  amplitude: number;
  speed: number;
  phase: number;
}

export interface RotatingSpec {
  speed: number; // rad/s around Y
  phase: number;
  length: number;
  width: number;
  height: number;
  arms: 2 | 4;
}

export interface PlatformDef {
  id: string;
  kind: PlatformKind;
  material: MaterialId;
  x: number;
  y: number; // center Y of top collision surface
  z: number;
  w: number; // full width X
  h: number; // thickness extending downward from y
  d: number; // full depth Z
  rotY?: number; // static Y rotation in radians
  colorTint?: number;
  moving?: MovingSpec;
  rotating?: RotatingSpec;
  bounceVelocity?: number;
  checkpointIndex?: number;
  checkpointLabel?: string;
  decor?: 'arch' | 'pillar' | 'flag' | 'tree' | 'crate' | 'lamp' | 'ring' | 'astrolabe';
  /** Optional index hint for sequential reachability validation */
  routeOrder?: number;
  /** True when the jump onto this platform uses a preceding bounce pad */
  viaBounce?: boolean;
  /** Optional explicit prev id for reachability test */
  prevId?: string;
}

export interface RuntimePlatformState {
  id: string;
  def: PlatformDef;
  cx: number;
  cy: number; // top surface Y
  cz: number;
  prevCx: number;
  prevCy: number;
  prevCz: number;
  angle: number;
  prevAngle: number;
  // crumble state
  crumbleState: 'solid' | 'shaking' | 'gone';
  crumbleTimer: number;
  // bounce animation
  bouncePulse: number;
}

export interface WorldBoxCollider {
  cx: number;
  topY: number;
  bottomY: number;
  cz: number;
  halfW: number;
  halfD: number;
  rotY: number;
  platformId: string;
  kind: PlatformKind;
  material: MaterialId;
  dx: number;
  dy: number;
  dz: number;
  dAngle: number;
  bounceVelocity: number;
}

export interface PlayerState {
  x: number;
  y: number; // feet Y
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number; // facing direction radians (0 = -Z)
  grounded: boolean;
  groundPlatformId: string | null;
  groundMaterial: MaterialId;
  coyoteTimer: number;
  jumpBufferTimer: number;
  dashCooldown: number;
  dashTimer: number;
  dashDirX: number;
  dashDirZ: number;
  dashAvailable: boolean;
  mantleTimer: number;
  walkDistance: number;
  peakY: number;
  falls: number;
  activeCheckpointIndex: number;
  activeCheckpointPos: { x: number; y: number; z: number };
  lastSurfaceY: number;
  squashX: number;
  squashY: number;
  lastLandSpeed: number;
  hitstopTimer: number;
  reachedSummit: boolean;
}

export interface PhysicsInput {
  moveX: number; // -1..1 right
  moveZ: number; // -1..1 forward (positive = push forward)
  sprint: boolean;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  dashJustPressed: boolean;
  cameraYaw: number; // camera orbit yaw (0 = looking toward -Z from +Z)
}

export interface PhysicsEvent {
  type:
    | 'jump'
    | 'land'
    | 'dash'
    | 'mantle'
    | 'bounce'
    | 'crumbleStart'
    | 'fallReset'
    | 'checkpoint'
    | 'zoneChange'
    | 'summit'
    | 'step';
  intensity: number;
  material?: MaterialId;
  x: number;
  y: number;
  z: number;
  label?: string;
}

export interface HudSnapshot {
  altitude: number;
  peakAltitude: number;
  summitAltitude: number;
  elapsedMs: number;
  falls: number;
  locationId: LocationId;
  locationName: string;
  zoneId: ZoneId;
  zoneName: string;
  zoneAccent: string;
  checkpointIndex: number;
  totalCheckpoints: number;
  dashCooldownRatio: number; // 0 = ready, 1 = just used
  dashAvailable: boolean;
  grounded: boolean;
  mode: GameMode;
  speed: number;
  toast: { id: number; title: string; subtitle: string } | null;
}

export interface RunSnapshot {
  locationId: LocationId;
  mode: GameMode;
  altitude: number;
  summitReached: boolean;
  elapsedMs: number;
  falls: number;
  isNewBest: boolean;
  rank: number | null;
  entryId: string | null;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  locationId: LocationId;
  mode: GameMode;
  altitude: number;
  summitReached: boolean;
  elapsedMs: number;
  falls: number;
  createdAt: string;
}

export interface RemotePlayerSnapshot {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  grounded: boolean;
  dashing: boolean;
  altitude: number;
  falls: number;
  summitReached: boolean;
}

export interface RoomSummary {
  roomCode: string;
  locationId: LocationId;
  playerCount: number;
}

export interface MultiplayerStatus {
  connected: boolean;
  connecting: boolean;
  roomCode: string;
  playerId: string | null;
  playerColor: string;
  onlineCount: number;
  players: RemotePlayerSnapshot[];
  error: string | null;
}

export interface NameplateProjection {
  id: string;
  name: string;
  color: string;
  altitude: number;
  x: number;
  y: number;
  visible: boolean;
  opacity: number;
}
