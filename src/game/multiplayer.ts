import { sanitizeCallsign, sanitizeRoomCode } from './leaderboard';
import type {
  GameMode,
  LeaderboardEntry,
  LocationId,
  MultiplayerStatus,
  RemotePlayerSnapshot,
  RoomSummary,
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

export interface MultiplayerCallbacks {
  onStatus: (status: MultiplayerStatus) => void;
  onRemotePlayers: (players: RemotePlayerSnapshot[]) => void;
  onServerLeaderboard: (entries: LeaderboardEntry[]) => void;
  onRoomLocationSync?: (locationId: LocationId, roomCode: string) => void;
}

export async function fetchRoomSummaries(): Promise<RoomSummary[]> {
  try {
    const res = await fetch('/api/rooms', { cache: 'no-store' });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.rooms) ? data.rooms : [];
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
    const res = await fetch(`/api/leaderboard?${q.toString()}`, { cache: 'no-store' });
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

  private roomCode = 'CITADEL';
  private locationId: LocationId = 'sunlit_citadel';
  private callsign = 'Sky Runner';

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

  public connect(roomCode: string, locationId: LocationId, callsign: string): void {
    this.destroyed = false;
    this.roomCode = sanitizeRoomCode(roomCode);
    this.locationId = locationId;
    this.callsign = sanitizeCallsign(callsign);

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.sendJoin();
      return;
    }
    if (this.ws && this.ws.readyState === WebSocket.CONNECTING) {
      return;
    }

    this.openSocket();
  }

  public joinRoom(roomCode: string, locationId: LocationId, callsign: string): void {
    this.roomCode = sanitizeRoomCode(roomCode);
    this.locationId = locationId;
    this.callsign = sanitizeCallsign(callsign);
    this.error = null;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.sendJoin();
    } else {
      this.connect(this.roomCode, this.locationId, this.callsign);
    }
  }

  public rename(callsign: string): void {
    this.callsign = sanitizeCallsign(callsign);
    this.send({ type: 'player:rename', name: this.callsign });
  }

  public sendPlayerState(state: OutgoingPlayerState, force = false): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.playerId) return;
    const now = performance.now();
    if (!force && now - this.lastSendAt < 64) return; // ~15.5 Hz throttle
    this.lastSendAt = now;
    this.send({
      type: 'player:state',
      ...state,
    });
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

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;

    let ws: WebSocket;
    try {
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
      roomCode: this.roomCode,
      locationId: this.locationId,
      name: this.callsign,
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
    const delay = Math.min(8000, 900 * Math.pow(1.6, this.reconnectAttempts));
    this.reconnectAttempts += 1;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.openSocket();
    }, delay);
  }
}
