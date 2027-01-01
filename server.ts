import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import type {
  FriendInfo,
  FriendRequestInfo,
  GameMode,
  LeaderboardEntry,
  LocationId,
  OutfitId,
  PartyInviteInfo,
  PartyState,
  PlayerDirectoryEntry,
  RemotePlayerSnapshot,
  RoomSummary,
  SquadSize,
} from './src/game/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';

const VALID_LOCATIONS = new Set<LocationId>(['sunlit_citadel', 'volcanic_forge', 'aurora_glacier']);
const VALID_OUTFITS = new Set<OutfitId>([
  'sky_nomad',
  'crimson_ronin',
  'jade_ranger',
  'solar_paladin',
  'frost_valkyrie',
  'obsidian_phantom',
]);

const LOCATION_SUMMIT: Record<LocationId, number> = {
  sunlit_citadel: 600,
  volcanic_forge: 520,
  aurora_glacier: 560,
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

interface PlayerProfile {
  id: string; // persistent clientId when provided
  name: string;
  outfitId: OutfitId;
  color: string;
  bestAltitude: number;
  lastSeenAt: number;
  friends: Set<string>;
}

interface PendingFriendRequest {
  id: string;
  fromId: string;
  toId: string;
  createdAt: string;
}

interface Party {
  partyId: string;
  leaderId: string;
  maxSize: SquadSize;
  locationId: LocationId;
  mode: GameMode;
  roomCode: string;
  members: Map<string, { id: string; ready: boolean }>;
}

interface ServerPlayer {
  id: string;
  name: string;
  outfitId: OutfitId;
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
}

interface Room {
  code: string;
  locationId: LocationId;
  players: Map<string, ServerPlayer>;
  dirty: boolean;
  colorCursor: number;
}

const rooms = new Map<string, Room>();
const onlinePlayers = new Map<string, ServerPlayer>();
const profiles = new Map<string, PlayerProfile>();
const friendRequests = new Map<string, PendingFriendRequest>();
const parties = new Map<string, Party>();
const playerPartyMap = new Map<string, string>(); // playerId -> partyId

let serverLeaderboard: LeaderboardEntry[] = [];
let playerCounter = 1;
let partyCounter = 1;
let reqCounter = 1;

function sanitizeCallsign(raw: unknown): string {
  if (typeof raw !== 'string') return 'Sky Runner';
  const cleaned = raw.replace(/[^\w\s-]/g, '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'Sky Runner';
  return cleaned.slice(0, 18);
}

function sanitizeClientId(raw: unknown, fallback: string): string {
  if (typeof raw === 'string' && /^[a-zA-Z0-9_-]{8,40}$/.test(raw)) return raw;
  return fallback;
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

function sanitizeOutfit(raw: unknown): OutfitId {
  if (typeof raw === 'string' && VALID_OUTFITS.has(raw as OutfitId)) {
    return raw as OutfitId;
  }
  return 'sky_nomad';
}

function sanitizeMode(raw: unknown): GameMode {
  return raw === 'classic' ? 'classic' : 'assisted';
}

function sanitizeSquadSize(raw: unknown): SquadSize {
  if (raw === 2) return 2;
  if (raw === 4) return 4;
  return 1;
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

function ensureProfile(id: string, name: string, outfitId: OutfitId, color: string): PlayerProfile {
  let prof = profiles.get(id);
  if (!prof) {
    prof = {
      id,
      name,
      outfitId,
      color,
      bestAltitude: 0,
      lastSeenAt: Date.now(),
      friends: new Set<string>(),
    };
    profiles.set(id, prof);
  } else {
    prof.name = name;
    prof.outfitId = outfitId;
    prof.lastSeenAt = Date.now();
  }
  return prof;
}

function toSnapshot(p: ServerPlayer): RemotePlayerSnapshot {
  return {
    id: p.id,
    name: p.name,
    color: p.color,
    outfitId: p.outfitId,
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

function safeSend(ws: WebSocket, payload: unknown): void {
  if (ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(payload));
  } catch {
    // ignore closed write
  }
}

function sendToPlayer(playerId: string, payload: unknown): void {
  const p = onlinePlayers.get(playerId);
  if (p) safeSend(p.ws, payload);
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

function buildDirectoryFor(viewerId: string, search = '', limit = 20): PlayerDirectoryEntry[] {
  const viewerProf = profiles.get(viewerId);
  const q = search.trim().toLowerCase();
  const list: PlayerDirectoryEntry[] = [];

  for (const prof of profiles.values()) {
    if (prof.id === viewerId) continue;
    if (q && !prof.name.toLowerCase().includes(q) && !prof.id.toLowerCase().includes(q)) continue;

    const online = onlinePlayers.get(prof.id);
    let relation: PlayerDirectoryEntry['relation'] = 'none';
    if (viewerProf?.friends.has(prof.id)) {
      relation = 'friend';
    } else {
      for (const req of friendRequests.values()) {
        if (req.fromId === viewerId && req.toId === prof.id) {
          relation = 'outgoing';
          break;
        }
        if (req.fromId === prof.id && req.toId === viewerId) {
          relation = 'incoming';
          break;
        }
      }
    }

    list.push({
      id: prof.id,
      name: prof.name,
      outfitId: prof.outfitId,
      color: prof.color,
      online: Boolean(online),
      bestAltitude: prof.bestAltitude,
      roomCode: online?.roomCode || null,
      relation,
    });
  }

  list.sort((a, b) => {
    if (a.online !== b.online) return a.online ? -1 : 1;
    if (a.relation === 'friend' && b.relation !== 'friend') return -1;
    if (b.relation === 'friend' && a.relation !== 'friend') return 1;
    return b.bestAltitude - a.bestAltitude;
  });

  return list.slice(0, Math.max(1, Math.min(20, limit)));
}

function buildSocialPayload(playerId: string): {
  friends: FriendInfo[];
  requests: FriendRequestInfo[];
  directory: PlayerDirectoryEntry[];
} {
  const prof = profiles.get(playerId);
  const friends: FriendInfo[] = [];
  if (prof) {
    for (const fid of prof.friends) {
      const fprof = profiles.get(fid);
      if (!fprof) continue;
      const fonline = onlinePlayers.get(fid);
      friends.push({
        id: fid,
        name: fprof.name,
        outfitId: fprof.outfitId,
        color: fprof.color,
        online: Boolean(fonline),
        bestAltitude: fprof.bestAltitude,
        roomCode: fonline?.roomCode || null,
      });
    }
    friends.sort((a, b) => (a.online === b.online ? a.name.localeCompare(b.name) : a.online ? -1 : 1));
  }

  const requests: FriendRequestInfo[] = [];
  for (const req of friendRequests.values()) {
    if (req.toId !== playerId) continue;
    const fromProf = profiles.get(req.fromId);
    if (!fromProf) continue;
    requests.push({
      id: req.id,
      fromId: req.fromId,
      fromName: fromProf.name,
      fromOutfitId: fromProf.outfitId,
      fromColor: fromProf.color,
      createdAt: req.createdAt,
    });
  }

  return {
    friends,
    requests,
    directory: buildDirectoryFor(playerId, '', 20),
  };
}

function pushSocialSync(playerId: string): void {
  const payload = buildSocialPayload(playerId);
  sendToPlayer(playerId, { type: 'social:sync', ...payload });
}

function toPartyState(party: Party): PartyState {
  const members = Array.from(party.members.values()).map((m) => {
    const prof = profiles.get(m.id);
    const onl = onlinePlayers.get(m.id);
    return {
      id: m.id,
      name: prof?.name ?? onl?.name ?? 'Sky Runner',
      outfitId: prof?.outfitId ?? onl?.outfitId ?? 'sky_nomad',
      color: prof?.color ?? onl?.color ?? '#f0b44c',
      ready: m.ready || m.id === party.leaderId,
      isLeader: m.id === party.leaderId,
      online: Boolean(onl),
    };
  });
  return {
    partyId: party.partyId,
    leaderId: party.leaderId,
    maxSize: party.maxSize,
    locationId: party.locationId,
    mode: party.mode,
    roomCode: party.roomCode,
    members,
  };
}

function broadcastParty(party: Party): void {
  const state = toPartyState(party);
  for (const mid of party.members.keys()) {
    sendToPlayer(mid, { type: 'party:update', party: state });
  }
}

function leaveParty(playerId: string): void {
  const pid = playerPartyMap.get(playerId);
  if (!pid) return;
  playerPartyMap.delete(playerId);
  const party = parties.get(pid);
  if (!party) return;
  party.members.delete(playerId);
  sendToPlayer(playerId, { type: 'party:update', party: null });
  if (party.members.size === 0) {
    parties.delete(pid);
    return;
  }
  if (party.leaderId === playerId) {
    const nextLeader = party.members.keys().next().value;
    if (nextLeader) party.leaderId = nextLeader;
  }
  broadcastParty(party);
}

function generatePartyRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'SQ';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));
  app.use('/api', (req, res, next) => {
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : '*';
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    let totalPlayers = 0;
    for (const r of rooms.values()) totalPlayers += r.players.size;
    res.json({ ok: true, rooms: rooms.size, players: totalPlayers, profiles: profiles.size });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: getRoomSummaries() });
  });

  app.get('/api/players', (req, res) => {
    const exclude = typeof req.query.exclude === 'string' ? req.query.exclude : '';
    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const limitRaw = Number(req.query.limit ?? 20);
    const limit = Number.isFinite(limitRaw) ? Math.min(20, Math.max(1, limitRaw)) : 20;
    res.json({ players: buildDirectoryFor(exclude, search, limit) });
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
    maxPayload: 32768, // accommodates WebRTC SDP voice signaling packets cleanly
  });

  wss.on('connection', (ws: WebSocket) => {
    const fallbackId = `p_${Date.now().toString(36)}_${(playerCounter++).toString(36)}`;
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
      if (rateCount > 65) return;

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
        const id = sanitizeClientId(msg.clientId, player?.id ?? fallbackId);
        const locationId = sanitizeLocation(msg.locationId);
        const fallbackRoom =
          DEFAULT_ROOMS.find((d) => d.locationId === locationId)?.roomCode ?? 'CITADEL';
        const roomCode = sanitizeRoomCode(msg.roomCode, fallbackRoom);
        const name = sanitizeCallsign(msg.name);
        const outfitId = sanitizeOutfit(msg.outfitId);

        if (player && player.id === id && player.roomCode === roomCode) {
          player.name = name;
          player.outfitId = outfitId;
          player.locationId = locationId;
          ensureProfile(id, name, outfitId, player.color);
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
          pushSocialSync(id);
          return;
        }

        // Handle reconnect with same clientId
        if (onlinePlayers.has(id) && onlinePlayers.get(id) !== player) {
          const old = onlinePlayers.get(id)!;
          removePlayerFromRoom(old);
        }

        removePlayerFromRoom(player);
        const room = getOrCreateRoom(roomCode, locationId);
        if (!room) {
          safeSend(ws, { type: 'error', message: 'Server room limit reached.' });
          return;
        }
        if (room.players.size >= MAX_PLAYERS_PER_ROOM) {
          safeSend(ws, { type: 'error', message: 'That room is full (24/24).' });
          return;
        }

        const defaultDef = DEFAULT_ROOMS.find((d) => d.roomCode === roomCode);
        const effectiveLocation = defaultDef
          ? defaultDef.locationId
          : room.players.size === 0
            ? locationId
            : room.locationId;
        room.locationId = effectiveLocation;

        const existingProf = profiles.get(id);
        const color = existingProf?.color ?? PLAYER_COLORS[room.colorCursor % PLAYER_COLORS.length];
        room.colorCursor += 1;

        player = {
          id,
          name,
          outfitId,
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
        };
        room.players.set(id, player);
        onlinePlayers.set(id, player);
        ensureProfile(id, name, outfitId, color);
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
        pushSocialSync(id);

        // Notify existing friends & party members of online presence
        const prof = profiles.get(id);
        if (prof) {
          for (const fid of prof.friends) pushSocialSync(fid);
        }
        const existingPartyId = playerPartyMap.get(id);
        if (existingPartyId) {
          const party = parties.get(existingPartyId);
          if (party) broadcastParty(party);
        }
        return;
      }

      if (!player) return;

      if (type === 'player:rename') {
        player.name = sanitizeCallsign(msg.name);
        ensureProfile(player.id, player.name, player.outfitId, player.color);
        const room = rooms.get(player.roomCode);
        if (room) {
          room.dirty = true;
          broadcastToRoom(room, { type: 'player:joined', player: toSnapshot(player) }, player.id);
        }
        const pid = playerPartyMap.get(player.id);
        if (pid && parties.get(pid)) broadcastParty(parties.get(pid)!);
        pushSocialSync(player.id);
        return;
      }

      if (type === 'player:outfit') {
        player.outfitId = sanitizeOutfit(msg.outfitId);
        ensureProfile(player.id, player.name, player.outfitId, player.color);
        const room = rooms.get(player.roomCode);
        if (room) {
          room.dirty = true;
          broadcastToRoom(room, { type: 'player:joined', player: toSnapshot(player) }, player.id);
        }
        const pid = playerPartyMap.get(player.id);
        if (pid && parties.get(pid)) broadcastParty(parties.get(pid)!);
        return;
      }

      if (type === 'player:state') {
        const maxAlt = LOCATION_SUMMIT[player.locationId] ?? 500;
        player.x = clampFinite(msg.x, -240, 240, player.x);
        player.y = clampFinite(msg.y, -40, maxAlt + 40, player.y);
        player.z = clampFinite(msg.z, -240, 240, player.z);
        player.vx = clampFinite(msg.vx, -80, 80, 0);
        player.vy = clampFinite(msg.vy, -80, 80, 0);
        player.vz = clampFinite(msg.vz, -80, 80, 0);
        player.yaw = clampFinite(msg.yaw, -12, 12, player.yaw);
        player.grounded = Boolean(msg.grounded);
        player.dashing = Boolean(msg.dashing);
        player.altitude = Math.round(clampFinite(msg.altitude, 0, maxAlt, Math.max(0, player.y)));
        player.falls = Math.round(clampFinite(msg.falls, 0, 9999, player.falls));
        player.summitReached = Boolean(msg.summitReached);
        const prof = profiles.get(player.id);
        if (prof && player.altitude > prof.bestAltitude) {
          prof.bestAltitude = player.altitude;
        }
        const room = rooms.get(player.roomCode);
        if (room) room.dirty = true;
        return;
      }

      // ---- SOCIAL: Friends & Real Player Directory ----
      if (type === 'social:refresh') {
        pushSocialSync(player.id);
        return;
      }

      if (type === 'friend:send') {
        const targetId = typeof msg.targetId === 'string' ? msg.targetId : '';
        if (!targetId || targetId === player.id || !profiles.has(targetId)) return;
        const me = profiles.get(player.id)!;
        if (me.friends.has(targetId)) return;
        for (const r of friendRequests.values()) {
          if ((r.fromId === player.id && r.toId === targetId) || (r.fromId === targetId && r.toId === player.id)) {
            return;
          }
        }
        const reqId = `fr_${Date.now().toString(36)}_${(reqCounter++).toString(36)}`;
        friendRequests.set(reqId, {
          id: reqId,
          fromId: player.id,
          toId: targetId,
          createdAt: new Date().toISOString(),
        });
        pushSocialSync(player.id);
        pushSocialSync(targetId);
        return;
      }

      if (type === 'friend:accept') {
        const reqId = typeof msg.requestId === 'string' ? msg.requestId : '';
        const req = friendRequests.get(reqId);
        if (!req || req.toId !== player.id) return;
        friendRequests.delete(reqId);
        const a = profiles.get(req.fromId);
        const b = profiles.get(req.toId);
        if (a && b) {
          a.friends.add(b.id);
          b.friends.add(a.id);
        }
        pushSocialSync(req.fromId);
        pushSocialSync(req.toId);
        return;
      }

      if (type === 'friend:decline') {
        const reqId = typeof msg.requestId === 'string' ? msg.requestId : '';
        const req = friendRequests.get(reqId);
        if (!req || req.toId !== player.id) return;
        friendRequests.delete(reqId);
        pushSocialSync(req.fromId);
        pushSocialSync(req.toId);
        return;
      }

      if (type === 'friend:remove') {
        const friendId = typeof msg.friendId === 'string' ? msg.friendId : '';
        const me = profiles.get(player.id);
        const other = profiles.get(friendId);
        if (me) me.friends.delete(friendId);
        if (other) other.friends.delete(player.id);
        pushSocialSync(player.id);
        pushSocialSync(friendId);
        return;
      }

      // ---- PARTY / SQUAD (Solo / Duo 2P / Squad 4P) ----
      if (type === 'party:create') {
        leaveParty(player.id);
        const maxSize = sanitizeSquadSize(msg.maxSize);
        const locationId = sanitizeLocation(msg.locationId);
        const mode = sanitizeMode(msg.mode);
        const partyId = `pt_${Date.now().toString(36)}_${(partyCounter++).toString(36)}`;
        const party: Party = {
          partyId,
          leaderId: player.id,
          maxSize,
          locationId,
          mode,
          roomCode: generatePartyRoomCode(),
          members: new Map([[player.id, { id: player.id, ready: true }]]),
        };
        parties.set(partyId, party);
        playerPartyMap.set(player.id, partyId);
        broadcastParty(party);
        return;
      }

      if (type === 'party:config') {
        const pid = playerPartyMap.get(player.id);
        const party = pid ? parties.get(pid) : null;
        if (!party || party.leaderId !== player.id) return;
        if (msg.maxSize !== undefined) party.maxSize = sanitizeSquadSize(msg.maxSize);
        if (msg.locationId !== undefined) party.locationId = sanitizeLocation(msg.locationId);
        if (msg.mode !== undefined) party.mode = sanitizeMode(msg.mode);
        broadcastParty(party);
        return;
      }

      if (type === 'party:invite') {
        const targetId = typeof msg.targetId === 'string' ? msg.targetId : '';
        if (!targetId || targetId === player.id || !onlinePlayers.has(targetId)) return;
        let pid = playerPartyMap.get(player.id);
        let party = pid ? parties.get(pid) : null;
        if (!party) {
          const maxSize = sanitizeSquadSize(msg.maxSize ?? 4);
          pid = `pt_${Date.now().toString(36)}_${(partyCounter++).toString(36)}`;
          party = {
            partyId: pid,
            leaderId: player.id,
            maxSize,
            locationId: sanitizeLocation(player.locationId),
            mode: 'assisted',
            roomCode: generatePartyRoomCode(),
            members: new Map([[player.id, { id: player.id, ready: true }]]),
          };
          parties.set(pid, party);
          playerPartyMap.set(player.id, pid);
          broadcastParty(party);
        }
        if (party.members.size >= party.maxSize) return;
        const invite: PartyInviteInfo = {
          inviteId: `pi_${Date.now().toString(36)}_${(reqCounter++).toString(36)}`,
          partyId: party.partyId,
          fromId: player.id,
          fromName: player.name,
          fromOutfitId: player.outfitId,
          maxSize: party.maxSize,
          locationId: party.locationId,
          mode: party.mode,
          createdAt: new Date().toISOString(),
        };
        sendToPlayer(targetId, { type: 'party:invite', invite });
        return;
      }

      if (type === 'party:accept') {
        const partyId = typeof msg.partyId === 'string' ? msg.partyId : '';
        const party = parties.get(partyId);
        if (!party) {
          safeSend(ws, { type: 'error', message: 'Party no longer exists.' });
          return;
        }
        if (party.members.size >= party.maxSize) {
          safeSend(ws, { type: 'error', message: 'Party is already full.' });
          return;
        }
        leaveParty(player.id);
        party.members.set(player.id, { id: player.id, ready: false });
        playerPartyMap.set(player.id, party.partyId);
        broadcastParty(party);
        return;
      }

      if (type === 'party:leave') {
        leaveParty(player.id);
        return;
      }

      if (type === 'party:ready') {
        const pid = playerPartyMap.get(player.id);
        const party = pid ? parties.get(pid) : null;
        if (!party) return;
        const m = party.members.get(player.id);
        if (m) {
          m.ready = Boolean(msg.ready);
          broadcastParty(party);
        }
        return;
      }

      if (type === 'party:kick') {
        const targetId = typeof msg.targetId === 'string' ? msg.targetId : '';
        const pid = playerPartyMap.get(player.id);
        const party = pid ? parties.get(pid) : null;
        if (!party || party.leaderId !== player.id || targetId === player.id) return;
        leaveParty(targetId);
        return;
      }

      if (type === 'party:start') {
        const pid = playerPartyMap.get(player.id);
        const party = pid ? parties.get(pid) : null;
        if (!party || party.leaderId !== player.id) return;
        const loc = sanitizeLocation(msg.locationId ?? party.locationId);
        const mode = sanitizeMode(msg.mode ?? party.mode);
        party.locationId = loc;
        party.mode = mode;
        const payload = {
          type: 'party:started',
          roomCode: party.roomCode,
          locationId: loc,
          mode,
        };
        for (const mid of party.members.keys()) {
          sendToPlayer(mid, payload);
        }
        return;
      }

      // ---- VOICE CHAT: WebRTC Signaling Relay ----
      if (type === 'voice:signal') {
        const targetId = typeof msg.targetId === 'string' ? msg.targetId : '';
        const payload = msg.payload;
        if (!targetId || !payload || typeof payload !== 'object') return;
        sendToPlayer(targetId, {
          type: 'voice:signal',
          fromId: player.id,
          payload,
        });
        return;
      }

      // ---- LEADERBOARD RECORDS ----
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
        const prof = profiles.get(player.id);
        if (prof && altitude > prof.bestAltitude) prof.bestAltitude = altitude;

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

    const handleDisconnect = () => {
      if (player) {
        const pid = player.id;
        if (onlinePlayers.get(pid) === player) onlinePlayers.delete(pid);
        removePlayerFromRoom(player);
        const partyId = playerPartyMap.get(pid);
        if (partyId && parties.get(partyId)) broadcastParty(parties.get(partyId)!);
        const prof = profiles.get(pid);
        if (prof) {
          prof.lastSeenAt = Date.now();
          for (const fid of prof.friends) pushSocialSync(fid);
        }
        player = null;
      }
    };

    ws.on('close', handleDisconnect);
    ws.on('error', handleDisconnect);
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
          if (onlinePlayers.get(player.id) === player) onlinePlayers.delete(player.id);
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
    process.env.DISABLE_HMR = 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false, watch: null },
      appType: 'spa',
    });
    // Vite 8 injects /@vite/client and defaults hmrPort to 24678 in middlewareMode
    // even when hmr/ws are false, causing "[vite] WebSocket closed without opened" behind
    // single-port proxies. Serve a minimal client with working CSS style injection and no-op HMR.
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(`
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if (typeof document !== "undefined") {
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
}
let lastInsertedStyle;
function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement("afterend", style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id="' + CSS.escape(id) + '"]').forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style && style.parentNode) {
    style.parentNode.removeChild(style);
    sheetsMap.delete(id);
  }
}
function injectQuery(url, queryToInject) {
  if (url[0] !== "." && url[0] !== "/") return url;
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return pathname + "?" + queryToInject + (search ? "&" + search.slice(1) : "") + (hash || "");
}
const noop = () => {};
function createHotContext() {
  return {
    data: {},
    accept: noop,
    acceptExports: noop,
    dispose: noop,
    prune: noop,
    invalidate: noop,
    decline: noop,
    on: noop,
    off: noop,
    send: noop,
  };
}
class ErrorOverlay extends HTMLElement {}
export { ErrorOverlay, createHotContext, injectQuery, removeStyle, updateStyle };
`);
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
