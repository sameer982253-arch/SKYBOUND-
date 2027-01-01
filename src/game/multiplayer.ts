import { sanitizeCallsign, sanitizeRoomCode } from './leaderboard';
import { getOrCreatePersistentPlayerId } from './outfits';
import type {
  FriendInfo,
  FriendRequestInfo,
  GameMode,
  LeaderboardEntry,
  LocationId,
  MultiplayerStatus,
  OutfitId,
  PartyInviteInfo,
  PartyState,
  PlayerDirectoryEntry,
  RemotePlayerSnapshot,
  RoomSummary,
  SquadSize,
} from './types';

export interface OutgoingPlayerState {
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

export interface SocialSyncData {
  friends: FriendInfo[];
  requests: FriendRequestInfo[];
  directory: PlayerDirectoryEntry[];
}

export interface MultiplayerCallbacks {
  onStatus: (status: MultiplayerStatus) => void;
  onRemotePlayers: (players: RemotePlayerSnapshot[]) => void;
  onServerLeaderboard: (entries: LeaderboardEntry[]) => void;
  onRoomLocationSync?: (locationId: LocationId, roomCode: string) => void;
  onSocialSync?: (data: SocialSyncData) => void;
  onPartyUpdate?: (party: PartyState | null) => void;
  onPartyInvite?: (invite: PartyInviteInfo) => void;
  onPartyStarted?: (data: { roomCode: string; locationId: LocationId; mode: GameMode }) => void;
  onVoiceSignal?: (fromId: string, payload: Record<string, unknown>) => void;
}

function getBackendBaseUrl(): string {
  try {
    const raw = (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      ?.VITE_BACKEND_URL;
    if (typeof raw === 'string') {
      let cleaned = raw.trim().replace(/^['"]+|['"]+$/g, '').trim();
      if (cleaned.length > 0) {
        if (!/^https?:\/\//i.test(cleaned)) {
          cleaned = `https://${cleaned}`;
        }
        const parsed = new URL(cleaned);
        return parsed.origin;
      }
    }
  } catch {
    // Fallback to same-origin when env is invalid or unavailable
  }
  return '';
}

function resolveApiUrl(path: string): string {
  return `${getBackendBaseUrl()}${path}`;
}

function resolveWsUrl(): string {
  const base = getBackendBaseUrl();
  if (base) {
    const u = new URL(base);
    const protocol = u.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${u.host}/ws`;
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws`;
}

export async function fetchRoomSummaries(): Promise<RoomSummary[]> {
  try {
    const res = await fetch(resolveApiUrl('/api/rooms'), { cache: 'no-store' });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.rooms) ? data.rooms : [];
  } catch {
    return [];
  }
}

export async function fetchPlayersDirectory(
  excludeId: string,
  search = '',
  limit = 20,
): Promise<PlayerDirectoryEntry[]> {
  try {
    const q = new URLSearchParams({ exclude: excludeId, search, limit: String(limit) });
    const res = await fetch(resolveApiUrl(`/api/players?${q.toString()}`), { cache: 'no-store' });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.players) ? data.players : [];
  } catch {
    return [];
  }
}

export async function fetchServerLeaderboard(
  location: 'all' | LocationId = 'all',
  mode: 'all' | GameMode = 'all',
): Promise<LeaderboardEntry[]> {
  try {
    const q = new URLSearchParams({ location, mode });
    const res = await fetch(resolveApiUrl(`/api/leaderboard?${q.toString()}`), {
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.entries) ? data.entries : [];
  } catch {
    return [];
  }
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private cb: MultiplayerCallbacks;
  private destroyed = false;
  private reconnectTimer: number | null = null;
  private reconnectAttempts = 0;

  private clientId = getOrCreatePersistentPlayerId();
  private roomCode = 'CITADEL';
  private locationId: LocationId = 'sunlit_citadel';
  private callsign = 'Sky Runner';
  private outfitId: OutfitId = 'sky_nomad';

  private playerId: string | null = null;
  private playerColor = '#f0b44c';
  private connected = false;
  private connecting = false;
  private error: string | null = null;

  private playersMap = new Map<string, RemotePlayerSnapshot>();
  private lastSendAt = 0;

  constructor(callbacks: MultiplayerCallbacks) {
    this.cb = callbacks;
  }

  public getClientId(): string {
    return this.clientId;
  }

  public connect(
    roomCode: string,
    locationId: LocationId,
    callsign: string,
    outfitId: OutfitId = 'sky_nomad',
  ): void {
    this.destroyed = false;
    this.roomCode = sanitizeRoomCode(roomCode);
    this.locationId = locationId;
    this.callsign = sanitizeCallsign(callsign);
    this.outfitId = outfitId;

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.sendJoin();
      return;
    }
    if (this.ws && this.ws.readyState === WebSocket.CONNECTING) return;
    this.openSocket();
  }

  public joinRoom(
    roomCode: string,
    locationId: LocationId,
    callsign: string,
    outfitId?: OutfitId,
  ): void {
    this.roomCode = sanitizeRoomCode(roomCode);
    this.locationId = locationId;
    this.callsign = sanitizeCallsign(callsign);
    if (outfitId) this.outfitId = outfitId;
    this.error = null;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.sendJoin();
    } else {
      this.connect(this.roomCode, this.locationId, this.callsign, this.outfitId);
    }
  }

  public rename(callsign: string): void {
    this.callsign = sanitizeCallsign(callsign);
    this.send({ type: 'player:rename', name: this.callsign });
  }

  public setOutfit(outfitId: OutfitId): void {
    this.outfitId = outfitId;
    this.send({ type: 'player:outfit', outfitId });
  }

  public refreshSocial(): void {
    this.send({ type: 'social:refresh' });
  }

  public sendFriendRequest(targetId: string): void {
    this.send({ type: 'friend:send', targetId });
  }

  public acceptFriendRequest(requestId: string): void {
    this.send({ type: 'friend:accept', requestId });
  }

  public declineFriendRequest(requestId: string): void {
    this.send({ type: 'friend:decline', requestId });
  }

  public removeFriend(friendId: string): void {
    this.send({ type: 'friend:remove', friendId });
  }

  public createParty(maxSize: SquadSize, locationId: LocationId, mode: GameMode): void {
    this.send({ type: 'party:create', maxSize, locationId, mode });
  }

  public configureParty(maxSize: SquadSize, locationId: LocationId, mode: GameMode): void {
    this.send({ type: 'party:config', maxSize, locationId, mode });
  }

  public inviteToParty(targetId: string, maxSize: SquadSize): void {
    this.send({ type: 'party:invite', targetId, maxSize });
  }

  public acceptPartyInvite(partyId: string): void {
    this.send({ type: 'party:accept', partyId });
  }

  public leaveParty(): void {
    this.send({ type: 'party:leave' });
  }

  public setPartyReady(ready: boolean): void {
    this.send({ type: 'party:ready', ready });
  }

  public kickFromParty(targetId: string): void {
    this.send({ type: 'party:kick', targetId });
  }

  public startPartyMatch(locationId: LocationId, mode: GameMode): void {
    this.send({ type: 'party:start', locationId, mode });
  }

  public sendVoiceSignal(targetId: string, payload: Record<string, unknown>): void {
    this.send({ type: 'voice:signal', targetId, payload });
  }

  public sendPlayerState(state: OutgoingPlayerState, force = false): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.playerId) return;
    const now = performance.now();
    if (!force && now - this.lastSendAt < 64) return;
    this.lastSendAt = now;
    this.send({ type: 'player:state', ...state });
  }

