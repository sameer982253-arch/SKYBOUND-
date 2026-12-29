import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SkyboundAudio } from './audio';
import { getLocation, getZoneForY } from './levelData';
import type { OutgoingPlayerState } from './multiplayer';
import { createMaterialLibrary, type MaterialLibrary } from './pbrMaterials';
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
  GameState,
  HudSnapshot,
  LocationDef,
  LocationId,
  NameplateProjection,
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

export class SkyboundEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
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

  // Camera orbit + Unreal spring-arm feel
  private cameraYaw = 0; // 0 looks toward -Z from behind player
  private cameraPitch = 0.24; // heroic over-the-shoulder angle
  private cameraTrauma = 0;
  private springArmCurrent = 6.8;
  private landingDip = 0;
  private prevPlayerYaw = 0;
  private turnBank = 0;
  private fovCurrent = 60;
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
  private cameraDist = 6.8;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.audio = new SkyboundAudio();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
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

    this.camera = new THREE.PerspectiveCamera(60, w / h, 0.2, 1500);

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
      this.sunLight.shadow.mapSize.set(1024, 1024);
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
    this.world = buildWorld(this.scene, this.mats, this.isSoftwareGl, this.activeLocation);
    this.playerRig = createPlayerRig(this.mats, this.scene);
    document.body.dataset.platforms = String(this.activeLocation.platforms.length);

    this.platforms = createRuntimePlatforms(this.activeLocation.platforms);
    this.player = createInitialPlayerState();
    collectColliders(this.platforms, this.colliders);

    // Seed initial camera position for dramatic title vista
    this.camera.position.set(9.5, 9.2, 23.5);
    _camCurr.copy(this.camera.position);
    _lookCurr.set(2.2, 5.2, -6.5);
    this.camera.lookAt(_lookCurr);

    if (!this.isSoftwareGl) {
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
    if (this.gameState !== 'playing') return;
    if (e.pointerType === 'mouse' && (e.button === 0 || e.button === 2)) {
      this.draggingLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  }

  private handlePointerMove(e: PointerEvent): void {
    if (!this.draggingLook || this.gameState !== 'playing') return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.cameraYaw -= dx * 0.0065;
    this.cameraPitch = Math.max(-0.22, Math.min(1.05, this.cameraPitch + dy * 0.0052));
  }

  private handlePointerUp(): void {
    this.draggingLook = false;
  }

  private handleWheel(e: WheelEvent): void {
    if (this.gameState !== 'playing') return;
    this.cameraDist = Math.max(4.8, Math.min(11.5, this.cameraDist + e.deltaY * 0.006));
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
    this.world = buildWorld(this.scene, this.mats, this.isSoftwareGl, this.activeLocation);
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

    if (this.gameState === 'playing') {
      _camCurr.set(this.player.x + 0.56, this.player.y + 3.1, this.player.z + this.cameraDist);
      _lookCurr.set(this.player.x + 0.45, this.player.y + 1.65, this.player.z - 4);
      this.springArmCurrent = this.cameraDist;
    }

    this.emitHud(true);
  }

  public setRemotePlayers(list: RemotePlayerSnapshot[]): void {
    const aliveIds = new Set<string>();
    for (let i = 0; i < list.length; i++) {
      const snap = list[i];
      aliveIds.add(snap.id);
      const existing = this.remotePlayers.get(snap.id);
      if (existing) {
        if (existing.color !== snap.color) {
          existing.rig.dispose();
          existing.rig = createPlayerRig(this.mats, this.scene, snap.color);
          existing.color = snap.color;
        }
        existing.target = snap;
      } else {
        const rig = createPlayerRig(this.mats, this.scene, snap.color);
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
      // Gently snap camera behind player on initial transition from title
      _camCurr.set(
        this.player.x + Math.sin(this.cameraYaw) * this.cameraDist,
        this.player.y + 3.2,
        this.player.z + Math.cos(this.cameraYaw) * this.cameraDist,
      );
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
    this.cameraPitch = 0.25;
    this.cameraTrauma = 0;
    this.activeToast = null;
    this.clearHeldInputs();
    this.jumpJustPressed = false;
    this.dashJustPressed = false;

    this.gameState = 'playing';
    document.body.dataset.state = 'playing';

    _camCurr.set(this.player.x, this.player.y + 3.4, this.player.z + this.cameraDist);
    _lookCurr.set(this.player.x, this.player.y + 1.8, this.player.z - 4);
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

    // Touch camera drag deltas
    if (this.touchInput.lookDeltaX !== 0 || this.touchInput.lookDeltaY !== 0) {
      this.cameraYaw -= this.touchInput.lookDeltaX * 0.0072;
      this.cameraPitch = Math.max(
        -0.22,
        Math.min(1.05, this.cameraPitch + this.touchInput.lookDeltaY * 0.0058),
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
        this.world.particles.spawnBurst(ev.x, ev.y, ev.z, 40, 5.2, 0xffd86e, 4.4, 0.95, 1.3);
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
    rig.root.rotation.y = p.yaw;
    rig.root.scale.set(p.squashX, p.squashY, p.squashX);

    const speedXZ = Math.hypot(p.vx, p.vz);
    const runRatio = Math.min(1, speedXZ / PHYSICS.SPRINT_SPEED);

    // Distance-synced stride cycle + Unreal-style lateral turn banking & idle breathing
    const stride = p.walkDistance * 1.45;
    let yawDiff = p.yaw - this.prevPlayerYaw;
    if (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    if (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    this.prevPlayerYaw = p.yaw;
    const targetBank = Math.max(-0.22, Math.min(0.22, (yawDiff / Math.max(dt, 0.008)) * 0.045 * runRatio));
    this.turnBank = dampValue(this.turnBank, targetBank, 10, dt);
    rig.bodyTilt.rotation.z = this.turnBank;

    if (p.grounded) {
      const swing = Math.sin(stride) * 0.72 * runRatio;
      const idleBreath = Math.sin(this.simTime * 2.3) * 0.028 * (1 - runRatio);
      rig.legL.rotation.x = swing;
      rig.legR.rotation.x = -swing;
      rig.armL.rotation.x = -swing * 0.85 + idleBreath * 1.4;
      rig.armR.rotation.x = swing * 0.85 - idleBreath * 1.4;
      rig.bodyTilt.rotation.x = dampValue(rig.bodyTilt.rotation.x, -runRatio * 0.24 - idleBreath * 0.4, 12, dt);
      rig.bodyTilt.position.y = Math.abs(Math.cos(stride)) * 0.08 * runRatio + idleBreath * 0.65;
    } else if (p.dashTimer > 0) {
      rig.legL.rotation.x = dampValue(rig.legL.rotation.x, 0.5, 14, dt);
      rig.legR.rotation.x = dampValue(rig.legR.rotation.x, -0.35, 14, dt);
      rig.armL.rotation.x = dampValue(rig.armL.rotation.x, 0.9, 14, dt);
      rig.armR.rotation.x = dampValue(rig.armR.rotation.x, 0.9, 14, dt);
      rig.bodyTilt.rotation.x = dampValue(rig.bodyTilt.rotation.x, -0.62, 16, dt);
      rig.bodyTilt.position.y = 0;
    } else {
      const airPose = p.vy > 0 ? -0.45 : 0.42;
      rig.legL.rotation.x = dampValue(rig.legL.rotation.x, airPose, 10, dt);
      rig.legR.rotation.x = dampValue(rig.legR.rotation.x, -airPose * 0.65, 10, dt);
      rig.armL.rotation.x = dampValue(rig.armL.rotation.x, p.vy > 0 ? -0.8 : -1.45, 9, dt);
      rig.armR.rotation.x = dampValue(rig.armR.rotation.x, p.vy > 0 ? -0.6 : -1.35, 9, dt);
      rig.bodyTilt.rotation.x = dampValue(rig.bodyTilt.rotation.x, p.vy > 0 ? -0.15 : 0.14, 8, dt);
      rig.bodyTilt.position.y = 0;
    }

    // Trailing scarf flutters dynamically with speed & altitude wind
    const windStrength = 0.25 + runRatio * 0.65 + (p.dashTimer > 0 ? 0.65 : 0);
    for (let i = 0; i < rig.scarfSegments.length; i++) {
      const seg = rig.scarfSegments[i];
      const wave = Math.sin(this.simTime * (8 + windStrength * 7) - i * 1.1) * (0.06 + i * 0.045);
      seg.position.x = wave * (0.7 + windStrength * 0.6);
      seg.position.y = 1.31 - i * 0.05 + Math.abs(wave) * 0.35 + (p.vy < -2 ? i * 0.12 : 0);
      seg.rotation.y = wave * 1.6;
      seg.rotation.x = -0.12 - i * 0.08 + (p.vy < -4 ? 0.45 : 0);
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

    // Keep shadow frustum tightly centered around player for crisp shadows
    this.sunLight.position.set(p.x + 28, p.y + 42, p.z - 26);
    this.sunLight.target.position.set(p.x, p.y, p.z);
    this.world.sky.mesh.position.set(p.x, p.y, p.z);
  }

  private updateCamera(dt: number): void {
    const p = this.player;
    this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.9);

    if (this.gameState === 'title') {
      // Sweeping cinematic live-world camera framing start island, arch, & towering climb
      this.titleTime += dt;
      const orbitA = Math.sin(this.titleTime * 0.16) * 0.45 + 0.34;
      const dist = 24.5 + Math.cos(this.titleTime * 0.11) * 1.6;
      _camGoal.set(
        Math.sin(orbitA) * dist,
        9.4 + Math.sin(this.titleTime * 0.18) * 1.0,
        Math.cos(orbitA) * dist,
      );
      _camLook.set(2.2, 5.6, -8.5);
      _camCurr.lerp(_camGoal, 1 - Math.exp(-3 * dt));
      _lookCurr.lerp(_camLook, 1 - Math.exp(-3 * dt));
      this.camera.position.copy(_camCurr);
      this.camera.lookAt(_lookCurr);
      this.camera.fov = dampValue(this.camera.fov, 56, 4, dt);
      this.camera.updateProjectionMatrix();
      return;
    }

    // Gentle auto-align behind runner only when moving laterally without dragging
    if (this.gameState === 'playing' && !this.draggingLook) {
      const spd = Math.hypot(p.vx, p.vz);
      if (spd > 3.5 && Math.abs(this.keysHeld.has('KeyQ') || this.keysHeld.has('KeyE') ? 1 : 0) === 0) {
        const moveAngle = Math.atan2(-p.vx, -p.vz);
        // Subtle gentle nudge only if player isn't actively turning
        const diff = Math.abs(Math.sin(moveAngle - this.cameraYaw));
        if (diff > 0.35 && (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp'))) {
          this.cameraYaw = dampAngle(this.cameraYaw, moveAngle, 0.35, dt);
        }
      }
    }

    // Unreal Engine USpringArmComponent-style over-the-shoulder camera with collision pull-in
    this.landingDip = dampValue(this.landingDip, 0, 9.5, dt);

    const rightX = Math.cos(this.cameraYaw);
    const rightZ = -Math.sin(this.cameraYaw);
    const shoulder = 0.56;
    const pivotX = p.x + rightX * shoulder;
    const pivotY = p.y + 1.62 - this.landingDip;
    const pivotZ = p.z + rightZ * shoulder;

    const horizDist = Math.cos(this.cameraPitch) * this.cameraDist;
    const vertOff = Math.sin(this.cameraPitch) * this.cameraDist + 1.35;
    _camOffset.set(
      Math.sin(this.cameraYaw) * horizDist,
      vertOff,
      Math.cos(this.cameraYaw) * horizDist,
    );

    const desiredX = pivotX + _camOffset.x;
    const desiredY = pivotY + _camOffset.y;
    const desiredZ = pivotZ + _camOffset.z;
    const desiredArm = Math.hypot(_camOffset.x, _camOffset.y, _camOffset.z);

    // Pull spring arm in immediately when blocked by a platform/pillar; extend back smoothly
    const safeArm = computeSpringArmDistance(
      pivotX,
      pivotY,
      pivotZ,
      desiredX,
      desiredY,
      desiredZ,
      this.colliders,
      0.38,
      2.1,
    );
    if (safeArm < this.springArmCurrent) {
      this.springArmCurrent = safeArm;
    } else {
      this.springArmCurrent = dampValue(this.springArmCurrent, safeArm, 7.5, dt);
    }
    const armScale = desiredArm > 1e-4 ? this.springArmCurrent / desiredArm : 1;

    _camGoal.set(
      pivotX + _camOffset.x * armScale,
      pivotY + _camOffset.y * armScale,
      pivotZ + _camOffset.z * armScale,
    );
    // Subtle velocity look-ahead keeps upcoming platforms framed cleanly ahead of the climber
    _camLook.set(
      pivotX + p.vx * 0.14 - rightX * (shoulder * 0.18),
      pivotY + 0.18 + Math.max(-0.3, Math.min(0.45, p.vy * 0.03)),
      pivotZ + p.vz * 0.14 - rightZ * (shoulder * 0.18),
    );

    const k = 1 - Math.exp(-11.5 * dt);
    _camCurr.lerp(_camGoal, k);
    _lookCurr.lerp(_camLook, k);

    const shake = this.cameraTrauma * this.cameraTrauma * 0.42;
    const sx = (Math.random() - 0.5) * shake;
    const sy = (Math.random() - 0.5) * shake;
    this.camera.position.set(_camCurr.x + sx, _camCurr.y + sy, _camCurr.z);
    this.camera.lookAt(_lookCurr);

    // Dynamic FOV kick during sprint, air dash, or fast vertical drop
    const speed = Math.hypot(p.vx, p.vy * 0.45, p.vz);
    const targetFov = 60 + Math.min(9, Math.max(0, speed - 7) * 0.85) + (p.dashTimer > 0 ? 7.5 : 0);
    this.fovCurrent = dampValue(this.fovCurrent, targetFov, 7, dt);
    if (Math.abs(this.fovCurrent - this.camera.fov) > 0.05) {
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
      rig.root.position.set(entry.x, entry.y, entry.z);
      rig.root.rotation.y = entry.yaw;

      const speedXZ = Math.hypot(t.vx, t.vz);
      const runRatio = Math.min(1, speedXZ / PHYSICS.SPRINT_SPEED);
      const stride = entry.walkDistance * 1.45;
      if (t.grounded) {
        const swing = Math.sin(stride) * 0.7 * runRatio;
        rig.legL.rotation.x = swing;
        rig.legR.rotation.x = -swing;
        rig.armL.rotation.x = -swing * 0.85;
        rig.armR.rotation.x = swing * 0.85;
        rig.bodyTilt.rotation.x = dampValue(rig.bodyTilt.rotation.x, -runRatio * 0.22, 10, dt);
        rig.bodyTilt.position.y = Math.abs(Math.cos(stride)) * 0.07 * runRatio;
      } else if (t.dashing) {
        rig.legL.rotation.x = 0.48;
        rig.legR.rotation.x = -0.35;
        rig.armL.rotation.x = 0.9;
        rig.armR.rotation.x = 0.9;
        rig.bodyTilt.rotation.x = -0.58;
        rig.bodyTilt.position.y = 0;
      } else {
        const airPose = t.vy > 0 ? -0.45 : 0.4;
        rig.legL.rotation.x = dampValue(rig.legL.rotation.x, airPose, 8, dt);
        rig.legR.rotation.x = dampValue(rig.legR.rotation.x, -airPose * 0.65, 8, dt);
        rig.armL.rotation.x = dampValue(rig.armL.rotation.x, t.vy > 0 ? -0.75 : -1.35, 8, dt);
        rig.armR.rotation.x = dampValue(rig.armR.rotation.x, t.vy > 0 ? -0.6 : -1.25, 8, dt);
        rig.bodyTilt.rotation.x = dampValue(rig.bodyTilt.rotation.x, t.vy > 0 ? -0.12 : 0.14, 8, dt);
        rig.bodyTilt.position.y = 0;
      }

      const wind = 0.25 + runRatio * 0.6 + (t.dashing ? 0.6 : 0);
      for (let i = 0; i < rig.scarfSegments.length; i++) {
        const seg = rig.scarfSegments[i];
        const wave = Math.sin(this.simTime * (8 + wind * 6) - i * 1.1) * (0.055 + i * 0.04);
        seg.position.x = wave;
        seg.position.y = 1.31 - i * 0.05 + Math.abs(wave) * 0.3;
        seg.rotation.y = wave * 1.5;
      }

      // Snap remote shadow disc cleanly beneath feet when close
      rig.shadowDisc.visible = Math.hypot(dx, dz) < 40;
      rig.shadowDisc.position.set(entry.x, entry.y + 0.035, entry.z);
      rig.shadowMat.opacity = t.grounded ? 0.42 : 0.14;

      // Project head nameplate to screen coords
      _projVec.set(entry.x, entry.y + 2.15, entry.z);
      const dist = _projVec.distanceTo(this.camera.position);
      _projVec.project(this.camera);
      const visible = _projVec.z >= -1 && _projVec.z <= 1 && dist < 95;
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
        this.audio.updateWind(
          Math.max(0, Math.min(1, this.player.y / this.activeLocation.summitAltitude)),
          Math.hypot(this.player.vx, this.player.vy, this.player.vz),
          true,
        );
        this.callbacks.onLocalStateEmit?.({
          x: this.player.x,
          y: this.player.y,
          z: this.player.z,
          vx: this.player.vx,
          vy: this.player.vy,
          vz: this.player.vz,
          yaw: this.player.yaw,
          grounded: this.player.grounded,
          dashing: this.player.dashTimer > 0,
          altitude: Math.max(0, Math.round(this.player.y)),
          falls: this.player.falls,
          summitReached: this.player.reachedSummit,
        });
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
      );
      this.updateAtmosphere(dt, this.gameState === 'title' ? 12 : this.player.y);
      this.updateCamera(dt);
      this.updateRemotePlayers(dt);
      this.emitHud(false);
    }

    this.renderer.render(this.scene, this.camera);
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
    dom.removeEventListener('contextmenu', this.boundContextMenu);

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
