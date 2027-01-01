/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Smartphone } from 'lucide-react';
import { GameHud } from './components/GameHud';
import { LeaderboardModal } from './components/LeaderboardModal';
import { LoadingScreen } from './components/LoadingScreen';
import { LobbyMenu } from './components/LobbyMenu';
import { PauseModal } from './components/PauseModal';
import { TouchControls } from './components/TouchControls';
import { VictoryModal } from './components/VictoryModal';
import {
  createEntry,
  insertAndRankEntry,
  loadCallsign,
  loadLeaderboard,
  sanitizeRoomCode,
  saveCallsign,
  saveLeaderboard,
  updateEntryName,
} from './game/leaderboard';
import { getLocation } from './game/levelData';
import {
  fetchPlayersDirectory,
  fetchRoomSummaries,
  fetchServerLeaderboard,
  MultiplayerClient,
} from './game/multiplayer';
import {
  loadSavedOutfit,
  loadSavedSettings,
  saveOutfit,
  saveSettings,
} from './game/outfits';
import { SkyboundEngine } from './game/SkyboundEngine';
import type {
  FriendInfo,
  FriendRequestInfo,
  GameMode,
  GameSettings,
  GameState,
  HudSnapshot,
  LeaderboardEntry,
  LocationId,
  MultiplayerStatus,
  NameplateProjection,
  OutfitId,
  PartyInviteInfo,
  PartyState,
  PlayerDirectoryEntry,
  PlayType,
  RoomSummary,
  RunSnapshot,
  SquadSize,
} from './game/types';
import { VoiceChatManager } from './game/voiceChat';

const DEFAULT_LOC = getLocation('sunlit_citadel');

const INITIAL_HUD: HudSnapshot = {
  altitude: 0,
  peakAltitude: 0,
  summitAltitude: DEFAULT_LOC.summitAltitude,
  elapsedMs: 0,
  falls: 0,
  locationId: DEFAULT_LOC.id,
  locationName: DEFAULT_LOC.name,
  zoneId: DEFAULT_LOC.zones[0].id,
  zoneName: DEFAULT_LOC.zones[0].name,
  zoneAccent: DEFAULT_LOC.zones[0].accentHex,
  checkpointIndex: 0,
  totalCheckpoints: DEFAULT_LOC.platforms.filter((p) => p.kind === 'checkpoint').length,
  dashCooldownRatio: 0,
  dashAvailable: true,
  sprintActive: false,
  grounded: true,
  mode: 'assisted',
  speed: 0,
  toast: null,
};