  public sendRecord(params: {
    entryId: string;
    name: string;
    locationId: LocationId;
    mode: GameMode;
    altitude: number;
    summitReached: boolean;
    elapsedMs: number;
    falls: number;
  }): void {
    this.send({
      type: 'player:record',
      ...params,
      name: sanitizeCallsign(params.name),
    });
  }

  public dispose(): void {
    this.destroyed = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.onopen = null;
      this.ws.onmessage = null;
      this.ws.onclose = null;
      this.ws.onerror = null;
      try {
        this.ws.close();
      } catch {
        // ignore close error
      }
      this.ws = null;
    }
    this.playersMap.clear();
  }

  private openSocket(): void {
    if (this.destroyed) return;
    this.connecting = true;
    this.error = null;
    this.emitStatus();

    const remoteBase = getBackendBaseUrl();
    if (remoteBase && this.reconnectAttempts === 0) {
      // Wake up sleeping Render free-tier servers in parallel with first socket attempt
      void fetch(`${remoteBase}/api/health`, { cache: 'no-store' }).catch(() => {});
    }

    let ws: WebSocket;
    try {
      const url = resolveWsUrl();
      ws = new WebSocket(url);
    } catch {
      this.connecting = false;
      this.error = 'Unable to connect to live server.';
      this.emitStatus();
      this.scheduleReconnect();
      return;
    }
    this.ws = ws;

    ws.onopen = () => {
      if (this.destroyed) return;
      this.connected = true;
      this.connecting = false;
      this.reconnectAttempts = 0;
      this.error = null;
      this.sendJoin();
    };

    ws.onmessage = (event) => {
      if (this.destroyed) return;
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(event.data));
      } catch {
        return;
      }
      this.handleMessage(msg);
    };

    ws.onerror = () => {
      if (this.destroyed) return;
      this.error = 'Live server connection interrupted.';
      this.emitStatus();
    };

    ws.onclose = () => {
      if (this.destroyed) return;
      this.connected = false;
      this.connecting = false;
      this.playerId = null;
      this.playersMap.clear();
      this.cb.onRemotePlayers([]);
      this.emitStatus();
      this.scheduleReconnect();
    };
  }

  private sendJoin(): void {
    this.send({
      type: 'room:join',
      clientId: this.clientId,
      roomCode: this.roomCode,
      locationId: this.locationId,
      name: this.callsign,
      outfitId: this.outfitId,
    });
  }

  private send(payload: Record<string, unknown>): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    try {
      this.ws.send(JSON.stringify(payload));
    } catch {
      // ignore closed socket race
    }
  }

  private handleMessage(msg: Record<string, unknown>): void {
    const type = msg.type;
    if (type === 'error') {
      this.error = typeof msg.message === 'string' ? msg.message : 'Room error.';
      this.emitStatus();
      return;
    }

    if (type === 'room:init') {
      this.playerId = typeof msg.playerId === 'string' ? msg.playerId : null;
      this.playerColor = typeof msg.color === 'string' ? msg.color : '#f0b44c';
      if (typeof msg.roomCode === 'string') this.roomCode = msg.roomCode;
      if (typeof msg.locationId === 'string') {
        const loc = msg.locationId as LocationId;
        if (loc !== this.locationId) {
          this.locationId = loc;
          this.cb.onRoomLocationSync?.(loc, this.roomCode);
        }
      }
      this.playersMap.clear();
      if (Array.isArray(msg.players)) {
        for (const p of msg.players as RemotePlayerSnapshot[]) {
          if (p && p.id && p.id !== this.playerId) {
            this.playersMap.set(p.id, p);
          }
        }
      }
      if (Array.isArray(msg.leaderboard)) {
        this.cb.onServerLeaderboard(msg.leaderboard as LeaderboardEntry[]);
      }
      this.cb.onRemotePlayers(Array.from(this.playersMap.values()));
      this.emitStatus();
      return;
    }

    if (type === 'player:joined') {
      const p = msg.player as RemotePlayerSnapshot | undefined;
      if (p && p.id && p.id !== this.playerId) {
        this.playersMap.set(p.id, p);
        this.cb.onRemotePlayers(Array.from(this.playersMap.values()));
        this.emitStatus();
      }
      return;
    }

    if (type === 'player:left') {
      const leftId = typeof msg.id === 'string' ? msg.id : null;
      if (leftId && this.playersMap.delete(leftId)) {
        this.cb.onRemotePlayers(Array.from(this.playersMap.values()));
        this.emitStatus();
      }
      return;
    }

    if (type === 'players:state') {
      if (!Array.isArray(msg.players)) return;
      const seen = new Set<string>();
      for (const p of msg.players as RemotePlayerSnapshot[]) {
        if (!p || !p.id || p.id === this.playerId) continue;
        seen.add(p.id);
        this.playersMap.set(p.id, p);
      }
      for (const key of this.playersMap.keys()) {
        if (!seen.has(key)) this.playersMap.delete(key);
      }
      this.cb.onRemotePlayers(Array.from(this.playersMap.values()));
      this.emitStatus();
      return;
    }

    if (type === 'leaderboard:update') {
      if (Array.isArray(msg.entries)) {
        this.cb.onServerLeaderboard(msg.entries as LeaderboardEntry[]);
      }
      return;
    }

    if (type === 'social:sync') {
      this.cb.onSocialSync?.({
        friends: Array.isArray(msg.friends) ? (msg.friends as FriendInfo[]) : [],
        requests: Array.isArray(msg.requests) ? (msg.requests as FriendRequestInfo[]) : [],
        directory: Array.isArray(msg.directory) ? (msg.directory as PlayerDirectoryEntry[]) : [],
      });
      return;
    }

    if (type === 'party:update') {
      this.cb.onPartyUpdate?.((msg.party as PartyState | null) ?? null);
      return;
    }

    if (type === 'party:invite' && msg.invite) {
      this.cb.onPartyInvite?.(msg.invite as PartyInviteInfo);
      return;
    }

    if (type === 'party:started' && typeof msg.roomCode === 'string') {
      this.cb.onPartyStarted?.({
        roomCode: msg.roomCode,
        locationId: msg.locationId as LocationId,
        mode: msg.mode as GameMode,
      });
      return;
    }

    if (type === 'voice:signal' && typeof msg.fromId === 'string' && msg.payload) {
      this.cb.onVoiceSignal?.(msg.fromId, msg.payload as Record<string, unknown>);
    }
  }

  private emitStatus(): void {
    const remotes = Array.from(this.playersMap.values());
    this.cb.onStatus({
      connected: this.connected,
      connecting: this.connecting,
      roomCode: this.roomCode,
      playerId: this.playerId,
      playerColor: this.playerColor,
      onlineCount: this.connected ? remotes.length + 1 : 0,
      players: remotes,
      error: this.error,
    });
  }

  private scheduleReconnect(): void {
    if (this.destroyed || this.reconnectTimer !== null) return;
    const delay = Math.min(4000, 900 * Math.pow(1.45, this.reconnectAttempts));
    this.reconnectAttempts += 1;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.openSocket();
    }, delay);
  }
}
