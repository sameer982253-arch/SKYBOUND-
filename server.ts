import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import type { GameMode, LeaderboardEntry, LocationId, RemotePlayerSnapshot, RoomSummary } from './src/game/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';

const VALID_LOCATIONS = new Set<LocationId>(['sunlit_citadel', 'volcanic_forge', 'aurora_glacier']);
const LOCATION_SUMMIT: Record<LocationId, number> = {
  sunlit_citadel: 100,
  volcanic_forge: 85,
  aurora_glacier: 92,
};
const DEFAULT_ROOMS: Array<{ roomCode: string; locationId: LocationId }> = [
  { roomCode: 'CITADEL', locationId: 'sunlit_citadel' },
  { roomCode: 'EMBER', locationId: 'volcanic_forge' },
  { roomCode: 'FROST', locationId: 'aurora_glacier' },
];

const PLAYER_COLORS = [
  '#f0b44c',
  '#4cc9b0',
  '#ff6b6b',
  '#66b3ff',
  '#c78fff',
  '#f78c6b',
  '#7ae582',
  '#ffd166',
  '#ff85b3',
  '#5eead4',
];

const MAX_PLAYERS_PER_ROOM = 24;
const MAX_ROOMS = 64;
const MAX_LEADERBOARD = 100;
const BROADCAST_INTERVAL_MS = 55; // ~18 Hz

interface ServerPlayer {
  id: string;
  name: string;
  color: string;
  roomCode: string;
  locationId: LocationId;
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
  ws: WebSocket;
  isAlive: boolean;
  rateWindowStart: number;
  rateCount: number;
}

interface Room {
  code: string;
  locationId: LocationId;
  players: Map<string, ServerPlayer>;
  dirty: boolean;
  colorCursor: number;
}

const rooms = new Map<string, Room>();
let serverLeaderboard: LeaderboardEntry[] = [];
let playerCounter = 1;

function sanitizeCallsign(raw: unknown): string {
  if (typeof raw !== 'string') return 'Sky Runner';
  const cleaned = raw.replace(/[^\w\s-]/g, '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'Sky Runner';
  return cleaned.slice(0, 18);
}

function sanitizeRoomCode(raw: unknown, fallback = 'CITADEL'): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
  return cleaned.length >= 2 ? cleaned : fallback;
}

function sanitizeLocation(raw: unknown): LocationId {
  if (typeof raw === 'string' && VALID_LOCATIONS.has(raw as LocationId)) {
    return raw as LocationId;
  }
  return 'sunlit_citadel';
}

function sanitizeMode(raw: unknown): GameMode {
  return raw === 'classic' ? 'classic' : 'assisted';
}

function clampFinite(raw: unknown, min: number, max: number, fallback = 0): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  if (raw < min) return min;
  if (raw > max) return max;
  return raw;
}

function compareEntries(a: LeaderboardEntry, b: LeaderboardEntry): number {
  if (a.summitReached !== b.summitReached) return a.summitReached ? -1 : 1;
  if (a.summitReached && b.summitReached) {
    if (a.elapsedMs !== b.elapsedMs) return a.elapsedMs - b.elapsedMs;
    return a.falls - b.falls;
  }
  if (a.altitude !== b.altitude) return b.altitude - a.altitude;
  if (a.falls !== b.falls) return a.falls - b.falls;
  return a.elapsedMs - b.elapsedMs;
}

function insertServerEntry(entry: LeaderboardEntry): LeaderboardEntry[] {
  const deduped = serverLeaderboard.filter((item) => item.id !== entry.id);
  serverLeaderboard = [...deduped, entry].sort(compareEntries).slice(0, MAX_LEADERBOARD);
  return serverLeaderboard;
}

function toSnapshot(p: ServerPlayer): RemotePlayerSnapshot {
  return {
    id: p.id,
    name: p.name,
    color: p.color,
    x: Math.round(p.x * 100) / 100,
    y: Math.round(p.y * 100) / 100,
    z: Math.round(p.z * 100) / 100,
    vx: Math.round(p.vx * 100) / 100,
    vy: Math.round(p.vy * 100) / 100,
    vz: Math.round(p.vz * 100) / 100,
    yaw: Math.round(p.yaw * 1000) / 1000,
    grounded: p.grounded,
    dashing: p.dashing,
    altitude: p.altitude,
    falls: p.falls,
    summitReached: p.summitReached,
  };
}

