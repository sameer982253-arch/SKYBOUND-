import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SkyboundAudio } from './audio';
import { getLocation, getZoneForY } from './levelData';
import type { OutgoingPlayerState } from './multiplayer';
import { createMaterialLibrary, type MaterialLibrary } from './pbrMaterials';
import { createPostFxPipeline, type PostFxPipeline } from './postFx';
import {
  advancePlatforms,
  collectColliders,
  computeSpringArmDistance,
  createInitialPlayerState,
  createRuntimePlatforms,
  dampAngle,
  dampValue,
  PHYSICS,
  resetPlayerToCheckpoint,
  stepPlayerPhysics,
} from './physics';
import type {
  GameMode,
  GameSettings,
  GameState,
  HudSnapshot,
  LocationDef,
  LocationId,
  NameplateProjection,
  OutfitId,
  PhysicsEvent,
  PhysicsInput,
  PlayerState,
  RemotePlayerSnapshot,
  RuntimePlatformState,
  WorldBoxCollider,
} from './types';
import {
  buildWorld,
  createPlayerRig,
  syncWorldVisuals,
  type PlayerRig,
  type WorldVisuals,
} from './worldBuilder';

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onRailUpdate: (altitudeRatio: number, peakRatio: number) => void;
  onVictory: (data: {
    locationId: LocationId;
    elapsedMs: number;
    falls: number;
    altitude: number;
    mode: GameMode;
  }) => void;
  onPauseRequest: () => void;
  onMuteChange: (muted: boolean) => void;
  onNameplatesUpdate?: (items: NameplateProjection[]) => void;
  onLocalStateEmit?: (state: OutgoingPlayerState) => void;
}

interface RemotePlayerEntry {
  rig: PlayerRig;
  target: RemotePlayerSnapshot;
  x: number;
  y: number;
  z: number;
  yaw: number;
  walkDistance: number;
  color: string;
  outfitId: OutfitId;
}

export interface TouchInputState {
  moveX: number;
  moveZ: number;
  sprint: boolean;
  jumpHeld: boolean;
  jumpQueued: boolean;
  dashQueued: boolean;
  lookDeltaX: number;
  lookDeltaY: number;
}

// Pre-allocated scratch colors & vectors for zero GC inside render loop
const _skyTop = new THREE.Color();
const _skyMid = new THREE.Color();
const _skyHor = new THREE.Color();
const _fogCol = new THREE.Color();
const _sunCol = new THREE.Color();
const _hemiSky = new THREE.Color();
const _hemiGnd = new THREE.Color();
const _targetColor = new THREE.Color();
const _camGoal = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _camCurr = new THREE.Vector3();
const _lookCurr = new THREE.Vector3();
const _camOffset = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _outgoingState: OutgoingPlayerState = {
  x: 0,
  y: 0,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  yaw: 0,
  grounded: true,
  dashing: false,
  altitude: 0,
  falls: 0,
  summitReached: false,
};

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function detectMobileDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  return (
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
    Boolean(window.matchMedia?.('(pointer: coarse)').matches)
  );
}

