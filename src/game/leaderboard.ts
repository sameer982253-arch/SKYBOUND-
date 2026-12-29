import type { GameMode, LeaderboardEntry, LocationId } from './types';

export const LEADERBOARD_STORAGE_KEY = 'skybound_leaderboard_v1';
export const CALLSIGN_STORAGE_KEY = 'skybound_callsign_v1';
export const MAX_LEADERBOARD_ENTRIES = 60;

export function sanitizeCallsign(raw: string): string {
  const cleaned = raw.replace(/[^\w\s-]/g, '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'Sky Runner';
  return cleaned.slice(0, 18);
}

export function sanitizeRoomCode(raw: string, fallback = 'CITADEL'): string {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
  return cleaned.length >= 2 ? cleaned : fallback;
}

export function compareEntries(a: LeaderboardEntry, b: LeaderboardEntry): number {
  if (a.summitReached !== b.summitReached) {
    return a.summitReached ? -1 : 1;
  }
  if (a.summitReached && b.summitReached) {
    if (a.elapsedMs !== b.elapsedMs) return a.elapsedMs - b.elapsedMs;
    return a.falls - b.falls;
  }
  if (a.altitude !== b.altitude) {
    return b.altitude - a.altitude;
  }
  if (a.falls !== b.falls) {
    return a.falls - b.falls;
  }
  return a.elapsedMs - b.elapsedMs;
}

export function sortEntries(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries].sort(compareEntries);
}

export function filterEntriesByMode(
  entries: LeaderboardEntry[],
  filter: 'all' | GameMode,
  locationFilter: 'all' | LocationId = 'all',
): LeaderboardEntry[] {
  const sorted = sortEntries(entries);
  return sorted.filter((entry) => {
    const modeOk = filter === 'all' || entry.mode === filter;
    const locOk = locationFilter === 'all' || entry.locationId === locationFilter;
    return modeOk && locOk;
  });
}

export function createEntry(params: {
  name: string;
  locationId?: LocationId;
  mode: GameMode;
  altitude: number;
  summitReached: boolean;
  elapsedMs: number;
  falls: number;
  id?: string;
  createdAt?: string;
}): LeaderboardEntry {
  return {
    id: params.id ?? `run_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: sanitizeCallsign(params.name),
    locationId: params.locationId ?? 'sunlit_citadel',
    mode: params.mode,
    altitude: Math.max(0, Math.round(params.altitude)),
    summitReached: params.summitReached,
    elapsedMs: Math.max(0, Math.round(params.elapsedMs)),
    falls: Math.max(0, Math.round(params.falls)),
    createdAt: params.createdAt ?? new Date().toISOString(),
  };
}

export function insertAndRankEntry(
  entries: LeaderboardEntry[],
  entry: LeaderboardEntry,
): { entries: LeaderboardEntry[]; rank: number; isNewBest: boolean } {
  const sameBucket = filterEntriesByMode(entries, entry.mode, entry.locationId);
  const prevBest = sameBucket[0] ?? null;
  const isNewBest = prevBest === null || compareEntries(entry, prevBest) < 0;

  const deduped = entries.filter((e) => e.id !== entry.id);
  const merged = sortEntries([...deduped, entry]).slice(0, MAX_LEADERBOARD_ENTRIES);
  const modeRanked = filterEntriesByMode(merged, entry.mode, entry.locationId);
  const idx = modeRanked.findIndex((item) => item.id === entry.id);

  return {
    entries: merged,
    rank: idx >= 0 ? idx + 1 : modeRanked.length,
    isNewBest,
  };
}

export function getBestForMode(
  entries: LeaderboardEntry[],
  mode: GameMode,
  locationId: LocationId = 'sunlit_citadel',
): LeaderboardEntry | null {
  return filterEntriesByMode(entries, mode, locationId)[0] ?? null;
}

function isValidLocationId(v: unknown): v is LocationId {
  return v === 'sunlit_citadel' || v === 'volcanic_forge' || v === 'aurora_glacier';
}

export function parseStoredEntries(raw: string | null): LeaderboardEntry[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid: LeaderboardEntry[] = [];
    for (const item of parsed) {
      if (
        item &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        (item.mode === 'classic' || item.mode === 'assisted') &&
        typeof item.altitude === 'number' &&
        Number.isFinite(item.altitude) &&
        typeof item.summitReached === 'boolean' &&
        typeof item.elapsedMs === 'number' &&
        Number.isFinite(item.elapsedMs) &&
        typeof item.falls === 'number' &&
        Number.isFinite(item.falls)
      ) {
        valid.push({
          id: item.id,
          name: sanitizeCallsign(item.name),
          locationId: isValidLocationId(item.locationId) ? item.locationId : 'sunlit_citadel',
          mode: item.mode,
          altitude: Math.max(0, Math.round(item.altitude)),
          summitReached: item.summitReached,
          elapsedMs: Math.max(0, Math.round(item.elapsedMs)),
          falls: Math.max(0, Math.round(item.falls)),
          createdAt:
            typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
        });
      }
    }
    return sortEntries(valid).slice(0, MAX_LEADERBOARD_ENTRIES);
  } catch {
    return [];
  }
}

export function loadLeaderboard(): LeaderboardEntry[] {
  try {
    return parseStoredEntries(window.localStorage.getItem(LEADERBOARD_STORAGE_KEY));
  } catch {
    return [];
  }
}

export function saveLeaderboard(entries: LeaderboardEntry[]): void {
  try {
    window.localStorage.setItem(
      LEADERBOARD_STORAGE_KEY,
      JSON.stringify(sortEntries(entries).slice(0, MAX_LEADERBOARD_ENTRIES)),
    );
  } catch {
    // ignore quota errors
  }
}

export function loadCallsign(): string {
  try {
    return sanitizeCallsign(window.localStorage.getItem(CALLSIGN_STORAGE_KEY) ?? 'Sky Runner');
  } catch {
    return 'Sky Runner';
  }
}

export function saveCallsign(name: string): string {
  const sanitized = sanitizeCallsign(name);
  try {
    window.localStorage.setItem(CALLSIGN_STORAGE_KEY, sanitized);
  } catch {
    // ignore storage errors
  }
  return sanitized;
}

export function updateEntryName(
  entries: LeaderboardEntry[],
  entryId: string,
  newName: string,
): LeaderboardEntry[] {
  const sanitized = sanitizeCallsign(newName);
  return entries.map((item) => (item.id === entryId ? { ...item, name: sanitized } : item));
}

export function formatTimeMs(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  const tenths = Math.floor((Math.max(0, ms) % 1000) / 100);
  if (min >= 60) {
    const hrs = Math.floor(min / 60);
    return `${hrs}:${String(min % 60).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${tenths}`;
}
