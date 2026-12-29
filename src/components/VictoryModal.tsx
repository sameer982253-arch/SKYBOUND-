import { RotateCcw, Trophy, Home } from 'lucide-react';
import { getLocation } from '../game/levelData';
import { formatTimeMs } from '../game/leaderboard';
import type { RunSnapshot } from '../game/types';

interface VictoryModalProps {
  run: RunSnapshot;
  callsign: string;
  onCallsignChange: (name: string) => void;
  onPlayAgain: () => void;
  onOpenLeaderboard: () => void;
  onTitle: () => void;
}

export function VictoryModal({
  run,
  callsign,
  onCallsignChange,
  onPlayAgain,
  onOpenLeaderboard,
  onTitle,
}: VictoryModalProps) {
  const locName = getLocation(run.locationId).name;
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#09111d]/72 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="victory-title"
        className="modal-surface w-full max-w-md rounded-xl p-6 text-center"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#e8bf68]/20 border border-[#e8bf68]/50">
          <Trophy className="h-6 w-6 text-[#e8bf68]" />
        </div>

        <h2
          id="victory-title"
          className="mt-3 font-display text-4xl font-extrabold tracking-widest text-[#faf6ec]"
        >
          SUMMIT REACHED
        </h2>
        <p className="mt-1 text-xs text-[#e8bf68]">
          {run.isNewBest ? 'New Personal Best' : locName} ·{' '}
          {run.mode === 'classic' ? 'Classic' : 'Assisted'}
          {run.rank ? ` · Rank #${run.rank}` : ''}
        </p>

        <div className="mt-5 grid grid-cols-3 gap-2.5">
          <div className="rounded-lg bg-[#0b1320]/85 p-3 border border-white/10">
            <div className="text-[10px] tracking-wider text-[#9db0c4]">Clear Time</div>
            <div className="font-mono-num mt-1 text-base font-bold text-[#faf6ec]">
              {formatTimeMs(run.elapsedMs)}
            </div>
          </div>
          <div className="rounded-lg bg-[#0b1320]/85 p-3 border border-white/10">
            <div className="text-[10px] tracking-wider text-[#9db0c4]">Altitude</div>
            <div className="font-display text-2xl font-bold text-[#e8bf68]">{run.altitude}m</div>
          </div>
          <div className="rounded-lg bg-[#0b1320]/85 p-3 border border-white/10">
            <div className="text-[10px] tracking-wider text-[#9db0c4]">Falls</div>
            <div className="font-mono-num mt-1 text-base font-bold text-[#faf6ec]">{run.falls}</div>
          </div>
        </div>

        <label className="mt-5 flex items-center justify-center gap-2 text-xs text-[#d6d0c2]">
          <span>Record Name</span>
          <input
            type="text"
            value={callsign}
            maxLength={18}
            onChange={(e) => onCallsignChange(e.target.value)}
            className="w-40 rounded-md border border-[#e2c892]/35 bg-[#0b1320] px-2.5 py-1.5 text-sm font-medium text-[#faf6ec] focus:border-[#e8bf68] focus:outline-none"
          />
        </label>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#e8bf68] py-2.5 text-sm font-bold text-[#111b2b] hover:bg-[#f2ce7e]"
          >
            <RotateCcw className="h-4 w-4" />
            Climb Again
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="flex items-center justify-center gap-1.5 rounded-lg bg-white/10 py-2 text-sm font-medium text-[#f2ecde] hover:bg-white/15"
            >
              <Trophy className="h-4 w-4 text-[#e8bf68]" />
              Leaderboard
            </button>
            <button
              type="button"
              onClick={onTitle}
              className="flex items-center justify-center gap-1.5 rounded-lg bg-white/10 py-2 text-sm font-medium text-[#f2ecde] hover:bg-white/15"
            >
              <Home className="h-4 w-4" />
              Title
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