function getOrCreateRoom(code: string, locationId: LocationId): Room | null {
  const existing = rooms.get(code);
  if (existing) return existing;
  if (rooms.size >= MAX_ROOMS) return null;
  const room: Room = {
    code,
    locationId,
    players: new Map(),
    dirty: false,
    colorCursor: Math.floor(Math.random() * PLAYER_COLORS.length),
  };
  rooms.set(code, room);
  return room;
}

function safeSend(ws: WebSocket, payload: unknown): void {
  if (ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(payload));
  } catch {
    // ignore send error on closing socket
  }
}

function broadcastToRoom(room: Room, payload: unknown, excludeId?: string): void {
  const serialized = JSON.stringify(payload);
  for (const player of room.players.values()) {
    if (excludeId && player.id === excludeId) continue;
    if (player.ws.readyState === WebSocket.OPEN) {
      try {
        player.ws.send(serialized);
      } catch {
        // ignore transient write errors
      }
    }
  }
}

function removePlayerFromRoom(player: ServerPlayer | null): void {
  if (!player || !player.roomCode) return;
  const room = rooms.get(player.roomCode);
  if (!room) return;
  room.players.delete(player.id);
  broadcastToRoom(room, { type: 'player:left', id: player.id });
  room.dirty = true;
  if (room.players.size === 0 && !DEFAULT_ROOMS.some((d) => d.roomCode === room.code)) {
    rooms.delete(room.code);
  }
  player.roomCode = '';
}