export class SkyboundEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private isMobile: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pmrem: THREE.PMREMGenerator;
  private envTex: THREE.Texture;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private fog: THREE.FogExp2;
  private mats: MaterialLibrary;
  private world: WorldVisuals;
  private playerRig: PlayerRig;
  private remotePlayers = new Map<string, RemotePlayerEntry>();
  private audio: SkyboundAudio;
  private postFx: PostFxPipeline | null = null;

  private activeLocation: LocationDef = getLocation('sunlit_citadel');
  private checkpointCount = 0;
  private gameState: GameState = 'title';
  private mode: GameMode = 'assisted';
  private platforms: RuntimePlatformState[];
  private colliders: WorldBoxCollider[] = [];
  private events: PhysicsEvent[] = [];
  private player: PlayerState;

  private simTime = 0;
  private runElapsedMs = 0;
  private titleTime = 0;
  private lastFrameMs = 0;
  private lastHudEmitMs = 0;
  private frameId = 0;
  private disposed = false;

  // Camera orbit + cinematic third-person spring arm (manual right-screen look ONLY)
  private cameraYaw = 0; // 0 looks toward -Z from behind player
  private cameraPitch = 0.14; // clean heroic chase angle
  private cameraTrauma = 0;
  private springArmCurrent = 4.2;
  private landingDip = 0;
  private prevPlayerYaw = 0;
  private turnBank = 0;
  private fovCurrent = 60;
  private sprintDustTimer = 0;
  private draggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Toast
  private toastCounter = 0;
  private activeToast: { id: number; title: string; subtitle: string; expiresAt: number } | null =
    null;

  // Unified input state
  private keysHeld = new Set<string>();
  private jumpJustPressed = false;
  private dashJustPressed = false;
  public touchInput: TouchInputState = {
    moveX: 0,
    moveZ: 0,
    sprint: false,
    jumpHeld: false,
    jumpQueued: false,
    dashQueued: false,
    lookDeltaX: 0,
    lookDeltaY: 0,
  };

  private resizeObserver: ResizeObserver;
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundBlur: () => void;
  private boundVisChange: () => void;
  private boundPointerDown: (e: PointerEvent) => void;
  private boundPointerMove: (e: PointerEvent) => void;
  private boundPointerUp: (e: PointerEvent) => void;
  private boundWheel: (e: WheelEvent) => void;
  private boundContextMenu: (e: MouseEvent) => void;
  private cameraDist = 4.2;
  private localOutfitId: OutfitId = 'sky_nomad';
  private lookSensitivity = 1.0;
  private lobbyYaw = Math.PI + 0.3;
  private draggingLobby = false;
  private lobbyTouchReleaseAt = 0;
  private victoryTime = 0;
  private victoryFireworkTimer = 0;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.isMobile = detectMobileDevice();
    this.audio = new SkyboundAudio();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.98;
    const dpr = window.devicePixelRatio || 1;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : this.isMobile ? Math.min(dpr, 1.25) : Math.min(dpr, 1.5),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = this.isMobile ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.renderer.setSize(w, h, false);

    const initialZone = this.activeLocation.zones[0];
    this.checkpointCount = this.activeLocation.platforms.filter((p) => p.kind === 'checkpoint').length;

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(initialZone.fogColor, initialZone.fogDensity);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(60, w / h, 0.2, 2400);

    // Zero-dependency procedural studio reflection map on every device (IBL for PBR metals/marble)
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = 0.85;

    // Warm/cool 3-point sky rig (single shadow caster)
    this.hemiLight = new THREE.HemisphereLight(initialZone.hemiSky, initialZone.hemiGround, 0.96);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(initialZone.sunColor, initialZone.sunIntensity);
    this.sunLight.position.set(28, 42, -26);
    this.sunLight.castShadow = !this.isSoftwareGl;
    if (!this.isSoftwareGl) {
      const sm = this.isMobile ? 512 : 1024;
      this.sunLight.shadow.mapSize.set(sm, sm);
      this.sunLight.shadow.camera.near = 4;
      this.sunLight.shadow.camera.far = 115;
      const d = 26;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0xb2dbff, 0.68);
    this.rimLight.position.set(-22, 16, 26);
    this.scene.add(this.rimLight);

    // Initialize PBR noise material library, composite world & articulated hero runner
    this.mats = createMaterialLibrary(this.renderer);
    this.world = buildWorld(
      this.scene,
      this.mats,
      this.isSoftwareGl,
      this.activeLocation,
      this.isMobile,
    );
    this.playerRig = createPlayerRig(
      this.mats,
      this.scene,
      undefined,
      this.localOutfitId,
      {
        isLocalHero: true,
        isMobile: this.isMobile,
        isSoftwareGl: this.isSoftwareGl,
      },
    );
    document.body.dataset.platforms = String(this.activeLocation.platforms.length);
    document.body.dataset.instances = String(this.world.detailField.totalInstances);
    document.body.dataset.heroInstances = String(this.playerRig.heroDetailCount);

    this.platforms = createRuntimePlatforms(this.activeLocation.platforms);
    this.player = createInitialPlayerState();
    collectColliders(this.platforms, this.colliders);

    // Seed initial camera directly at the Free Fire-style hero lobby pedestal framing
    this.camera.position.set(this.player.x + 0.15, this.player.y + 1.55, this.player.z + 3.85);
    _camCurr.copy(this.camera.position);
    _lookCurr.set(this.player.x, this.player.y + 1.25, this.player.z - 2.2);
    this.camera.lookAt(_lookCurr);

    if (!this.isSoftwareGl && !this.isMobile) {
      this.postFx = createPostFxPipeline(this.renderer, this.scene, this.camera, w, h);
      this.renderer.compile(this.scene, this.camera);
    } else if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.boundKeyDown = (e) => this.handleKeyDown(e);
    this.boundKeyUp = (e) => this.handleKeyUp(e);
    this.boundBlur = () => this.clearHeldInputs();
    this.boundVisChange = () => {
      if (document.hidden) this.clearHeldInputs();
    };
    this.boundPointerDown = (e) => this.handlePointerDown(e);
    this.boundPointerMove = (e) => this.handlePointerMove(e);
    this.boundPointerUp = () => this.handlePointerUp();
    this.boundWheel = (e) => this.handleWheel(e);
    this.boundContextMenu = (e) => e.preventDefault();

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('blur', this.boundBlur);
    document.addEventListener('visibilitychange', this.boundVisChange);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.boundPointerDown);
    window.addEventListener('pointermove', this.boundPointerMove);
    window.addEventListener('pointerup', this.boundPointerUp);
    window.addEventListener('pointercancel', this.boundPointerUp);
    dom.addEventListener('wheel', this.boundWheel, { passive: true });
    dom.addEventListener('contextmenu', this.boundContextMenu);

    // Start loop
    this.lastFrameMs = performance.now();
    this.emitHud(true);
    this.scheduleNextFrame();
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.postFx?.resize(w, h);
  }

  private clearHeldInputs(): void {
    this.keysHeld.clear();
    this.draggingLook = false;
    this.touchInput.moveX = 0;
    this.touchInput.moveZ = 0;
    this.touchInput.jumpHeld = false;
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    const code = e.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    if (code === 'KeyM' && !e.repeat) {
      this.audio.unlock();
      this.callbacks.onMuteChange(this.audio.toggleMute());
      return;
    }

    if (this.gameState !== 'playing') return;

    if ((code === 'Escape' || code === 'KeyP') && !e.repeat) {
      this.callbacks.onPauseRequest();
      return;
    }

    if (code === 'KeyR' && !e.repeat) {
      this.restartRun(this.mode);
      return;
    }

    if (code === 'KeyC' && !e.repeat && this.mode === 'assisted') {
      this.returnToCheckpoint();
      return;
    }

    if (!this.keysHeld.has(code)) {
      if (code === 'Space') this.jumpJustPressed = true;
      if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyF') {
        this.dashJustPressed = true;
      }
    }
    this.keysHeld.add(code);
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keysHeld.delete(e.code);
  }

  private handlePointerDown(e: PointerEvent): void {
    this.audio.unlock();
    if (this.gameState === 'title') {
      if (e.button === 0 || e.pointerType === 'touch') {
        this.draggingLobby = true;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        this.lobbyTouchReleaseAt = performance.now() + 4500;
      }
      return;
    }
    if (this.gameState !== 'playing') return;
    if (e.pointerType === 'mouse' && (e.button === 0 || e.button === 2)) {
      this.draggingLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  }

  private handlePointerMove(e: PointerEvent): void {
    if (this.draggingLobby && this.gameState === 'title') {
      const dx = e.clientX - this.lastPointerX;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.lobbyYaw += dx * 0.011;
      this.lobbyTouchReleaseAt = performance.now() + 4500;
      return;
    }
    if (!this.draggingLook || this.gameState !== 'playing') return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.cameraYaw -= dx * 0.0065 * this.lookSensitivity;
    // Full upward (-1.15 rad / ~66 deg UP) to downward (+1.35 rad / ~77 deg DOWN) vertical look!
    this.cameraPitch = Math.max(
      -1.15,
      Math.min(1.35, this.cameraPitch + dy * 0.0052 * this.lookSensitivity),
    );
  }

  private handlePointerUp(): void {
    this.draggingLook = false;
    this.draggingLobby = false;
  }

  private handleWheel(e: WheelEvent): void {
    if (this.gameState !== 'playing') return;
    this.cameraDist = Math.max(2.4, Math.min(7.5, this.cameraDist + e.deltaY * 0.004));
  }

  public setLocalOutfit(outfitId: OutfitId): void {
    this.localOutfitId = outfitId;
    this.playerRig.applyOutfit(outfitId);
  }

  public applySettings(settings: GameSettings): void {
    this.audio.setVolumes(settings.sfxVolume, settings.windVolume);
    this.lookSensitivity = settings.lookSensitivity;

    if (!this.isSoftwareGl) {
      const dpr = window.devicePixelRatio || 1;
      if (settings.graphicsQuality === 'low') {
        this.renderer.setPixelRatio(Math.min(dpr, 1.0));
        this.renderer.shadowMap.enabled = false;
      } else if (settings.graphicsQuality === 'medium') {
        this.renderer.setPixelRatio(Math.min(dpr, this.isMobile ? 1.15 : 1.25));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.BasicShadowMap;
      } else {
        this.renderer.setPixelRatio(Math.min(dpr, this.isMobile ? 1.25 : 1.5));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = this.isMobile ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
      }
      const w = Math.max(1, this.container.clientWidth);
      const h = Math.max(1, this.container.clientHeight);
      this.renderer.setSize(w, h, false);
    }
  }

  public setMode(mode: GameMode): void {
    this.mode = mode;
    this.emitHud(true);
  }

  public getLocationId(): LocationId {
    return this.activeLocation.id;
  }

  public setLocation(locationId: LocationId): void {
    if (this.activeLocation.id === locationId) return;
    this.activeLocation = getLocation(locationId);
    this.checkpointCount = this.activeLocation.platforms.filter((p) => p.kind === 'checkpoint').length;

    // Dispose old biome geometry/shaders cleanly before constructing the new world
    this.world.dispose();
    this.world = buildWorld(
      this.scene,
      this.mats,
      this.isSoftwareGl,
      this.activeLocation,
      this.isMobile,
    );
    this.clearRemotePlayers();

    // Immediately snap atmosphere palette to the new location so transitions feel crisp
    const z0 = this.activeLocation.zones[0];
    this.world.sky.uniforms.uTopColor.value.setHex(z0.skyTop);
    this.world.sky.uniforms.uMidColor.value.setHex(z0.skyMid);
    this.world.sky.uniforms.uHorizonColor.value.setHex(z0.skyHorizon);
    this.world.sky.uniforms.uSunColor.value.setHex(z0.sunColor);
    this.fog.color.setHex(z0.fogColor);
    this.fog.density = z0.fogDensity;
    this.sunLight.color.setHex(z0.sunColor);
    this.sunLight.intensity = z0.sunIntensity;
    this.hemiLight.color.setHex(z0.hemiSky);
    this.hemiLight.groundColor.setHex(z0.hemiGround);

    this.platforms = createRuntimePlatforms(this.activeLocation.platforms);
    this.player = createInitialPlayerState();
    collectColliders(this.platforms, this.colliders);
    this.runElapsedMs = 0;
    this.activeToast = null;
    document.body.dataset.platforms = String(this.activeLocation.platforms.length);
    document.body.dataset.instances = String(this.world.detailField.totalInstances);

    if (this.gameState === 'playing') {
      const horiz = Math.cos(this.cameraPitch) * this.cameraDist;
      const vert = Math.sin(this.cameraPitch) * this.cameraDist + 0.34;
      _camCurr.set(this.player.x + 0.46, this.player.y + 1.38 + vert, this.player.z + horiz);
      _lookCurr.set(this.player.x + 0.32, this.player.y + 1.48, this.player.z - 2.4);
      this.springArmCurrent = Math.hypot(horiz, vert);
    }

    this.emitHud(true);
  }

  public setRemotePlayers(list: RemotePlayerSnapshot[]): void {
    const aliveIds = new Set<string>();
    for (let i = 0; i < list.length; i++) {
      const snap = list[i];
      aliveIds.add(snap.id);
      const existing = this.remotePlayers.get(snap.id);
      const nextOutfit: OutfitId = snap.outfitId ?? 'sky_nomad';
      if (existing) {
        if (existing.color !== snap.color || existing.outfitId !== nextOutfit) {
          existing.rig.applyOutfit(nextOutfit, snap.color);
          existing.color = snap.color;
          existing.outfitId = nextOutfit;
        }
        existing.target = snap;
      } else {
        const rig = createPlayerRig(this.mats, this.scene, snap.color, nextOutfit, {
          isLocalHero: false,
          isMobile: this.isMobile,
          isSoftwareGl: this.isSoftwareGl,
        });
        rig.root.position.set(snap.x, snap.y, snap.z);
        rig.root.rotation.y = snap.yaw;
        this.remotePlayers.set(snap.id, {
          rig,
          target: snap,
          x: snap.x,
          y: snap.y,
          z: snap.z,
          yaw: snap.yaw,
          walkDistance: 0,
          color: snap.color,
          outfitId: nextOutfit,
        });
      }
    }

    for (const [id, entry] of this.remotePlayers.entries()) {
      if (!aliveIds.has(id)) {
        entry.rig.dispose();
        this.remotePlayers.delete(id);
      }
    }
  }

  private clearRemotePlayers(): void {
    for (const entry of this.remotePlayers.values()) {
      entry.rig.dispose();
    }
    this.remotePlayers.clear();
    this.callbacks.onNameplatesUpdate?.([]);
  }

  public getGameState(): GameState {
    return this.gameState;
  }

  public setGameState(state: GameState): void {
    this.gameState = state;
    document.body.dataset.state = state === 'victory' ? 'gameover' : state;
    if (state !== 'playing') {
      this.clearHeldInputs();
      this.audio.updateWind(0, 0, false);
    }
    if (state === 'playing') {
      this.audio.unlock();
      // Gently snap camera into tight third-person view behind player
      const rightX = Math.cos(this.cameraYaw);
      const rightZ = -Math.sin(this.cameraYaw);
      const horiz = Math.cos(this.cameraPitch) * this.cameraDist;
      const vert = Math.sin(this.cameraPitch) * this.cameraDist + 0.34;
      _camCurr.set(
        this.player.x + rightX * 0.46 + Math.sin(this.cameraYaw) * horiz,
        this.player.y + 1.38 + vert,
        this.player.z + rightZ * 0.46 + Math.cos(this.cameraYaw) * horiz,
      );
      this.springArmCurrent = Math.hypot(horiz, vert);
    }
    this.emitHud(true);
  }

  public startNewRun(mode: GameMode, locationId?: LocationId): void {
    if (locationId && locationId !== this.activeLocation.id) {
      this.setLocation(locationId);
    }
    this.mode = mode;
    this.audio.unlock();
    this.player = createInitialPlayerState();
    this.platforms = createRuntimePlatforms(this.activeLocation.platforms);
    collectColliders(this.platforms, this.colliders);
    this.runElapsedMs = 0;
    this.cameraYaw = 0;
    this.cameraPitch = 0.14;
    this.cameraTrauma = 0;
    this.activeToast = null;
    this.clearHeldInputs();
    this.jumpJustPressed = false;
    this.dashJustPressed = false;

    this.gameState = 'playing';
    document.body.dataset.state = 'playing';

    const horiz = Math.cos(this.cameraPitch) * this.cameraDist;
    const vert = Math.sin(this.cameraPitch) * this.cameraDist + 0.34;
    _camCurr.set(this.player.x + 0.46, this.player.y + 1.38 + vert, this.player.z + horiz);
    _lookCurr.set(this.player.x + 0.32, this.player.y + 1.48, this.player.z - 2.4);
    this.springArmCurrent = Math.hypot(horiz, vert);
    this.emitHud(true);
  }

  public restartRun(mode?: GameMode): void {
    this.startNewRun(mode ?? this.mode);
  }

  public returnToCheckpoint(): void {
    if (this.gameState !== 'playing') return;
    resetPlayerToCheckpoint(this.player, this.mode, this.events, false);
    this.pushToast('Beacon Return', this.player.activeCheckpointIndex > 0 ? `Checkpoint ${this.player.activeCheckpointIndex}` : 'Start Terrace');
    this.emitHud(true);
  }

  public toggleMute(): boolean {
    this.audio.unlock();
    const muted = this.audio.toggleMute();
    this.callbacks.onMuteChange(muted);
    return muted;
  }

  public isMuted(): boolean {
    return this.audio.isMuted();
  }

  public unlockAudio(): void {
    this.audio.unlock();
  }

  public setSprint(active: boolean): void {
    this.audio.unlock();
    const changed = this.touchInput.sprint !== active;
    this.touchInput.sprint = active;
    if (changed) {
      this.audio.playSprintToggle(active);
      if (active && this.gameState === 'playing') {
        this.world.particles.spawnBurst(
          this.player.x,
          this.player.y + 0.35,
          this.player.z,
          10,
          2.6,
          0xffd86e,
          0.9,
          0.52,
          0.36,
        );
      }
      this.emitHud(true);
    }
  }

  public triggerDash(): void {
    this.audio.unlock();
    this.touchInput.dashQueued = true;
  }

  private pushToast(title: string, subtitle: string): void {
    this.toastCounter += 1;
    this.activeToast = {
      id: this.toastCounter,
      title,
      subtitle,
      expiresAt: performance.now() + 2600,
    };
  }

  private gatherInput(dt: number): PhysicsInput {
    let moveX = this.touchInput.moveX;
    let moveZ = this.touchInput.moveZ;

    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) moveX -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) moveX += 1;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) moveZ += 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) moveZ -= 1;

    moveX = Math.max(-1, Math.min(1, moveX));
    moveZ = Math.max(-1, Math.min(1, moveZ));

    // Keyboard camera orbit support
    if (this.keysHeld.has('KeyQ') || this.keysHeld.has('KeyJ')) {
      this.cameraYaw += 1.9 * dt;
    }
    if (this.keysHeld.has('KeyE') || this.keysHeld.has('KeyL')) {
      this.cameraYaw -= 1.9 * dt;
    }

    // Touch camera drag deltas — full vertical range so player can look high up at sky platforms!
    if (this.touchInput.lookDeltaX !== 0 || this.touchInput.lookDeltaY !== 0) {
      this.cameraYaw -= this.touchInput.lookDeltaX * 0.0068 * this.lookSensitivity;
      this.cameraPitch = Math.max(
        -1.15,
        Math.min(1.35, this.cameraPitch + this.touchInput.lookDeltaY * 0.0052 * this.lookSensitivity),
      );
      this.touchInput.lookDeltaX = 0;
      this.touchInput.lookDeltaY = 0;
    }

    const jumpJust = this.jumpJustPressed || this.touchInput.jumpQueued;
    const dashJust = this.dashJustPressed || this.touchInput.dashQueued;
    this.jumpJustPressed = false;
    this.dashJustPressed = false;
    this.touchInput.jumpQueued = false;
    this.touchInput.dashQueued = false;

    const sprint =
      this.touchInput.sprint ||
      this.keysHeld.has('ShiftLeft') ||
      this.keysHeld.has('ShiftRight');

    return {
      moveX,
      moveZ,
      sprint,
      jumpHeld: this.keysHeld.has('Space') || this.touchInput.jumpHeld,
      jumpJustPressed: jumpJust,
      dashJustPressed: dashJust,
      cameraYaw: this.cameraYaw,
    };
  }

  private processEvents(): void {
    const p = this.player;
    for (let i = 0; i < this.events.length; i++) {
      const ev = this.events[i];
      if (ev.type === 'jump') {
        this.audio.playJump();
        this.world.particles.spawnBurst(ev.x, ev.y, ev.z, 7, 2.2, 0xe8e2d5, 1.4, 0.52, 0.38);
      } else if (ev.type === 'step') {
        this.audio.playStep(ev.material);
      } else if (ev.type === 'land') {
        this.audio.playLand(ev.intensity, ev.material);
        this.cameraTrauma = Math.min(1, this.cameraTrauma + ev.intensity * 0.42);
        this.landingDip = Math.min(0.65, this.landingDip + ev.intensity * 0.48);
        this.world.particles.spawnBurst(
          ev.x,
          ev.y,
          ev.z,
          Math.round(5 + ev.intensity * 10),
          1.8 + ev.intensity * 2.4,
          0xe2dcd0,
          1.1,
          0.56,
          0.46,
        );
      } else if (ev.type === 'dash') {
        this.audio.playDash();
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.16);
        this.world.particles.spawnBurst(ev.x, ev.y, ev.z, 14, 3.6, 0x8ae8ff, 0.8, 0.65, 0.42);
      } else if (ev.type === 'mantle') {
        this.audio.playMantle();
        this.world.particles.spawnBurst(ev.x, ev.y, ev.z, 6, 1.8, 0xe5ddce, 1.5, 0.45, 0.35);
      } else if (ev.type === 'bounce') {
        this.audio.playBounce();
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.25);
        this.world.particles.spawnBurst(ev.x, ev.y, ev.z, 18, 4.0, 0x7ceaff, 3.8, 0.68, 0.6);
      } else if (ev.type === 'boost') {
        this.audio.playBoost();
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.18);
        this.world.particles.spawnBurst(ev.x, ev.y, ev.z, 16, 4.2, 0xffd86e, 1.5, 0.62, 0.48);
      } else if (ev.type === 'ringGate') {
        this.audio.playRingGate();
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.12);
        this.world.particles.spawnBurst(ev.x, ev.y, ev.z, 20, 4.5, 0x73e2f5, 2.2, 0.65, 0.55);
      } else if (ev.type === 'sweeperHit') {
        this.audio.playSweeperHit();
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.42);
        this.world.particles.spawnBurst(ev.x, ev.y, ev.z, 18, 4.4, 0xff6b5a, 2.4, 0.65, 0.48);
      } else if (ev.type === 'geyser') {
        this.audio.playGeyser();
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.34);
        this.world.particles.spawnBurst(ev.x, ev.y, ev.z, 26, 5.2, 0xff9a44, 5.8, 0.85, 0.72);
      } else if (ev.type === 'pendulumHit') {
        this.audio.playPendulumHit();
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.52);
        this.world.particles.spawnBurst(ev.x, ev.y, ev.z, 24, 5.4, 0xff6b2b, 2.6, 0.72, 0.52);
      } else if (ev.type === 'searchlightHit') {
        this.audio.playSearchlightAlert();
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.48);
        this.world.particles.spawnBurst(ev.x, ev.y, ev.z, 22, 5.0, 0xff3b30, 3.0, 0.75, 0.55);
      } else if (ev.type === 'pistonHit') {
        this.audio.playPistonSlam();
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.58);
        this.world.particles.spawnBurst(ev.x, ev.y, ev.z, 28, 5.8, 0xd4a373, 1.8, 0.85, 0.65);
      } else if (ev.type === 'shockwaveHit') {
        this.audio.playShockwaveHit();
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.44);
        this.world.particles.spawnBurst(ev.x, ev.y, ev.z, 20, 4.8, 0xff5a36, 2.2, 0.68, 0.48);
      } else if (ev.type === 'crumbleStart') {
        this.audio.playCrumble();
        this.world.particles.spawnBurst(ev.x, ev.y, ev.z, 10, 2.2, 0xc7744c, 0.6, 0.72, 0.55);
      } else if (ev.type === 'checkpoint') {
        this.audio.playCheckpoint();
        this.pushToast('Beacon Lit', ev.label ?? 'Checkpoint Saved');
        this.world.particles.spawnBurst(ev.x, ev.y, ev.z, 26, 4.2, 0xffd26a, 3.2, 0.78, 0.85);
        this.emitHud(true);
      } else if (ev.type === 'zoneChange') {
        this.pushToast(ev.label ?? 'New Altitude', `${Math.max(0, Math.round(p.y))}m Reached`);
        this.emitHud(true);
      } else if (ev.type === 'fallReset') {
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.32);
        this.world.particles.spawnBurst(ev.x, ev.y + 0.4, ev.z, 18, 3.2, 0xffffff, 2.0, 0.85, 0.6);
        this.emitHud(true);
      } else if (ev.type === 'summit') {
        this.audio.playSummit();
        this.victoryTime = 0;
        this.victoryFireworkTimer = 0.25;
        this.world.particles.spawnBurst(ev.x, ev.y + 0.5, ev.z, 46, 5.6, 0xffd86e, 4.8, 0.95, 1.35);
        this.world.particles.spawnBurst(ev.x + 1.4, ev.y + 2.0, ev.z - 0.8, 28, 4.6, 0x73e2f5, 3.8, 0.8, 1.1);
        this.gameState = 'victory';
        document.body.dataset.state = 'gameover';
        this.clearHeldInputs();
        this.callbacks.onVictory({
          locationId: this.activeLocation.id,
          elapsedMs: this.runElapsedMs,
          falls: p.falls,
          altitude: this.activeLocation.summitAltitude,
          mode: this.mode,
        });
        this.emitHud(true);
      }
    }
    this.events.length = 0;
  }

  private updateAtmosphere(dt: number, altitudeY: number): void {
    const zones = this.activeLocation.zones;
    const summit = this.activeLocation.summitAltitude;
    const clampedY = Math.max(0, Math.min(summit + 10, altitudeY));
    let zA = zones[0];
    let zB = zones[0];
    let t = 0;

    if (clampedY < zones[0].maxY) {
      zA = zones[0];
      zB = zones[1];
      t = Math.max(0, (clampedY - (zones[0].maxY - 14)) / 14);
    } else if (clampedY < zones[1].maxY) {
      zA = zones[1];
      zB = zones[2];
      t = Math.max(0, (clampedY - (zones[1].maxY - 14)) / 14);
    } else if (clampedY < zones[2].maxY) {
      zA = zones[2];
      zB = zones[3];
      t = Math.max(0, (clampedY - (zones[2].maxY - 14)) / 14);
    } else {
      zA = zones[3];
      zB = zones[3];
      t = 0;
    }

    _skyTop.setHex(zA.skyTop).lerp(_targetColor.setHex(zB.skyTop), t);
    _skyMid.setHex(zA.skyMid).lerp(_targetColor.setHex(zB.skyMid), t);
    _skyHor.setHex(zA.skyHorizon).lerp(_targetColor.setHex(zB.skyHorizon), t);
    _fogCol.setHex(zA.fogColor).lerp(_targetColor.setHex(zB.fogColor), t);
    _sunCol.setHex(zA.sunColor).lerp(_targetColor.setHex(zB.sunColor), t);
    _hemiSky.setHex(zA.hemiSky).lerp(_targetColor.setHex(zB.hemiSky), t);
    _hemiGnd.setHex(zA.hemiGround).lerp(_targetColor.setHex(zB.hemiGround), t);

    const blend = 1 - Math.exp(-3.2 * dt);
    this.world.sky.uniforms.uTopColor.value.lerp(_skyTop, blend);
    this.world.sky.uniforms.uMidColor.value.lerp(_skyMid, blend);
    this.world.sky.uniforms.uHorizonColor.value.lerp(_skyHor, blend);
    this.world.sky.uniforms.uSunColor.value.lerp(_sunCol, blend);

    this.fog.color.lerp(_fogCol, blend);
    this.fog.density = dampValue(
      this.fog.density,
      zA.fogDensity + (zB.fogDensity - zA.fogDensity) * t,
      3,
      dt,
    );
    this.sunLight.color.lerp(_sunCol, blend);
    this.sunLight.intensity = dampValue(
      this.sunLight.intensity,
      zA.sunIntensity + (zB.sunIntensity - zA.sunIntensity) * t,
      3,
      dt,
    );
    this.hemiLight.color.lerp(_hemiSky, blend);
    this.hemiLight.groundColor.lerp(_hemiGnd, blend);
  }

  private updatePlayerVisuals(dt: number): void {
    const p = this.player;
    const rig = this.playerRig;

    rig.root.position.set(p.x, p.y, p.z);
    if (this.gameState === 'title') {
      // Heroic Free Fire-style lobby showcase stance (drag horizontally to spin!)
      if (!this.draggingLobby && performance.now() > this.lobbyTouchReleaseAt) {
        this.lobbyYaw = dampAngle(
          this.lobbyYaw,
          Math.PI + 0.25 + Math.sin(this.simTime * 0.45) * 0.28,
          1.4,
          dt,
        );
      }
      rig.root.rotation.y = this.lobbyYaw;
      rig.root.scale.set(1, 1, 1);
      const breath = Math.sin(this.simTime * 2.0) * 0.025;
      rig.bodyTilt.position.y = 0.88 + breath * 0.55;
      rig.bodyTilt.rotation.set(0, 0, Math.sin(this.simTime * 1.1) * 0.015);
      rig.headGroup.rotation.y = Math.sin(this.simTime * 0.8) * 0.16;
      rig.legL.rotation.set(0.08, 0, -0.04);
      rig.legR.rotation.set(-0.08, 0, 0.04);
      rig.kneeL.rotation.set(-0.14, 0, 0);
      rig.kneeR.rotation.set(-0.08, 0, 0);
      rig.armL.rotation.set(-0.1 + breath, 0, -0.16);
      rig.armR.rotation.set(0.12 - breath, 0, 0.16);
      rig.elbowL.rotation.set(0.28, 0, 0);
      rig.elbowR.rotation.set(0.36, 0, 0);
      for (let i = 0; i < rig.scarfSegments.length; i++) {
        const seg = rig.scarfSegments[i];
        const wave = Math.sin(this.simTime * 3.6 - i * 0.9) * (0.04 + i * 0.032);
        seg.position.x = wave;
        seg.position.y = 0.54 - i * 0.05 + Math.abs(wave) * 0.25;
        seg.rotation.y = wave * 1.8;
        seg.rotation.x = -0.12 - i * 0.08;
      }
      rig.shadowDisc.visible = true;
      rig.shadowDisc.position.set(p.x, p.y + 0.03, p.z);
      rig.shadowDisc.scale.set(1.05, 1.05, 1);
      rig.shadowMat.opacity = 0.58;
      this.sunLight.position.set(p.x + 28, p.y + 42, p.z - 26);
      this.sunLight.target.position.set(p.x, p.y, p.z);
      this.world.sky.mesh.position.set(p.x, p.y, p.z);
      return;
    }

    if (this.gameState === 'victory') {
      // Joyous 3D Victory Celebration Dance (pumping bent elbows, knee kicks, spinning scarf!)
      this.victoryTime += dt;
      const hop = Math.abs(Math.sin(this.victoryTime * 4.8));
      const cheer = Math.sin(this.victoryTime * 9.6) * 0.22;
      rig.root.position.set(p.x, p.y + hop * 0.48, p.z);
      rig.root.rotation.y = this.victoryTime * 0.72;
      rig.root.scale.set(1 + (1 - hop) * 0.06, 1 + hop * 0.08, 1 + (1 - hop) * 0.06);
      rig.bodyTilt.position.y = 0.88 + hop * 0.08;
      rig.bodyTilt.rotation.set(-0.08, Math.sin(this.victoryTime * 4.8) * 0.14, Math.sin(this.victoryTime * 4.8) * 0.1);
      rig.headGroup.rotation.y = Math.sin(this.victoryTime * 2.4) * 0.2;
      rig.armL.rotation.set(2.55 - cheer, 0, -0.38);
      rig.armR.rotation.set(2.55 + cheer, 0, 0.38);
      rig.elbowL.rotation.set(0.38 + Math.abs(cheer) * 0.85, 0, 0);
      rig.elbowR.rotation.set(0.38 + Math.abs(cheer) * 0.85, 0, 0);
      rig.legL.rotation.set(hop * 0.45, 0, -0.08);
      rig.legR.rotation.set(-hop * 0.35, 0, 0.08);
      rig.kneeL.rotation.set(-hop * 0.72, 0, 0);
      rig.kneeR.rotation.set(-hop * 0.46, 0, 0);
      for (let i = 0; i < rig.scarfSegments.length; i++) {
        const seg = rig.scarfSegments[i];
        const wave = Math.sin(this.simTime * 11 - i * 0.9) * (0.08 + i * 0.045);
        seg.position.x = wave;
        seg.position.y = 0.54 - i * 0.05 + hop * 0.08;
        seg.rotation.y = wave * 2.2;
      }
      rig.shadowDisc.visible = true;
      rig.shadowDisc.position.set(p.x, p.y + 0.035, p.z);
      const ss = Math.max(0.65, 1.05 - hop * 0.32);
      rig.shadowDisc.scale.set(ss, ss, 1);
      rig.shadowMat.opacity = Math.max(0.22, 0.55 - hop * 0.24);

      this.victoryFireworkTimer -= dt;
      if (this.victoryFireworkTimer <= 0) {
        this.victoryFireworkTimer = 0.95;
        const a = Math.random() * Math.PI * 2;
        const r = 1.8 + Math.random() * 2.8;
        const fx = p.x + Math.cos(a) * r;
        const fz = p.z + Math.sin(a) * r;
        const fy = p.y + 1.8 + Math.random() * 2.4;
        const colors = [0xffd86e, 0x73e2f5, 0xff9b73, 0xa7f3d0];
        const col = colors[Math.floor(Math.random() * colors.length)];
        this.world.particles.spawnBurst(fx, fy, fz, 22, 4.4, col, 3.2, 0.85, 1.05);
      }

      this.sunLight.position.set(p.x + 24, p.y + 38, p.z - 22);
      this.sunLight.target.position.set(p.x, p.y, p.z);
      this.world.sky.mesh.position.set(p.x, p.y, p.z);
      return;
    }

    rig.headGroup.rotation.y = dampValue(rig.headGroup.rotation.y, 0, 8, dt);
    rig.legL.rotation.z = 0;
    rig.legR.rotation.z = 0;
    rig.armL.rotation.z = 0;
    rig.armR.rotation.z = 0;
    rig.root.rotation.y = p.yaw;
    rig.root.scale.set(p.squashX, p.squashY, p.squashX);

    const speedXZ = Math.hypot(p.vx, p.vz);
    const runRatio = Math.min(1, speedXZ / PHYSICS.RUN_SPEED);
    const sprintRatio = Math.max(0, Math.min(1, (speedXZ - PHYSICS.RUN_SPEED * 0.85) / (PHYSICS.SPRINT_SPEED - PHYSICS.RUN_SPEED * 0.85)));

    // Distance-synced stride cycle + lateral turn banking & counter-twist torso
    const stride = p.walkDistance * 1.48;
    let yawDiff = p.yaw - this.prevPlayerYaw;
    if (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    if (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    this.prevPlayerYaw = p.yaw;
    const targetBank = Math.max(-0.26, Math.min(0.26, (yawDiff / Math.max(dt, 0.008)) * 0.048 * runRatio));
    this.turnBank = dampValue(this.turnBank, targetBank, 11, dt);
    rig.bodyTilt.rotation.z = this.turnBank;

    if (p.grounded) {
      if (p.landRecovery > 0.02) {
        // Deep cushioned landing impact squat (knees flex BACK, elbows flex FORWARD!)
        const lr = Math.min(1, p.landRecovery / 0.25);
        rig.bodyTilt.position.y = dampValue(rig.bodyTilt.position.y, 0.88 - lr * 0.22, 22, dt);
        rig.bodyTilt.rotation.x = dampValue(rig.bodyTilt.rotation.x, -0.32 * lr, 18, dt);
        rig.bodyTilt.rotation.y = dampValue(rig.bodyTilt.rotation.y, 0, 14, dt);
        rig.legL.rotation.x = dampValue(rig.legL.rotation.x, 0.65 * lr, 20, dt);
        rig.legR.rotation.x = dampValue(rig.legR.rotation.x, 0.56 * lr, 20, dt);
        rig.kneeL.rotation.x = dampValue(rig.kneeL.rotation.x, -1.08 * lr, 20, dt);
        rig.kneeR.rotation.x = dampValue(rig.kneeR.rotation.x, -1.02 * lr, 20, dt);
        rig.armL.rotation.x = dampValue(rig.armL.rotation.x, 0.42 * lr, 18, dt);
        rig.armR.rotation.x = dampValue(rig.armR.rotation.x, 0.42 * lr, 18, dt);
        rig.armL.rotation.z = -0.32 * lr;
        rig.armR.rotation.z = 0.32 * lr;
        rig.elbowL.rotation.x = dampValue(rig.elbowL.rotation.x, 0.72 * lr, 18, dt);
        rig.elbowR.rotation.x = dampValue(rig.elbowR.rotation.x, 0.72 * lr, 18, dt);
      } else {
        // ULTRA Walk / Jog / Sprint: positive thigh lifts forward (-Z), negative knee bends backward (+Z),
        // positive elbow curls forearm forward (-Z) at 90-105 deg during sprint pump!
        const phase = Math.sin(stride);
        const phaseCos = Math.cos(stride);
        const hipAmp = 0.68 + sprintRatio * 0.44;
        const armAmp = 0.62 + sprintRatio * 0.48;
        const idleBreath = Math.sin(this.simTime * 2.4) * 0.025 * (1 - runRatio);

        rig.legL.rotation.x = phase * hipAmp * runRatio;
        rig.legR.rotation.x = -phase * hipAmp * runRatio;
        const kneeBendL = -Math.max(0.06, (phase > 0 ? phase * 0.58 : -phase * (0.98 + sprintRatio * 0.48))) * runRatio - 0.05 * (1 - runRatio);
        const kneeBendR = -Math.max(0.06, (-phase > 0 ? -phase * 0.58 : phase * (0.98 + sprintRatio * 0.48))) * runRatio - 0.05 * (1 - runRatio);
        rig.kneeL.rotation.x = dampValue(rig.kneeL.rotation.x, kneeBendL, 20, dt);
        rig.kneeR.rotation.x = dampValue(rig.kneeR.rotation.x, kneeBendR, 20, dt);

        // Opposite-phase athletic arm pump with sharp forward-bent elbows!
        rig.armL.rotation.x = -phase * armAmp * runRatio + idleBreath * 1.4;
        rig.armR.rotation.x = phase * armAmp * runRatio - idleBreath * 1.4;
        rig.armL.rotation.z = -0.1 * (1 - runRatio) - 0.14 * sprintRatio;
        rig.armR.rotation.z = 0.1 * (1 - runRatio) + 0.14 * sprintRatio;
        const elbowTargetL = 0.2 + runRatio * (0.78 + sprintRatio * 0.52) + Math.max(0, -phase) * 0.28 * runRatio;
        const elbowTargetR = 0.2 + runRatio * (0.78 + sprintRatio * 0.52) + Math.max(0, phase) * 0.28 * runRatio;
        rig.elbowL.rotation.x = dampValue(rig.elbowL.rotation.x, elbowTargetL, 18, dt);
        rig.elbowR.rotation.x = dampValue(rig.elbowR.rotation.x, elbowTargetR, 18, dt);

        // Torso forward sprint lean (-X tilts +Y forward toward -Z) + counter-twist + crisp bob
        rig.bodyTilt.rotation.x = dampValue(
          rig.bodyTilt.rotation.x,
          -(runRatio * 0.2 + sprintRatio * 0.22) - idleBreath * 0.35,
          14,
          dt,
        );
        rig.bodyTilt.rotation.y = dampValue(
          rig.bodyTilt.rotation.y,
          phase * (0.09 + sprintRatio * 0.12) * runRatio,
          14,
          dt,
        );
        rig.bodyTilt.position.y =
          0.88 +
          Math.abs(phaseCos) * (0.072 + sprintRatio * 0.046) * runRatio +
          idleBreath * 0.55;
        rig.headGroup.rotation.x = dampValue(rig.headGroup.rotation.x, (0.14 + sprintRatio * 0.16) * runRatio, 10, dt);
      }
    } else if (p.dashTimer > 0 || p.boostTimer > 0.1) {
      // Aerodynamic superhero/ninja dash & boost surf pose (swept arms back, front knee tucked!)
      rig.legL.rotation.x = dampValue(rig.legL.rotation.x, 0.62, 16, dt);
      rig.legR.rotation.x = dampValue(rig.legR.rotation.x, -0.58, 16, dt);
      rig.kneeL.rotation.x = dampValue(rig.kneeL.rotation.x, -1.12, 16, dt);
      rig.kneeR.rotation.x = dampValue(rig.kneeR.rotation.x, -0.35, 16, dt);
      rig.armL.rotation.x = dampValue(rig.armL.rotation.x, -1.05, 16, dt);
      rig.armR.rotation.x = dampValue(rig.armR.rotation.x, -1.05, 16, dt);
      rig.elbowL.rotation.x = dampValue(rig.elbowL.rotation.x, 0.32, 16, dt);
      rig.elbowR.rotation.x = dampValue(rig.elbowR.rotation.x, 0.32, 16, dt);
      rig.bodyTilt.rotation.x = dampValue(rig.bodyTilt.rotation.x, -0.62, 16, dt);
      rig.bodyTilt.rotation.y = dampValue(rig.bodyTilt.rotation.y, 0, 12, dt);
      rig.bodyTilt.position.y = 0.88;
      rig.headGroup.rotation.x = dampValue(rig.headGroup.rotation.x, 0.45, 12, dt);
    } else if (p.airFlipTimer > 0) {
      // Crisp forward parkour tuck-somersault off bounce pads & sky rings!
      const prog = 1 - p.airFlipTimer / 0.52;
      rig.bodyTilt.rotation.x = -prog * Math.PI * 2;
      rig.bodyTilt.rotation.y = 0;
      rig.legL.rotation.x = 1.15;
      rig.legR.rotation.x = 1.05;
      rig.kneeL.rotation.x = -1.62;
      rig.kneeR.rotation.x = -1.58;
      rig.armL.rotation.x = 0.78;
      rig.armR.rotation.x = 0.78;
      rig.elbowL.rotation.x = 1.22;
      rig.elbowR.rotation.x = 1.22;
      rig.bodyTilt.position.y = 0.94;
    } else if (p.inWind) {
      // Buoyant gliding sky-soar pose inside thermal wind columns!
      rig.bodyTilt.rotation.x = dampValue(rig.bodyTilt.rotation.x, -0.22, 8, dt);
      rig.legL.rotation.x = dampValue(rig.legL.rotation.x, 0.28 + Math.sin(this.simTime * 7) * 0.14, 10, dt);
      rig.legR.rotation.x = dampValue(rig.legR.rotation.x, -0.22 - Math.sin(this.simTime * 7) * 0.14, 10, dt);
      rig.kneeL.rotation.x = dampValue(rig.kneeL.rotation.x, -0.45, 10, dt);
      rig.kneeR.rotation.x = dampValue(rig.kneeR.rotation.x, -0.35, 10, dt);
      rig.armL.rotation.x = dampValue(rig.armL.rotation.x, 0.95, 8, dt);
      rig.armR.rotation.x = dampValue(rig.armR.rotation.x, 0.95, 8, dt);
      rig.armL.rotation.z = -0.68;
      rig.armR.rotation.z = 0.68;
      rig.elbowL.rotation.x = dampValue(rig.elbowL.rotation.x, 0.2, 10, dt);
      rig.elbowR.rotation.x = dampValue(rig.elbowR.rotation.x, 0.2, 10, dt);
      rig.bodyTilt.position.y = 0.88;
    } else {
      // Expressive Jump Ascent / Apex / Fall poses (front knee tucked forward + bent back knee!)
      const ascending = p.vy > 0.8;
      const apex = Math.abs(p.vy) <= 2.4;
      rig.legL.rotation.x = dampValue(rig.legL.rotation.x, ascending ? 0.92 : apex ? 0.44 : -0.32, 12, dt);
      rig.legR.rotation.x = dampValue(rig.legR.rotation.x, ascending ? -0.54 : apex ? -0.24 : 0.28, 12, dt);
      rig.kneeL.rotation.x = dampValue(rig.kneeL.rotation.x, ascending ? -1.35 : -0.62, 12, dt);
      rig.kneeR.rotation.x = dampValue(rig.kneeR.rotation.x, ascending ? -0.32 : -0.78, 12, dt);
      rig.armL.rotation.x = dampValue(rig.armL.rotation.x, ascending ? 1.4 : 1.75, 10, dt);
      rig.armR.rotation.x = dampValue(rig.armR.rotation.x, ascending ? 0.85 : 1.55, 10, dt);
      rig.armL.rotation.z = ascending ? -0.18 : -0.42;
      rig.armR.rotation.z = ascending ? 0.18 : 0.42;
      rig.elbowL.rotation.x = dampValue(rig.elbowL.rotation.x, ascending ? 0.85 : 0.4, 10, dt);
      rig.elbowR.rotation.x = dampValue(rig.elbowR.rotation.x, ascending ? 0.72 : 0.4, 10, dt);
      rig.bodyTilt.rotation.x = dampValue(rig.bodyTilt.rotation.x, ascending ? -0.18 : 0.12, 10, dt);
      rig.bodyTilt.rotation.y = dampValue(rig.bodyTilt.rotation.y, 0, 10, dt);
      rig.headGroup.rotation.x = dampValue(rig.headGroup.rotation.x, ascending ? 0.14 : -0.16, 8, dt);
      rig.bodyTilt.position.y = 0.88;
    }

    // Trailing scarf flutters dynamically with speed, sprint, wind & boost
    const windStrength = 0.25 + runRatio * 0.65 + sprintRatio * 0.55 + (p.dashTimer > 0 || p.boostTimer > 0 ? 0.8 : 0) + (p.inWind ? 0.65 : 0);
    for (let i = 0; i < rig.scarfSegments.length; i++) {
      const seg = rig.scarfSegments[i];
      const wave = Math.sin(this.simTime * (8 + windStrength * 7) - i * 1.1) * (0.045 + i * 0.036);
      seg.position.x = wave * (0.7 + windStrength * 0.6);
      seg.position.y = 0.54 - i * 0.05 + Math.abs(wave) * 0.28 + (p.vy < -2 ? i * 0.09 : 0);
      seg.rotation.y = wave * 1.6;
      seg.rotation.x = -0.12 - i * 0.08 + (p.vy < -4 ? 0.42 : 0);
    }

    // Backpack dash-ready indicator glow
    if (p.dashCooldown <= 0 && p.dashAvailable) {
      rig.packLightMat.color.setHex(0x73e2f5);
      rig.packLightMat.emissive.setHex(0x3ec8e8);
      rig.packLightMat.emissiveIntensity = 1.05;
    } else {
      rig.packLightMat.color.setHex(0x5a6a7c);
      rig.packLightMat.emissive.setHex(0x1f2a38);
      rig.packLightMat.emissiveIntensity = 0.2;
    }

    // Ground contact shadow projection directly below runner
    const heightAbove = p.y - p.lastSurfaceY;
    if (p.lastSurfaceY > -50 && heightAbove >= -0.2 && heightAbove < 14) {
      rig.shadowDisc.visible = true;
      rig.shadowDisc.position.set(p.x, p.lastSurfaceY + 0.035, p.z);
      const scale = Math.max(0.42, 1.0 - heightAbove * 0.055);
      rig.shadowDisc.scale.set(scale, scale, 1);
      rig.shadowMat.opacity = Math.max(0.08, 0.56 - heightAbove * 0.042);
    } else {
      rig.shadowDisc.visible = false;
    }

    // Keep shadow frustum centered around player (texel-snapped on mobile to prevent sprint shadow shimmer)
    const sx = this.isMobile ? Math.round(p.x * 2) * 0.5 : p.x;
    const sy = this.isMobile ? Math.round(p.y * 2) * 0.5 : p.y;
    const sz = this.isMobile ? Math.round(p.z * 2) * 0.5 : p.z;
    this.sunLight.position.set(sx + 28, sy + 42, sz - 26);
    this.sunLight.target.position.set(sx, sy, sz);
    this.world.sky.mesh.position.set(p.x, p.y, p.z);
  }

  private updateCamera(dt: number): void {
    const p = this.player;
    this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.9);

    if (this.gameState === 'title') {
      // Free Fire-style Hero Lobby Showcase Camera: crisp hero foreground with arch & floating ruins behind!
      this.titleTime += dt;
      const swayX = Math.sin(this.titleTime * 0.35) * 0.18;
      _camGoal.set(p.x + swayX, p.y + 1.42, p.z + 3.35);
      _camLook.set(p.x, p.y + 1.12, p.z - 2.4);
      _camCurr.lerp(_camGoal, 1 - Math.exp(-4.5 * dt));
      _lookCurr.lerp(_camLook, 1 - Math.exp(-4.5 * dt));
      this.camera.position.copy(_camCurr);
      this.camera.lookAt(_lookCurr);
      this.camera.fov = dampValue(this.camera.fov, 46, 5, dt);
      this.camera.updateProjectionMatrix();
      return;
    }

    if (this.gameState === 'victory') {
      // Smooth celebratory front-hemisphere sweep around winning hero with monument cleanly behind!
      const sweepA = Math.sin(this.victoryTime * 0.55) * 0.85;
      _camGoal.set(
        p.x + Math.sin(sweepA) * 4.3,
        p.y + 1.95 + Math.sin(this.victoryTime * 0.7) * 0.2,
        p.z + Math.cos(sweepA) * 4.3,
      );
      _camLook.set(p.x, p.y + 1.35, p.z - 0.8);
      _camCurr.lerp(_camGoal, 1 - Math.exp(-3.8 * dt));
      _lookCurr.lerp(_camLook, 1 - Math.exp(-4.5 * dt));
      this.camera.position.copy(_camCurr);
      this.camera.lookAt(_lookCurr);
      if (Math.abs(this.camera.fov - 52) > 0.25) {
        this.camera.fov = dampValue(this.camera.fov, 52, 4, dt);
        this.camera.updateProjectionMatrix();
      }
      return;
    }

    // Manual camera control ONLY: left 4-way joystick NEVER turns cameraYaw!
    // Camera orbits ONLY from right-side screen drag or Q/E keys.

    // Smooth Unreal-style third-person spring arm with full upward/downward look support
    this.landingDip = dampValue(this.landingDip, 0, 9.5, dt);

    const rightX = Math.cos(this.cameraYaw);
    const rightZ = -Math.sin(this.cameraYaw);
    const shoulder = 0.48;
    const pivotX = p.x + rightX * shoulder;
    const pivotY = p.y + 1.48 - this.landingDip;
    const pivotZ = p.z + rightZ * shoulder;

    const horizDist = Math.cos(this.cameraPitch) * this.cameraDist;
    const vertOff = Math.sin(this.cameraPitch) * this.cameraDist + 0.36;
    _camOffset.set(
      Math.sin(this.cameraYaw) * horizDist,
      vertOff,
      Math.cos(this.cameraYaw) * horizDist,
    );

    const desiredX = pivotX + _camOffset.x;
    // Allow dipping smoothly down near player height when looking steeply UP at towering platforms
    const desiredY = Math.max(p.y + 0.28, pivotY + _camOffset.y);
    const desiredZ = pivotZ + _camOffset.z;
    const desiredArm = Math.hypot(desiredX - pivotX, desiredY - pivotY, desiredZ - pivotZ);

    const safeArm = computeSpringArmDistance(
      pivotX,
      pivotY,
      pivotZ,
      desiredX,
      desiredY,
      desiredZ,
      this.colliders,
      0.32,
      1.3,
    );
    if (safeArm < this.springArmCurrent) {
      this.springArmCurrent = safeArm;
    } else {
      this.springArmCurrent = dampValue(this.springArmCurrent, safeArm, 9.0, dt);
    }
    const armScale = desiredArm > 1e-4 ? this.springArmCurrent / desiredArm : 1;

    _camGoal.set(
      pivotX + (desiredX - pivotX) * armScale,
      pivotY + (desiredY - pivotY) * armScale,
      pivotZ + (desiredZ - pivotZ) * armScale,
    );
    // Look smoothly upward/downward along camera pitch so looking straight up frames sky platforms!
    const lookPitchBias = this.cameraPitch < 0 ? -this.cameraPitch * 3.2 : 0;
    _camLook.set(
      pivotX + p.vx * 0.06 - rightX * (shoulder * 0.25),
      pivotY + 0.14 + lookPitchBias + Math.max(-0.22, Math.min(0.4, p.vy * 0.025)),
      pivotZ + p.vz * 0.06 - rightZ * (shoulder * 0.25),
    );

    const k = 1 - Math.exp(-15.5 * dt);
    _camCurr.lerp(_camGoal, k);
    _lookCurr.lerp(_camLook, k);

    const shake = this.cameraTrauma * this.cameraTrauma * 0.42;
    const sx = (Math.random() - 0.5) * shake;
    const sy = (Math.random() - 0.5) * shake;
    this.camera.position.set(_camCurr.x + sx, _camCurr.y + sy, _camCurr.z);
    this.camera.lookAt(_lookCurr);

    // Crisp FOV punch on sprint/boost/dash (thresholded to prevent projection matrix thrash)
    const speed = Math.hypot(p.vx, p.vz);
    const sprintingFast =
      speed > PHYSICS.RUN_SPEED * 0.92 &&
      (this.touchInput.sprint ||
        this.keysHeld.has('ShiftLeft') ||
        this.keysHeld.has('ShiftRight'));
    const targetFov =
      58 +
      (sprintingFast ? 5.0 : speed > 9.4 ? 2.5 : 0) +
      (p.boostTimer > 0 ? 5.5 : 0) +
      (p.dashTimer > 0 ? 6.0 : 0);
    this.fovCurrent = dampValue(this.fovCurrent, targetFov, 8.5, dt);
    if (Math.abs(this.fovCurrent - this.camera.fov) > 0.25) {
      this.camera.fov = this.fovCurrent;
      this.camera.updateProjectionMatrix();
    }
  }

  private updateRemotePlayers(dt: number): void {
    if (this.remotePlayers.size === 0) {
      this.callbacks.onNameplatesUpdate?.([]);
      return;
    }

    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const plates: NameplateProjection[] = [];

    for (const [id, entry] of this.remotePlayers.entries()) {
      const t = entry.target;
      const dx = t.x - entry.x;
      const dz = t.z - entry.z;
      const prevX = entry.x;
      const prevZ = entry.z;

      entry.x = dampValue(entry.x, t.x, 12, dt);
      entry.y = dampValue(entry.y, t.y, 12, dt);
      entry.z = dampValue(entry.z, t.z, 12, dt);
      entry.yaw = dampAngle(entry.yaw, t.yaw, 12, dt);

      const movedDist = Math.hypot(entry.x - prevX, entry.z - prevZ);
      entry.walkDistance += movedDist;

      const rig = entry.rig;
      const distToLocal = Math.hypot(entry.x - this.player.x, entry.y - this.player.y, entry.z - this.player.z);
      const showRig = this.gameState !== 'title' && distToLocal > 0.95;
      rig.root.visible = showRig;
      rig.root.position.set(entry.x, entry.y, entry.z);
      rig.root.rotation.y = entry.yaw;

      const speedXZ = Math.hypot(t.vx, t.vz);
      const runRatio = Math.min(1, speedXZ / PHYSICS.SPRINT_SPEED);
      const stride = entry.walkDistance * 1.45;
      if (t.grounded) {
        const swing = Math.sin(stride) * 0.85 * runRatio;
        rig.legL.rotation.x = swing;
        rig.legR.rotation.x = -swing;
        rig.kneeL.rotation.x = -Math.max(0.06, -Math.sin(stride) * 0.9 * runRatio);
        rig.kneeR.rotation.x = -Math.max(0.06, Math.sin(stride) * 0.9 * runRatio);
        rig.armL.rotation.x = -swing * 0.9;
        rig.armR.rotation.x = swing * 0.9;
        rig.elbowL.rotation.x = 0.28 + runRatio * 0.8;
        rig.elbowR.rotation.x = 0.28 + runRatio * 0.8;
        rig.bodyTilt.rotation.x = dampValue(rig.bodyTilt.rotation.x, -runRatio * 0.28, 10, dt);
        rig.bodyTilt.position.y = 0.88 + Math.abs(Math.cos(stride)) * 0.08 * runRatio;
      } else if (t.dashing) {
        rig.legL.rotation.x = 0.58;
        rig.legR.rotation.x = -0.48;
        rig.kneeL.rotation.x = -1.05;
        rig.kneeR.rotation.x = -0.35;
        rig.armL.rotation.x = -1.0;
        rig.armR.rotation.x = -1.0;
        rig.elbowL.rotation.x = 0.35;
        rig.elbowR.rotation.x = 0.35;
        rig.bodyTilt.rotation.x = -0.6;
        rig.bodyTilt.position.y = 0.88;
      } else {
        const airPose = t.vy > 0 ? 0.68 : -0.34;
        rig.legL.rotation.x = dampValue(rig.legL.rotation.x, airPose, 8, dt);
        rig.legR.rotation.x = dampValue(rig.legR.rotation.x, -airPose * 0.65, 8, dt);
        rig.kneeL.rotation.x = dampValue(rig.kneeL.rotation.x, t.vy > 0 ? -1.15 : -0.55, 8, dt);
        rig.kneeR.rotation.x = dampValue(rig.kneeR.rotation.x, t.vy > 0 ? -0.32 : -0.7, 8, dt);
        rig.armL.rotation.x = dampValue(rig.armL.rotation.x, t.vy > 0 ? 1.15 : 1.5, 8, dt);
        rig.armR.rotation.x = dampValue(rig.armR.rotation.x, t.vy > 0 ? 0.82 : 1.38, 8, dt);
        rig.elbowL.rotation.x = dampValue(rig.elbowL.rotation.x, 0.72, 8, dt);
        rig.elbowR.rotation.x = dampValue(rig.elbowR.rotation.x, 0.62, 8, dt);
        rig.bodyTilt.rotation.x = dampValue(rig.bodyTilt.rotation.x, t.vy > 0 ? -0.18 : 0.12, 8, dt);
        rig.bodyTilt.position.y = 0.88;
      }

      const wind = 0.25 + runRatio * 0.6 + (t.dashing ? 0.6 : 0);
      for (let i = 0; i < rig.scarfSegments.length; i++) {
        const seg = rig.scarfSegments[i];
        const wave = Math.sin(this.simTime * (8 + wind * 6) - i * 1.1) * (0.045 + i * 0.032);
        seg.position.x = wave;
        seg.position.y = 0.54 - i * 0.05 + Math.abs(wave) * 0.24;
        seg.rotation.y = wave * 1.5;
      }

      // Snap remote shadow disc cleanly beneath feet when close and visible
      rig.shadowDisc.visible = showRig && Math.hypot(dx, dz) < 40;
      rig.shadowDisc.position.set(entry.x, entry.y + 0.035, entry.z);
      rig.shadowMat.opacity = t.grounded ? 0.42 : 0.14;

      // Project head nameplate to screen coords
      _projVec.set(entry.x, entry.y + 2.15, entry.z);
      const dist = _projVec.distanceTo(this.camera.position);
      _projVec.project(this.camera);
      const visible = showRig && _projVec.z >= -1 && _projVec.z <= 1 && dist < 95;
      plates.push({
        id,
        name: t.name,
        color: t.color,
        altitude: t.altitude,
        x: (_projVec.x * 0.5 + 0.5) * w,
        y: (-_projVec.y * 0.5 + 0.5) * h,
        visible,
        opacity: visible ? Math.max(0.2, Math.min(1, 1 - (dist - 30) / 70)) : 0,
      });
    }

    this.callbacks.onNameplatesUpdate?.(plates);
  }

  private emitHud(force = false): void {
    const now = performance.now();
    const p = this.player;
    const summit = this.activeLocation.summitAltitude;
    const altRatio = Math.max(0, Math.min(1, p.y / summit));
    const peakRatio = Math.max(0, Math.min(1, p.peakY / summit));
    this.callbacks.onRailUpdate(altRatio, peakRatio);

    if (!force && now - this.lastHudEmitMs < 100) return;
    this.lastHudEmitMs = now;

    if (this.activeToast && now >= this.activeToast.expiresAt) {
      this.activeToast = null;
    }

    const zone = getZoneForY(p.y, this.activeLocation.id);
    this.callbacks.onHudUpdate({
      altitude: Math.max(0, Math.round(p.y)),
      peakAltitude: Math.max(0, Math.round(p.peakY)),
      summitAltitude: summit,
      elapsedMs: this.runElapsedMs,
      falls: p.falls,
      locationId: this.activeLocation.id,
      locationName: this.activeLocation.name,
      zoneId: zone.id,
      zoneName: zone.name,
      zoneAccent: zone.accentHex,
      checkpointIndex: p.activeCheckpointIndex,
      totalCheckpoints: this.checkpointCount,
      dashCooldownRatio: Math.max(0, Math.min(1, p.dashCooldown / PHYSICS.DASH_COOLDOWN)),
      dashAvailable: p.dashAvailable && p.dashCooldown <= 0,
      sprintActive:
        this.touchInput.sprint ||
        this.keysHeld.has('ShiftLeft') ||
        this.keysHeld.has('ShiftRight'),
      grounded: p.grounded,
      mode: this.mode,
      speed: Math.round(Math.hypot(p.vx, p.vz)),
      toast: this.activeToast
        ? {
            id: this.activeToast.id,
            title: this.activeToast.title,
            subtitle: this.activeToast.subtitle,
          }
        : null,
    });
  }

  private tick(): void {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastFrameMs) / 1000;
    this.lastFrameMs = now;
    const dt = Math.min(Math.max(rawDt, 0.001), PHYSICS.MAX_DT);

    if (this.gameState !== 'paused') {
      this.simTime += dt;
      advancePlatforms(this.platforms, this.simTime, dt);
      collectColliders(this.platforms, this.colliders);

      if (this.gameState === 'playing') {
        this.runElapsedMs += dt * 1000;
        const input = this.gatherInput(dt);
        stepPlayerPhysics(
          this.player,
          input,
          this.platforms,
          this.colliders,
          this.mode,
          dt,
          this.events,
          this.activeLocation.id,
          this.activeLocation.summitAltitude,
        );
        this.processEvents();
        if (this.player.dashTimer > 0) {
          this.world.particles.spawnBurst(
            this.player.x,
            this.player.y + 0.75,
            this.player.z,
            3,
            1.4,
            0x73e2f5,
            0.3,
            0.42,
            0.22,
          );
        } else if (
          this.player.grounded &&
          input.sprint &&
          Math.hypot(this.player.vx, this.player.vz) > PHYSICS.RUN_SPEED * 0.95
        ) {
          this.sprintDustTimer -= dt;
          if (this.sprintDustTimer <= 0) {
            this.sprintDustTimer = 0.085;
            this.world.particles.spawnBurst(
              this.player.x,
              this.player.y + 0.12,
              this.player.z,
              2,
              1.1,
              0xf2d38a,
              0.45,
              0.38,
              0.28,
            );
          }
        }
        this.audio.updateWind(
          Math.max(0, Math.min(1, this.player.y / this.activeLocation.summitAltitude)),
          Math.hypot(this.player.vx, this.player.vy, this.player.vz),
          true,
        );
        _outgoingState.x = this.player.x;
        _outgoingState.y = this.player.y;
        _outgoingState.z = this.player.z;
        _outgoingState.vx = this.player.vx;
        _outgoingState.vy = this.player.vy;
        _outgoingState.vz = this.player.vz;
        _outgoingState.yaw = this.player.yaw;
        _outgoingState.grounded = this.player.grounded;
        _outgoingState.dashing = this.player.dashTimer > 0;
        _outgoingState.altitude = Math.max(0, Math.round(this.player.y));
        _outgoingState.falls = this.player.falls;
        _outgoingState.summitReached = this.player.reachedSummit;
        this.callbacks.onLocalStateEmit?.(_outgoingState);
      }

      this.updatePlayerVisuals(dt);
      syncWorldVisuals(
        this.world,
        this.platforms,
        this.mats,
        this.simTime,
        this.player.y,
        this.player.activeCheckpointIndex,
        dt,
        this.isMobile,
      );
      this.updateAtmosphere(dt, this.gameState === 'title' ? 12 : this.player.y);
      this.updateCamera(dt);
      this.updateRemotePlayers(dt);
      this.emitHud(false);
    }

    if (this.postFx) {
      this.postFx.render(rawDt);
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    this.scheduleNextFrame();
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('blur', this.boundBlur);
    document.removeEventListener('visibilitychange', this.boundVisChange);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.boundPointerDown);
    window.removeEventListener('pointermove', this.boundPointerMove);
    window.removeEventListener('pointerup', this.boundPointerUp);
    window.removeEventListener('pointercancel', this.boundPointerUp);
    dom.removeEventListener('wheel', this.boundWheel);
    dom.removeEventListener('contextmenu', this.boundContextMenu);

    this.postFx?.dispose();
    this.postFx = null;
    this.clearRemotePlayers();
    this.playerRig.dispose();
    this.world.dispose();
    this.mats.dispose();
    this.audio.dispose();
    this.envTex.dispose();
    this.pmrem.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
