import { useState } from 'react';
import { Globe, HardDrive, Trash2, Trophy, X } from 'lucide-react';
import { getLocation, LOCATIONS } from '../game/levelData';
import { filterEntriesByMode, formatTimeMs } from '../game/leaderboard';
import type { GameMode, LeaderboardEntry, LocationId } from '../game/types';

interface LeaderboardModalProps {
  localEntries: LeaderboardEntry[];
  serverEntries: LeaderboardEntry[];
  callsign: string;
  onCallsignChange: (name: string) => void;
  onClearLocal: () => void;
  onClose: () => void;
  initialFilter?: 'all' | GameMode;
  initialLocation?: 'all' | LocationId;
}

export function LeaderboardModal({
  localEntries,
  serverEntries,
  callsign,
  onCallsignChange,
  onClearLocal,
  onClose,
  initialFilter = 'all',
  initialLocation = 'all',
}: LeaderboardModalProps) {
  const [source, setSource] = useState<'global' | 'local'>('global');
  const [filter, setFilter] = useState<'all' | GameMode>(initialFilter);
  const [locFilter, setLocFilter] = useState<'all' | LocationId>(initialLocation);
  const [confirmClear, setConfirmClear] = useState(false);

  const activeEntries = source === 'global' ? serverEntries : localEntries;
  const visible = filterEntriesByMode(activeEntries, filter, locFilter);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#09111d]/72 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="leaderboard-title"
        className="modal-surface flex max-h-[88vh] w-full max-w-2xl flex-col rounded-xl p-5 sm:p-6"
      >
        <div className="flex items-center justify-between gap-4 border-b border-[#e2c892]/20 pb-3.5">
          <div className="flex items-center gap-2.5">
            <Trophy className="h-5 w-5 text-[#e8bf68]" />
            <h2
              id="leaderboard-title"
              className="font-display text-2xl font-bold tracking-wider text-[#faf6ec]"
            >
              Summit Leaderboard
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close leaderboard"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#d8d2c4] hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e8bf68]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Source switch + Runner callsign + Mode tabs */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-1 rounded-lg bg-[#0b1320] p-1 border border-white/10">
            <button
              type="button"
              onClick={() => setSource('global')}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                source === 'global'
                  ? 'bg-[#5eead4] text-[#0c1926]'
                  : 'text-[#d8d2c4] hover:bg-white/10'
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              Global Server
            </button>
            <button
              type="button"
              onClick={() => setSource('local')}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                source === 'local'
                  ? 'bg-[#e8bf68] text-[#111b2b]'
                  : 'text-[#d8d2c4] hover:bg-white/10'
              }`}
            >
              <HardDrive className="h-3.5 w-3.5" />
              Local
            </button>
          </div>

          <label className="flex items-center gap-2 text-xs text-[#d6d0c2]">
            <span>Runner</span>
            <input
              type="text"
              value={callsign}
              maxLength={18}
              onChange={(e) => onCallsignChange(e.target.value)}
              className="w-32 sm:w-36 rounded-md border border-[#e2c892]/30 bg-[#0b1320] px-2.5 py-1.5 text-sm font-medium text-[#faf6ec] focus:border-[#e8bf68] focus:outline-none"
              placeholder="Sky Runner"
            />
          </label>
        </div>

        {/* Location & Mode filters */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#0b1320] p-1 border border-white/10">
            <button
              type="button"
              onClick={() => setLocFilter('all')}
              className={`whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                locFilter === 'all'
                  ? 'bg-[#2a3f5c] text-[#faf6ec]'
                  : 'text-[#b7c4d3] hover:bg-white/10'
              }`}
            >
              All Worlds
            </button>
            {LOCATIONS.map((loc) => (
              <button
                key={loc.id}
                type="button"
                onClick={() => setLocFilter(loc.id)}
                className={`whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                  locFilter === loc.id
                    ? 'bg-[#2a3f5c] text-[#faf6ec]'
                    : 'text-[#b7c4d3] hover:bg-white/10'
                }`}
              >
                {loc.name}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-[#0b1320] p-1 border border-white/10">
            {(['all', 'classic', 'assisted'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  filter === tab
                    ? 'bg-[#e8bf68] text-[#111b2b]'
                    : 'text-[#d8d2c4] hover:bg-white/10'
                }`}
              >
                {tab === 'all' ? 'All' : tab === 'classic' ? 'Classic' : 'Assisted'}
              </button>
            ))}
          </div>
        </div>

        {/* Rankings table */}
        <div className="mt-3.5 flex-1 overflow-y-auto rounded-lg border border-white/10 bg-[#0a121f]/80">
          {visible.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-6 py-10 text-center">
              <p className="text-sm font-medium text-[#f2ecde]">
                {source === 'global'
                  ? 'No online runs recorded for this filter yet.'
                  : 'No local runs saved yet.'}
              </p>
              <p className="max-w-xs text-xs text-[#a9b7c8]">
                Reach the summit or pause and save your peak altitude to post a live record.
              </p>
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-[#101c2d] text-xs font-semibold text-[#c9b484]">
                <tr>
                  <th className="px-3 py-2.5 w-9">#</th>
                  <th className="px-3 py-2.5">Runner</th>
                  <th className="px-3 py-2.5 hidden sm:table-cell">Location</th>
                  <th className="px-3 py-2.5">Mode</th>
                  <th className="px-3 py-2.5 text-right">Height</th>
                  <th className="px-3 py-2.5 text-right">Time</th>
                  <th className="px-3 py-2.5 text-right">Falls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {visible.map((entry, idx) => {
                  const locName = getLocation(entry.locationId).name;
                  return (
                    <tr
                      key={entry.id}
                      className={idx === 0 ? 'bg-[#e8bf68]/10 text-[#faf6ec]' : 'text-[#dde2e8]'}
                    >
                      <td className="font-mono-num px-3 py-2 text-xs text-[#e8bf68]">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-2 font-medium truncate max-w-[130px]">
                        {entry.name}
                      </td>
                      <td className="px-3 py-2 text-xs text-[#b7c4d3] hidden sm:table-cell">
                        {locName}
                      </td>
                      <td className="px-3 py-2 text-xs text-[#b7c4d3]">
                        {entry.mode === 'classic' ? 'Classic' : 'Assisted'}
                      </td>
                      <td className="font-mono-num px-3 py-2 text-right">
                        {entry.summitReached ? `${entry.altitude}m ★` : `${entry.altitude}m`}
                      </td>
                      <td className="font-mono-num px-3 py-2 text-right">
                        {formatTimeMs(entry.elapsedMs)}
                      </td>
                      <td className="font-mono-num px-3 py-2 text-right text-[#b7c4d3]">
                        {entry.falls}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer actions */}
        <div className="mt-3.5 flex items-center justify-between gap-3">
          <div className="text-xs text-[#9fb0c3]">
            {source === 'global'
              ? 'Synced live with multiplayer server'
              : 'Saved locally in this browser'}
          </div>
          {source === 'local' && localEntries.length > 0 && !confirmClear && (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#d8a296] hover:bg-white/5"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Local
            </button>
          )}
          {source === 'local' && confirmClear && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded-md px-2.5 py-1.5 text-xs text-[#d6d0c2] hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearLocal();
                  setConfirmClear(false);
                }}
                className="rounded-md bg-[#c84b36] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#d85842]"
              >
                Confirm Clear
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