const INITIAL_MP: MultiplayerStatus = {
  connected: false,
  connecting: true,
  roomCode: DEFAULT_LOC.defaultRoom,
  playerId: null,
  playerColor: '#e8bf68',
  onlineCount: 0,
  players: [],
  error: null,
};

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0
  );
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SkyboundEngine | null>(null);
  const mpRef = useRef<MultiplayerClient | null>(null);
  const voiceRef = useRef<VoiceChatManager | null>(null);
  const railDotRef = useRef<HTMLDivElement | null>(null);
  const railPeakRef = useRef<HTMLDivElement | null>(null);
  const railFillRef = useRef<HTMLDivElement | null>(null);
  const nameplatesContainerRef = useRef<HTMLDivElement | null>(null);
  const plateElsRef = useRef<Map<string, HTMLDivElement>>(new Map());

  const [isLoading, setIsLoading] = useState<boolean>(() => {
    try {
      return new URLSearchParams(window.location.search).get('autostart') !== '1';
    } catch {
      return true;
    }
  });
  const [gameState, setGameState] = useState<GameState>('title');
  const [mode, setMode] = useState<GameMode>('assisted');
  const [playType, setPlayType] = useState<PlayType>('multiplayer');
  const [squadSize, setSquadSize] = useState<SquadSize>(1);
  const [outfitId, setOutfitId] = useState<OutfitId>(() => loadSavedOutfit());
  const [settings, setSettings] = useState<GameSettings>(() => loadSavedSettings());
  const [locationId, setLocationId] = useState<LocationId>('sunlit_citadel');
  const [roomInput, setRoomInput] = useState<string>(DEFAULT_LOC.defaultRoom);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [mpStatus, setMpStatus] = useState<MultiplayerStatus>(INITIAL_MP);
  const [copyToast, setCopyToast] = useState<string | null>(null);

  // Social, Party & Voice states
  const [friends, setFriends] = useState<FriendInfo[]>([]);
  const [friendRequests, setFriendRequests] = useState<FriendRequestInfo[]>([]);
  const [directory, setDirectory] = useState<PlayerDirectoryEntry[]>([]);
  const [party, setParty] = useState<PartyState | null>(null);
  const [incomingPartyInvite, setIncomingPartyInvite] = useState<PartyInviteInfo | null>(null);
  const [micOn, setMicOn] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);
  const [isTouchDevice] = useState<boolean>(() => detectTouchDevice());
  const [touchEnabled, setTouchEnabled] = useState<boolean>(
    () => detectTouchDevice() || loadSavedSettings().showTouchOnDesktop,
  );
  const [isSmallPortrait, setIsSmallPortrait] = useState(false);

  const [localEntries, setLocalEntries] = useState<LeaderboardEntry[]>(() => loadLeaderboard());
  const [serverEntries, setServerEntries] = useState<LeaderboardEntry[]>([]);
  const [callsign, setCallsign] = useState<string>(() => loadCallsign());
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [victoryRun, setVictoryRun] = useState<RunSnapshot | null>(null);
  const [savedPeakRunId, setSavedPeakRunId] = useState<string | null>(null);

  const callsignRef = useRef(callsign);
  const outfitIdRef = useRef(outfitId);
  const settingsRef = useRef(settings);
  const localEntriesRef = useRef(localEntries);
  const locationIdRef = useRef(locationId);
  const modeRef = useRef(mode);
  const mpStatusRef = useRef(mpStatus);
  const partyRef = useRef(party);
  callsignRef.current = callsign;
  outfitIdRef.current = outfitId;
  settingsRef.current = settings;
  localEntriesRef.current = localEntries;
  locationIdRef.current = locationId;
  modeRef.current = mode;
  mpStatusRef.current = mpStatus;
  partyRef.current = party;

  const handleRailUpdate = useCallback((altRatio: number, peakRatio: number) => {
    const pct = `${(altRatio * 100).toFixed(2)}%`;
    const peakPct = `${(peakRatio * 100).toFixed(2)}%`;
    if (railDotRef.current) railDotRef.current.style.bottom = pct;
    if (railFillRef.current) railFillRef.current.style.height = pct;
    if (railPeakRef.current) railPeakRef.current.style.bottom = peakPct;
  }, []);

  // Direct-DOM projection update for overhead remote player nameplates (zero React re-renders!)
  const handleNameplatesUpdate = useCallback((plates: NameplateProjection[]) => {
    const container = nameplatesContainerRef.current;
    if (!container) return;
    const map = plateElsRef.current;
    const seen = new Set<string>();

    for (let i = 0; i < plates.length; i++) {
      const p = plates[i];
      seen.add(p.id);
      let el = map.get(p.id);
      if (!el) {
        el = document.createElement('div');
        el.className =
          'absolute left-0 top-0 flex items-center gap-1.5 rounded px-2 py-0.5 text-[10px] font-bold tracking-wide text-[#faf7f0] whitespace-nowrap';
        el.style.background = 'rgba(10, 18, 30, 0.72)';
        el.style.border = `1px solid ${p.color}`;
        el.style.willChange = 'transform, opacity';

        const dot = document.createElement('span');
        dot.className = 'h-1.5 w-1.5 rounded-full';
        dot.style.background = p.color;
        dot.dataset.role = 'dot';

        const label = document.createElement('span');
        label.dataset.role = 'label';

        el.appendChild(dot);
        el.appendChild(label);
        container.appendChild(el);
        map.set(p.id, el);
      }

      const labelEl = el.querySelector('[data-role="label"]') as HTMLSpanElement | null;
      if (labelEl) {
        labelEl.textContent = `${p.name} · ${p.altitude}m`;
      }
      if (!p.visible) {
        el.style.opacity = '0';
      } else {
        el.style.opacity = p.opacity.toFixed(2);
        el.style.transform = `translate3d(${Math.round(p.x)}px, ${Math.round(p.y)}px, 0) translate(-50%, -100%)`;
      }
    }

    for (const [id, el] of map.entries()) {
      if (!seen.has(id)) {
        el.remove();
        map.delete(id);
      }
    }
  }, []);

  const handleVictory = useCallback(
    (data: {
      locationId: LocationId;
      elapsedMs: number;
      falls: number;
      altitude: number;
      mode: GameMode;
    }) => {
      const entry = createEntry({
        name: callsignRef.current,
        locationId: data.locationId,
        mode: data.mode,
        altitude: data.altitude,
        summitReached: true,
        elapsedMs: data.elapsedMs,
        falls: data.falls,
      });
      const ranked = insertAndRankEntry(localEntriesRef.current, entry);
      setLocalEntries(ranked.entries);
      saveLeaderboard(ranked.entries);

      mpRef.current?.sendRecord({
        entryId: entry.id,
        name: entry.name,
        locationId: entry.locationId,
        mode: entry.mode,
        altitude: entry.altitude,
        summitReached: true,
        elapsedMs: entry.elapsedMs,
        falls: entry.falls,
      });

      setVictoryRun({
        locationId: data.locationId,
        mode: data.mode,
        altitude: data.altitude,
        summitReached: true,
        elapsedMs: data.elapsedMs,
        falls: data.falls,
        isNewBest: ranked.isNewBest,
        rank: ranked.rank,
        entryId: entry.id,
      });
      setGameState('victory');
    },
    [],
  );

  // Mount Three.js engine & real-time WebSocket multiplayer client once
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const mp = new MultiplayerClient({
      onStatus: (status) => {
        setMpStatus(status);
        voiceRef.current?.setLocalId(status.playerId);
      },
      onRemotePlayers: (players) => {
        engineRef.current?.setRemotePlayers(players);
        const peerSet = new Set<string>(players.map((p) => p.id));
        partyRef.current?.members.forEach((m) => peerSet.add(m.id));
        voiceRef.current?.syncPeers(Array.from(peerSet));
      },
      onServerLeaderboard: (entries) => setServerEntries(entries),
      onRoomLocationSync: (loc, code) => {
        setLocationId(loc);
        setRoomInput(code);
        engineRef.current?.setLocation(loc);
      },
      onSocialSync: (data) => {
        setFriends(data.friends);
        setFriendRequests(data.requests);
        setDirectory(data.directory);
      },
      onPartyUpdate: (nextParty) => {
        setParty(nextParty);
        if (nextParty) {
          setSquadSize(nextParty.maxSize);
          setPlayType('multiplayer');
        }
        const peerSet = new Set<string>(mpStatusRef.current.players.map((p) => p.id));
        nextParty?.members.forEach((m) => peerSet.add(m.id));
        voiceRef.current?.syncPeers(Array.from(peerSet));
      },
      onPartyInvite: (invite) => setIncomingPartyInvite(invite),
      onPartyStarted: ({ roomCode: pRoom, locationId: pLoc, mode: pMode }) => {
        setIncomingPartyInvite(null);
        setShowLeaderboard(false);
        setVictoryRun(null);
        setSavedPeakRunId(null);
        setLocationId(pLoc);
        setMode(pMode);
        setRoomInput(pRoom);
        mp.joinRoom(pRoom, pLoc, callsignRef.current, outfitIdRef.current);
        engineRef.current?.startNewRun(pMode, pLoc);
        setGameState('playing');
      },
      onVoiceSignal: (fromId, payload) => {
        void voiceRef.current?.handleSignal(fromId, payload);
      },
    });
    mpRef.current = mp;

    const voice = new VoiceChatManager({
      sendSignal: (targetId, payload) => mp.sendVoiceSignal(targetId, payload),
      onStatusChange: (vs) => {
        setMicOn(vs.micOn);
        setSpeaking(vs.speaking);
        setVoiceError(vs.error);
      },
    });
    voiceRef.current = voice;

    const engine = new SkyboundEngine(el, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onRailUpdate: handleRailUpdate,
      onVictory: handleVictory,
      onPauseRequest: () => {
        setGameState((curr) => {
          if (curr === 'playing') {
            engine.setGameState('paused');
            return 'paused';
          }
          if (curr === 'paused') {
            engine.setGameState('playing');
            return 'playing';
          }
          return curr;
        });
      },
      onMuteChange: (m) => setMuted(m),
      onNameplatesUpdate: handleNameplatesUpdate,
      onLocalStateEmit: (state) => mp.sendPlayerState(state),
    });
    engineRef.current = engine;
    engine.setLocalOutfit(outfitIdRef.current);
    engine.applySettings(settingsRef.current);

    // Connect immediately to default room + honor ?room= / ?loc= / ?autostart=1
    const params = new URLSearchParams(window.location.search);
    const paramLoc = params.get('loc');
    const initialLoc: LocationId =
      paramLoc === 'volcanic_forge' || paramLoc === 'aurora_glacier' || paramLoc === 'sunlit_citadel'
        ? paramLoc
        : 'sunlit_citadel';
    const initialLocDef = getLocation(initialLoc);
    const paramRoom = params.get('room');
    const initialRoom = paramRoom ? sanitizeRoomCode(paramRoom, initialLocDef.defaultRoom) : initialLocDef.defaultRoom;

    if (initialLoc !== 'sunlit_citadel') {
      setLocationId(initialLoc);
      engine.setLocation(initialLoc);
    }
    setRoomInput(initialRoom);
    mp.connect(initialRoom, initialLoc, callsignRef.current, outfitIdRef.current);

    if (params.get('autostart') === '1') {
      engine.startNewRun('assisted', initialLoc);
      setGameState('playing');
      setIsLoading(false);
    } else {
      document.body.dataset.state = 'title';
    }

    return () => {
      voice.dispose();
      voiceRef.current = null;
      mp.dispose();
      mpRef.current = null;
      engine.dispose();
      engineRef.current = null;
      plateElsRef.current.clear();
    };
  }, [handleRailUpdate, handleVictory, handleNameplatesUpdate]);

  // Poll live room player counts while on title screen & load initial global leaderboard
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      const [roomList, board] = await Promise.all([
        fetchRoomSummaries(),
        fetchServerLeaderboard('all', 'all'),
      ]);
      if (!active) return;
      if (roomList.length > 0) setRooms(roomList);
      if (board.length > 0) setServerEntries(board);
    };
    refresh();
    const id = window.setInterval(refresh, 5000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, []);

  // Monitor landscape orientation for touch devices
  useEffect(() => {
    const check = () => {
      setIsSmallPortrait(window.innerWidth < window.innerHeight && window.innerWidth < 768);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const handleLocationChange = useCallback((nextLoc: LocationId) => {
    const def = getLocation(nextLoc);
    setLocationId(nextLoc);
    setRoomInput(def.defaultRoom);
    engineRef.current?.setLocation(nextLoc);
    mpRef.current?.joinRoom(def.defaultRoom, nextLoc, callsignRef.current);
  }, []);

  const handleJoinRoom = useCallback(() => {
    const code = sanitizeRoomCode(roomInput, getLocation(locationIdRef.current).defaultRoom);
    setRoomInput(code);
    mpRef.current?.joinRoom(code, locationIdRef.current, callsignRef.current);
  }, [roomInput]);

  const handleCopyRoom = useCallback(async () => {
    const code = mpStatus.roomCode;
    const shareUrl = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(code)}&loc=${encodeURIComponent(locationIdRef.current)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopyToast(`Room ${code} link copied`);
    } catch {
      setCopyToast(`Room Code: ${code}`);
    }
    window.setTimeout(() => setCopyToast(null), 2200);
  }, [mpStatus.roomCode]);

  const handleOutfitChange = useCallback((nextOutfit: OutfitId) => {
    setOutfitId(nextOutfit);
    saveOutfit(nextOutfit);
    engineRef.current?.setLocalOutfit(nextOutfit);
    mpRef.current?.setOutfit(nextOutfit);
  }, []);

  const handleSettingsChange = useCallback(
    (next: GameSettings) => {
      setSettings(next);
      saveSettings(next);
      engineRef.current?.applySettings(next);
      setTouchEnabled(isTouchDevice || next.showTouchOnDesktop);
    },
    [isTouchDevice],
  );

  const handleToggleMic = useCallback(() => {
    const peerSet = new Set<string>(mpStatusRef.current.players.map((p) => p.id));
    partyRef.current?.members.forEach((m) => peerSet.add(m.id));
    const wasOn = voiceRef.current?.isMicOn() ?? false;
    void voiceRef.current?.toggleMic(Array.from(peerSet)).then((nowOn) => {
      if (nowOn && !wasOn) {
        setCopyToast('Mic ON');
        window.setTimeout(() => setCopyToast(null), 1600);
      } else if (!nowOn && wasOn) {
        setCopyToast('Mic OFF');
        window.setTimeout(() => setCopyToast(null), 1600);
      } else {
        setCopyToast(voiceRef.current?.getLastError() || 'Mic permission blocked — browser settings mein Allow karein');
        window.setTimeout(() => setCopyToast(null), 3800);
      }
    });
  }, []);

  const handleRefreshDirectory = useCallback((search: string) => {
    mpRef.current?.refreshSocial();
    const myId = mpRef.current?.getClientId() ?? '';
    void fetchPlayersDirectory(myId, search, 20).then((list) => {
      if (list.length > 0) setDirectory(list);
    });
  }, []);

  const handlePlayTypeChange = useCallback((pt: PlayType) => {
    setPlayType(pt);
    if (pt === 'solo') {
      setSquadSize(1);
      if (partyRef.current) mpRef.current?.leaveParty();
    }
  }, []);

  const handleSquadSizeChange = useCallback((size: SquadSize) => {
    setSquadSize(size);
    if (partyRef.current) {
      mpRef.current?.configureParty(size, locationIdRef.current, modeRef.current);
    } else if (size > 1) {
      mpRef.current?.createParty(size, locationIdRef.current, modeRef.current);
    }
  }, []);

  const handleInviteToParty = useCallback(
    (targetId: string) => {
      const targetSize: SquadSize = squadSize > 1 ? squadSize : 2;
      if (squadSize === 1) setSquadSize(2);
      setPlayType('multiplayer');
      mpRef.current?.inviteToParty(targetId, targetSize);
      setCopyToast('Squad invite sent');
      window.setTimeout(() => setCopyToast(null), 1800);
    },
    [squadSize],
  );

  const handleStart = useCallback(() => {
    setShowLeaderboard(false);
    setVictoryRun(null);
    setSavedPeakRunId(null);

    if (playType === 'multiplayer' && partyRef.current && partyRef.current.members.length > 1) {
      mpRef.current?.startPartyMatch(locationIdRef.current, mode);
      return;
    }

    if (playType === 'solo') {
      const soloRoom = `SOLO${Math.floor(1000 + Math.random() * 9000)}`;
      setRoomInput(soloRoom);
      mpRef.current?.joinRoom(soloRoom, locationIdRef.current, callsignRef.current, outfitIdRef.current);
    }

    engineRef.current?.startNewRun(mode, locationIdRef.current);
    setGameState('playing');
  }, [mode, playType]);

  // Title keyboard handshake (Enter starts after loading)
  useEffect(() => {
    if (isLoading || gameState !== 'title' || showLeaderboard) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Enter') {
        e.preventDefault();
        handleStart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isLoading, gameState, showLeaderboard, handleStart]);

  // Esc closes leaderboard modal or toggles resume when paused
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && showLeaderboard) {
        setShowLeaderboard(false);
      } else if ((e.code === 'Escape' || e.code === 'KeyP') && gameState === 'paused' && !showLeaderboard) {
        engineRef.current?.setGameState('playing');
        setGameState('playing');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showLeaderboard, gameState]);

  const handleModeChange = (next: GameMode) => {
    setMode(next);
    engineRef.current?.setMode(next);
  };

  const handleResume = () => {
    engineRef.current?.setGameState('playing');
    setGameState('playing');
  };

  const handleRestart = () => {
    setShowLeaderboard(false);
    setVictoryRun(null);
    setSavedPeakRunId(null);
    engineRef.current?.restartRun(mode);
    setGameState('playing');
  };

  const handleTitle = () => {
    setShowLeaderboard(false);
    setVictoryRun(null);
    setSavedPeakRunId(null);
    engineRef.current?.setGameState('title');
    setGameState('title');
  };

  const handleCallsignChange = (raw: string) => {
    setCallsign(raw);
    const saved = saveCallsign(raw);
    mpRef.current?.rename(saved);
    if (victoryRun?.entryId) {
      const updated = updateEntryName(localEntriesRef.current, victoryRun.entryId, saved);
      setLocalEntries(updated);
      saveLeaderboard(updated);
    }
  };

  const handleSavePeakToBoard = () => {
    const entry = createEntry({
      name: callsignRef.current,
      locationId: hud.locationId,
      mode: hud.mode,
      altitude: hud.peakAltitude,
      summitReached: false,
      elapsedMs: hud.elapsedMs,
      falls: hud.falls,
    });
    const ranked = insertAndRankEntry(localEntriesRef.current, entry);
    setLocalEntries(ranked.entries);
    saveLeaderboard(ranked.entries);
    mpRef.current?.sendRecord({
      entryId: entry.id,
      name: entry.name,
      locationId: entry.locationId,
      mode: entry.mode,
      altitude: entry.altitude,
      summitReached: false,
      elapsedMs: entry.elapsedMs,
      falls: entry.falls,
    });
    setSavedPeakRunId(entry.id);
    setShowLeaderboard(true);
  };

  const handleClearLocalBoard = () => {
    setLocalEntries([]);
    saveLeaderboard([]);
  };

  const handleLoadingDone = useCallback(() => setIsLoading(false), []);

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#132238]">
      {/* Isolated WebGL Canvas Mount — never unmounts on HUD state updates */}
      <div
        ref={mountRef}
        data-testid="game-canvas-container"
        className="fixed inset-0 z-0 h-full w-full"
      />

      {copyToast && (
        <div className="pointer-events-none fixed left-1/2 top-4 z-50 max-w-[90vw] -translate-x-1/2 rounded-lg bg-[#0f1826]/92 px-3.5 py-1.5 text-center text-xs font-semibold text-[#5eead4] border border-[#5eead4]/40">
          {copyToast}
        </div>
      )}

      {/* Portrait hint banner only on small narrow portrait phones */}
      {isSmallPortrait && gameState === 'playing' && (
        <div className="pointer-events-none fixed left-1/2 top-20 z-30 flex -translate-x-1/2 items-center gap-2 rounded-lg bg-[#0f1826]/92 px-3.5 py-2 text-xs font-medium text-[#f2ce7e] border border-[#e2c892]/40">
          <Smartphone className="h-4 w-4 rotate-90" />
          Rotate to landscape for best parkour control
        </div>
      )}

      {isLoading && <LoadingScreen onDone={handleLoadingDone} />}

      {!isLoading && gameState === 'title' && (
        <LobbyMenu
          callsign={callsign}
          outfitId={outfitId}
          mode={mode}
          playType={playType}
          squadSize={squadSize}
          locationId={locationId}
          roomCode={roomInput}
          rooms={rooms}
          onlineCount={mpStatus.onlineCount}
          connected={mpStatus.connected}
          playerId={mpStatus.playerId}
          settings={settings}
          micOn={micOn}
          speaking={speaking}
          voiceError={voiceError}
          friends={friends}
          requests={friendRequests}
          directory={directory}
          party={party}
          incomingPartyInvite={incomingPartyInvite}
          onCallsignChange={handleCallsignChange}
          onOutfitChange={handleOutfitChange}
          onModeChange={handleModeChange}
          onPlayTypeChange={handlePlayTypeChange}
          onSquadSizeChange={handleSquadSizeChange}
          onLocationChange={handleLocationChange}
          onRoomCodeChange={setRoomInput}
          onJoinRoom={handleJoinRoom}
          onSettingsChange={handleSettingsChange}
          onToggleMic={handleToggleMic}
          onOpenLeaderboard={() => {
            fetchServerLeaderboard('all', 'all').then((list) => setServerEntries(list));
            setShowLeaderboard(true);
          }}
          onRefreshDirectory={handleRefreshDirectory}
          onSendFriendRequest={(targetId) => mpRef.current?.sendFriendRequest(targetId)}
          onAcceptFriendRequest={(reqId) => mpRef.current?.acceptFriendRequest(reqId)}
          onDeclineFriendRequest={(reqId) => mpRef.current?.declineFriendRequest(reqId)}
          onRemoveFriend={(fid) => mpRef.current?.removeFriend(fid)}
          onInviteToParty={handleInviteToParty}
          onAcceptPartyInvite={(pid) => {
            mpRef.current?.acceptPartyInvite(pid);
            setIncomingPartyInvite(null);
          }}
          onDismissPartyInvite={() => setIncomingPartyInvite(null)}
          onLeaveParty={() => mpRef.current?.leaveParty()}
          onTogglePartyReady={() => {
            const self = party?.members.find((m) => m.id === mpStatus.playerId);
            mpRef.current?.setPartyReady(!self?.ready);
          }}
          onKickFromParty={(tid) => mpRef.current?.kickFromParty(tid)}
          onStart={handleStart}
        />
      )}

      {gameState === 'playing' && (
        <>
          <GameHud
            hud={hud}
            muted={muted}
            micOn={micOn}
            speaking={speaking}
            touchEnabled={touchEnabled}
            mpStatus={mpStatus}
            callsign={callsign}
            nameplatesContainerRef={nameplatesContainerRef}
            railDotRef={railDotRef}
            railPeakRef={railPeakRef}
            railFillRef={railFillRef}
            onCopyRoom={handleCopyRoom}
            onToggleTouch={() => setTouchEnabled((v) => !v)}
            onToggleMic={handleToggleMic}
            onToggleMute={() => engineRef.current?.toggleMute()}
            onCheckpointReturn={() => engineRef.current?.returnToCheckpoint()}
            onRestart={handleRestart}
            onPause={() => {
              engineRef.current?.setGameState('paused');
              setGameState('paused');
            }}
          />
          {touchEnabled && engineRef.current && (
            <TouchControls
              touchInput={engineRef.current.touchInput}
              dashCooldownRatio={hud.dashCooldownRatio}
              dashAvailable={hud.dashAvailable}
              sprintActive={hud.sprintActive}
              onToggleSprint={(next) => engineRef.current?.setSprint(next)}
              onDash={() => engineRef.current?.triggerDash()}
              onUnlockAudio={() => engineRef.current?.unlockAudio()}
            />
          )}
        </>
      )}

      {gameState === 'paused' && !showLeaderboard && (
        <PauseModal
          hud={hud}
          canSaveProgress={hud.peakAltitude >= 2 && savedPeakRunId === null}
          onResume={handleResume}
          onRestart={handleRestart}
          onSaveAndRecord={handleSavePeakToBoard}
          onOpenLeaderboard={() => {
            fetchServerLeaderboard('all', 'all').then((list) => setServerEntries(list));
            setShowLeaderboard(true);
          }}
          onTitle={handleTitle}
        />
      )}

      {gameState === 'victory' && victoryRun && !showLeaderboard && (
        <VictoryModal
          run={victoryRun}
          callsign={callsign}
          onCallsignChange={handleCallsignChange}
          onPlayAgain={handleRestart}
          onOpenLeaderboard={() => {
            fetchServerLeaderboard('all', 'all').then((list) => setServerEntries(list));
            setShowLeaderboard(true);
          }}
          onTitle={handleTitle}
        />
      )}

      {showLeaderboard && (
        <LeaderboardModal
          localEntries={localEntries}
          serverEntries={serverEntries}
          callsign={callsign}
          onCallsignChange={handleCallsignChange}
          onClearLocal={handleClearLocalBoard}
          onClose={() => setShowLeaderboard(false)}
          initialFilter="all"
          initialLocation="all"
        />
      )}
    </main>
  );
}
