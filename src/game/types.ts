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
  | 'boost'
  | 'wind'
  | 'blink'
  | 'ring_gate'
  | 'conveyor'
  | 'geyser'
  | 'ice'
  | 'seesaw'
  | 'gust'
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
  boost?: { dirX: number; dirZ: number; speed: number; liftY?: number };
  wind?: { height: number; lift: number; radius: number };
  blink?: { period: number; onRatio: number; phase: number };
  sweeper?: { speed: number; length: number; height: number; phase: number };
  ringGate?: { radius: number; boostSpeed: number; liftY: number };
  conveyor?: { dirX: number; dirZ: number; speed: number };
  geyser?: { period: number; activeDuration: number; phase: number; height: number; lift: number; radius: number };
  pendulum?: { speed: number; maxAngle: number; length: number; radius: number; axis: 'x' | 'z'; phase: number; height: number };
  seesaw?: { axis: 'x' | 'z'; maxTilt: number };
  gust?: { dirX: number; dirZ: number; force: number; height: number; radius: number };
  searchlight?: { speed: number; range: number; halfAngle: number; phase: number; towerHeight: number };
  piston?: { period: number; phase: number; width: number; depth: number; liftHeight: number };
  shockwave?: { period: number; maxRadius: number; phase: number };
  lanternCage?: { height: number; phase: number };
  checkpointIndex?: number;
  checkpointLabel?: string;
  decor?: 'arch' | 'pillar' | 'flag' | 'tree' | 'crate' | 'lamp' | 'ring' | 'astrolabe';
  /** Optional index hint for sequential reachability validation */
  routeOrder?: number;
  /** True when the jump onto this platform uses a preceding bounce pad */
  viaBounce?: boolean;
  /** True when the jump uses a preceding wind column or boost/ring gate */
  viaAssist?: boolean;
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
  // blink phase platform state
  blinkState: 'solid' | 'warn' | 'gone';
  // spinning sweeper obstacle angle
  sweeperAngle: number;
  // ring gate cooldown & boost pad flash
  ringCooldown: number;
  boostPulse: number;
  // exclusive biome mechanic states
  geyserState: 'idle' | 'warn' | 'erupt';
  geyserCooldown: number;
  pendulumAngle: number;
  seesawTilt: number;
  // INSIDE & Little Nightmares suspense mechanic states
  searchlightAngle: number;
  searchlightAlert: boolean;
  searchlightCooldown: number;
  pistonState: 'up' | 'warn' | 'slam' | 'lift';
  pistonHeight: number;
  pistonCooldown: number;
  shockwaveRadius: number;
  shockwaveActive: boolean;
  shockwaveCooldown: number;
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
  boost?: { dirX: number; dirZ: number; speed: number; liftY?: number };
  conveyor?: { dirX: number; dirZ: number; speed: number };
  seesawAxis?: 'x' | 'z';
  seesawTilt?: number;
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
  dashBufferTimer: number;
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
  boostTimer: number;
  inWind: boolean;
  onIce: boolean;
  inGust: boolean;
  airFlipTimer: number;
  landRecovery: number;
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
    | 'boost'
    | 'ringGate'
    | 'sweeperHit'
    | 'geyser'
    | 'pendulumHit'
    | 'searchlightHit'
    | 'pistonHit'
    | 'shockwaveHit'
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
  sprintActive: boolean;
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
  outfitId?: OutfitId;
}

export type OutfitId =
  | 'sky_nomad'
  | 'crimson_ronin'
  | 'jade_ranger'
  | 'solar_paladin'
  | 'frost_valkyrie'
  | 'obsidian_phantom';

export type SquadSize = 1 | 2 | 4;

export type PlayType = 'solo' | 'multiplayer';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface GameSettings {
  sfxVolume: number; // 0..1
  windVolume: number; // 0..1
  lookSensitivity: number; // 0.5..2.0
  graphicsQuality: GraphicsQuality;
  showTouchOnDesktop: boolean;
}

export interface PlayerDirectoryEntry {
  id: string;
  name: string;
  outfitId: OutfitId;
  color: string;
  online: boolean;
  bestAltitude: number;
  roomCode: string | null;
  relation: 'none' | 'friend' | 'outgoing' | 'incoming';
}

export interface FriendInfo {
  id: string;
  name: string;
  outfitId: OutfitId;
  color: string;
  online: boolean;
  bestAltitude: number;
  roomCode: string | null;
}

export interface FriendRequestInfo {
  id: string;
  fromId: string;
  fromName: string;
  fromOutfitId: OutfitId;
  fromColor: string;
  createdAt: string;
}

export interface PartyMemberInfo {
  id: string;
  name: string;
  outfitId: OutfitId;
  color: string;
  ready: boolean;
  isLeader: boolean;
  online: boolean;
}

export interface PartyState {
  partyId: string;
  leaderId: string;
  maxSize: SquadSize;
  locationId: LocationId;
  mode: GameMode;
  roomCode: string;
  members: PartyMemberInfo[];
}

export interface PartyInviteInfo {
  inviteId: string;
  partyId: string;
  fromId: string;
  fromName: string;
  fromOutfitId: OutfitId;
  maxSize: SquadSize;
  locationId: LocationId;
  mode: GameMode;
  createdAt: string;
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