function getRoomSummaries(): RoomSummary[] {
  const map = new Map<string, RoomSummary>();
  for (const def of DEFAULT_ROOMS) {
    map.set(def.roomCode, {
      roomCode: def.roomCode,
      locationId: def.locationId,
      playerCount: 0,
    });
  }
  for (const room of rooms.values()) {
    if (room.players.size > 0 || map.has(room.code)) {
      map.set(room.code, {
        roomCode: room.code,
        locationId: room.locationId,
        playerCount: room.players.size,
      });
    }
  }
  return Array.from(map.values());
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => {
    let totalPlayers = 0;
    for (const r of rooms.values()) totalPlayers += r.players.size;
    res.json({ ok: true, rooms: rooms.size, players: totalPlayers });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: getRoomSummaries() });
  });

  app.get('/api/leaderboard', (req, res) => {
    const locParam = typeof req.query.location === 'string' ? req.query.location : 'all';
    const modeParam = typeof req.query.mode === 'string' ? req.query.mode : 'all';

    const filtered = serverLeaderboard.filter((entry) => {
      const locOk = locParam === 'all' || entry.locationId === locParam;
      const modeOk = modeParam === 'all' || entry.mode === modeParam;
      return locOk && modeOk;
    });
    res.json({ entries: filtered.slice(0, 40) });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({
    server,
    path: '/ws',
    maxPayload: 4096,
  });

  wss.on('connection', (ws: WebSocket) => {
    const id = `p_${Date.now().toString(36)}_${(playerCounter++).toString(36)}`;
    let player: ServerPlayer | null = null;
    let rateWindowStart = Date.now();
    let rateCount = 0;

    ws.on('pong', () => {
      if (player) player.isAlive = true;
    });

    ws.on('message', (raw) => {
      const now = Date.now();
      if (now - rateWindowStart >= 1000) {
        rateWindowStart = now;
        rateCount = 0;
      }
      rateCount += 1;
      if (rateCount > 45) {
        return; // soft rate limit
      }

      let msg: Record<string, unknown>;
      try {
        const text = typeof raw === 'string' ? raw : raw.toString('utf8');
        const parsed = JSON.parse(text);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
        msg = parsed as Record<string, unknown>;
      } catch {
        return;
      }

      const type = msg.type;
      if (type === 'room:join') {
        const locationId = sanitizeLocation(msg.locationId);
        const fallbackRoom =
          DEFAULT_ROOMS.find((d) => d.locationId === locationId)?.roomCode ?? 'CITADEL';
        const roomCode = sanitizeRoomCode(msg.roomCode, fallbackRoom);
        const name = sanitizeCallsign(msg.name);

        if (player && player.roomCode === roomCode) {
          player.name = name;
          player.locationId = locationId;
          const sameRoom = rooms.get(roomCode);
          if (sameRoom) {
            sameRoom.dirty = true;
            broadcastToRoom(sameRoom, { type: 'player:joined', player: toSnapshot(player) }, id);
          }
          safeSend(ws, {
            type: 'room:init',
            playerId: id,
            color: player.color,
            roomCode,
            locationId: sameRoom?.locationId ?? locationId,
            players: sameRoom ? Array.from(sameRoom.players.values()).map(toSnapshot) : [],
            leaderboard: serverLeaderboard.slice(0, 40),
          });
          return;
        }

        removePlayerFromRoom(player);
        const room = getOrCreateRoom(roomCode, locationId);
        if (!room) {
          safeSend(ws, { type: 'error', message: 'Server room limit reached. Try again shortly.' });
          return;
        }
        if (room.players.size >= MAX_PLAYERS_PER_ROOM) {
          safeSend(ws, { type: 'error', message: 'That room is full (24/24). Pick another code.' });
          return;
        }

        // Default public room codes always bind to their canonical biome; custom rooms bind to creator's biome
        const defaultDef = DEFAULT_ROOMS.find((d) => d.roomCode === roomCode);
        const effectiveLocation = defaultDef ? defaultDef.locationId : room.players.size === 0 ? locationId : room.locationId;
        room.locationId = effectiveLocation;

        const color = PLAYER_COLORS[room.colorCursor % PLAYER_COLORS.length];
        room.colorCursor += 1;

        player = {
          id,
          name,
          color,
          roomCode: room.code,
          locationId: effectiveLocation,
          x: 0,
          y: 0,
          z: 4.5,
          vx: 0,
          vy: 0,
          vz: 0,
          yaw: 0,
          grounded: true,
          dashing: false,
          altitude: 0,
          falls: 0,
          summitReached: false,
          ws,
          isAlive: true,
          rateWindowStart: now,
          rateCount: 0,
        };
        room.players.set(id, player);
        room.dirty = true;

        safeSend(ws, {
          type: 'room:init',
          playerId: id,
          color,
          roomCode: room.code,
          locationId: effectiveLocation,
          players: Array.from(room.players.values()).map(toSnapshot),
          leaderboard: serverLeaderboard.slice(0, 40),
        });
        broadcastToRoom(room, { type: 'player:joined', player: toSnapshot(player) }, id);
        return;
      }

      if (!player) return;

      if (type === 'player:rename') {
        player.name = sanitizeCallsign(msg.name);
        const room = rooms.get(player.roomCode);
        if (room) {
          room.dirty = true;
          broadcastToRoom(room, { type: 'player:joined', player: toSnapshot(player) }, player.id);
        }
        return;
      }

      if (type === 'player:state') {
        const maxAlt = LOCATION_SUMMIT[player.locationId] ?? 100;
        player.x = clampFinite(msg.x, -120, 120, player.x);
        player.y = clampFinite(msg.y, -40, maxAlt + 30, player.y);
        player.z = clampFinite(msg.z, -120, 120, player.z);
        player.vx = clampFinite(msg.vx, -80, 80, 0);
        player.vy = clampFinite(msg.vy, -80, 80, 0);
        player.vz = clampFinite(msg.vz, -80, 80, 0);
        player.yaw = clampFinite(msg.yaw, -12, 12, player.yaw);
        player.grounded = Boolean(msg.grounded);
        player.dashing = Boolean(msg.dashing);
        player.altitude = Math.round(clampFinite(msg.altitude, 0, maxAlt, Math.max(0, player.y)));
        player.falls = Math.round(clampFinite(msg.falls, 0, 9999, player.falls));
        player.summitReached = Boolean(msg.summitReached);
        const room = rooms.get(player.roomCode);
        if (room) room.dirty = true;
        return;
      }

      if (type === 'player:record') {
        const locationId = sanitizeLocation(msg.locationId ?? player.locationId);
        const maxAlt = LOCATION_SUMMIT[locationId] ?? 100;
        const altitude = Math.round(clampFinite(msg.altitude, 0, maxAlt, 0));
        const elapsedMs = Math.round(clampFinite(msg.elapsedMs, 0, 86_400_000, 0));
        const falls = Math.round(clampFinite(msg.falls, 0, 9999, 0));
        const summitReached = Boolean(msg.summitReached) && altitude >= maxAlt - 1 && elapsedMs >= 4000;
        const mode = sanitizeMode(msg.mode);
        const entryId =
          typeof msg.entryId === 'string' && /^[a-zA-Z0-9_-]{4,48}$/.test(msg.entryId)
            ? msg.entryId
            : `srv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

        if (altitude < 5 && !summitReached) return;

        const entry: LeaderboardEntry = {
          id: entryId,
          name: sanitizeCallsign(msg.name ?? player.name),
          locationId,
          mode,
          altitude: summitReached ? maxAlt : altitude,
          summitReached,
          elapsedMs,
          falls,
          createdAt: new Date().toISOString(),
        };
        const updated = insertServerEntry(entry);
        const broadcastPayload = {
          type: 'leaderboard:update',
          entries: updated.slice(0, 40),
        };
        for (const r of rooms.values()) {
          broadcastToRoom(r, broadcastPayload);
        }
      }
    });

    ws.on('close', () => {
      removePlayerFromRoom(player);
      player = null;
    });

    ws.on('error', () => {
      removePlayerFromRoom(player);
      player = null;
    });
  });

  // Periodic state broadcast (~18Hz) for rooms with changes
  const stateTimer = setInterval(() => {
    for (const room of rooms.values()) {
      if (!room.dirty || room.players.size === 0) continue;
      room.dirty = false;
      const players = Array.from(room.players.values()).map(toSnapshot);
      broadcastToRoom(room, { type: 'players:state', players });
    }
  }, BROADCAST_INTERVAL_MS);

  // Heartbeat to purge disconnected sockets
  const pingTimer = setInterval(() => {
    for (const room of rooms.values()) {
      for (const player of room.players.values()) {
        if (!player.isAlive) {
          player.ws.terminate();
          removePlayerFromRoom(player);
          continue;
        }
        player.isAlive = false;
        player.ws.ping();
      }
    }
  }, 25000);

  wss.on('close', () => {
    clearInterval(stateTimer);
    clearInterval(pingTimer);
  });

  // Android TWA Digital Asset Links: removes Chrome URL bar when APK opens.
  // Supports ASSETLINKS_JSON env var (e.g. on Render) or public/.well-known/assetlinks.json.
  app.get('/.well-known/assetlinks.json', (_req, res) => {
    const envJson = process.env.ASSETLINKS_JSON?.trim();
    if (envJson) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.send(envJson);
      return;
    }
    const candidates = [
      path.resolve(__dirname, '.well-known', 'assetlinks.json'),
      path.resolve(__dirname, 'dist', '.well-known', 'assetlinks.json'),
      path.resolve(process.cwd(), 'public', '.well-known', 'assetlinks.json'),
    ];
    for (const filePath of candidates) {
      if (fs.existsSync(filePath)) {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(filePath);
        return;
      }
    }
    res.status(404).setHeader('Content-Type', 'application/json; charset=utf-8').send('[]');
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname);
    const publicDir = fs.existsSync(path.join(distDir, 'index.html'))
      ? distDir
      : path.resolve(__dirname, 'dist');
    app.use(express.static(publicDir));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(publicDir, 'index.html'));
    });
  }

  server.listen(PORT, HOST, () => {
    console.log(`Skybound multiplayer server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Skybound server:', err);
  process.exit(1);
});
