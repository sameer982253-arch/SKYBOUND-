import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createEntry,
  filterEntriesByMode,
  formatTimeMs,
  insertAndRankEntry,
  parseStoredEntries,
  sanitizeCallsign,
  sanitizeRoomCode,
  sortEntries,
} from './leaderboard';

test('sanitizes callsign and falls back cleanly when blank', () => {
  assert.equal(sanitizeCallsign('  Arjun   R.!!  '), 'Arjun R');
  assert.equal(sanitizeCallsign('   '), 'Sky Runner');
  assert.equal(sanitizeCallsign('VeryLongSkyRunnerName123456').length, 18);
});

test('sanitizes room codes strictly to uppercase alphanumeric', () => {
  assert.equal(sanitizeRoomCode('ember-99!'), 'EMBER99');
  assert.equal(sanitizeRoomCode('a'), 'CITADEL');
  assert.equal(sanitizeRoomCode('superlongroomcode123').length, 10);
});

test('ranks summit finishers by fastest time ahead of non-finishers', () => {
  const entries = sortEntries([
    createEntry({ id: 'a', name: 'A', mode: 'classic', altitude: 140, summitReached: false, elapsedMs: 60000, falls: 0 }),
    createEntry({ id: 'b', name: 'B', mode: 'classic', altitude: 160, summitReached: true, elapsedMs: 95000, falls: 1 }),
    createEntry({ id: 'c', name: 'C', mode: 'classic', altitude: 160, summitReached: true, elapsedMs: 82000, falls: 0 }),
    createEntry({ id: 'd', name: 'D', mode: 'classic', altitude: 152, summitReached: false, elapsedMs: 50000, falls: 0 }),
  ]);

  assert.deepEqual(
    entries.map((e) => e.id),
    ['c', 'b', 'd', 'a'],
  );
});

test('insertAndRankEntry detects new personal best and mode/location filtering works', () => {
  const first = createEntry({
    id: 'r1',
    name: 'Mira',
    locationId: 'sunlit_citadel',
    mode: 'assisted',
    altitude: 160,
    summitReached: true,
    elapsedMs: 110000,
    falls: 2,
  });
  const res1 = insertAndRankEntry([], first);
  assert.equal(res1.isNewBest, true);
  assert.equal(res1.rank, 1);

  const faster = createEntry({
    id: 'r2',
    name: 'Mira',
    locationId: 'volcanic_forge',
    mode: 'assisted',
    altitude: 136,
    summitReached: true,
    elapsedMs: 90000,
    falls: 1,
  });
  const res2 = insertAndRankEntry(res1.entries, faster);
  assert.equal(res2.isNewBest, true);
  assert.equal(res2.rank, 1);

  const classicOnly = createEntry({
    id: 'r3',
    name: 'Kabir',
    locationId: 'aurora_glacier',
    mode: 'classic',
    altitude: 80,
    summitReached: false,
    elapsedMs: 40000,
    falls: 1,
  });
  const res3 = insertAndRankEntry(res2.entries, classicOnly);
  assert.equal(filterEntriesByMode(res3.entries, 'classic').length, 1);
  assert.equal(filterEntriesByMode(res3.entries, 'assisted').length, 2);
  assert.equal(filterEntriesByMode(res3.entries, 'all', 'volcanic_forge').length, 1);
  assert.equal(filterEntriesByMode(res3.entries, 'all', 'aurora_glacier')[0].id, 'r3');
});

test('parseStoredEntries safely drops malformed JSON records and defaults missing locationId', () => {
  assert.deepEqual(parseStoredEntries('not json'), []);
  const parsed = parseStoredEntries(
    JSON.stringify([
      { id: 'ok', name: 'Pilot', mode: 'classic', altitude: 75, summitReached: false, elapsedMs: 32000, falls: 0 },
      { bad: true },
    ]),
  );
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].name, 'Pilot');
  assert.equal(parsed[0].locationId, 'sunlit_citadel');
});

test('formatTimeMs produces clean tabular strings', () => {
  assert.equal(formatTimeMs(0), '00:00.0');
  assert.equal(formatTimeMs(65432), '01:05.4');
});
