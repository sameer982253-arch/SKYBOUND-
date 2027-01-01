import { useEffect, useState } from 'react';
import { Home, RotateCcw, Trophy } from 'lucide-react';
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

const LOBBY_COUNTDOWN_SEC = 20;

export function VictoryModal({
  run,
  callsign,
  onCallsignChange,
  onPlayAgain,
  onOpenLeaderboard,
  onTitle,
}: VictoryModalProps) {
  const locName = getLocation(run.locationId).name;
  const [secondsLeft, setSecondsLeft] = useState(LOBBY_COUNTDOWN_SEC);

  useEffect(() => {
    setSecondsLeft(LOBBY_COUNTDOWN_SEC);
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [run.entryId]);

  useEffect(() => {
    if (secondsLeft === 0) {
      onTitle();
    }
  }, [secondsLeft, onTitle]);

  const progressPct = Math.max(0, Math.min(100, (secondsLeft / LOBBY_COUNTDOWN_SEC) * 100));

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex items-end justify-center p-2.5 sm:justify-end sm:items-center sm:p-5">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="victory-title"
        className="pointer-events-auto modal-surface w-full max-w-sm rounded-2xl p-4 sm:p-5 text-center border border-[#e8bf68]/45 max-h-[92vh] overflow-y-auto"
        style={{ background: 'rgba(11, 19, 32, 0.84)' }}
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#e8bf68]/20 border border-[#e8bf68]/60 animate-bounce">
          <Trophy className="h-6 w-6 text-[#ffd86e]" />
        </div>

        <h2
          id="victory-title"
          className="mt-2.5 font-display text-3xl sm:text-4xl font-extrabold tracking-widest text-[#ffd86e]"
        >
          VICTORY!
        </h2>
        <p className="mt-0.5 text-xs text-[#e8e3d6]">
          {run.isNewBest ? 'New Personal Best' : locName} ·{' '}
          {run.mode === 'classic' ? 'Classic' : 'Assisted'}
          {run.rank ? ` · Rank #${run.rank}` : ''}
        </p>

        {/* Live 20-second countdown back to Lobby */}
        <div className="mt-3.5 rounded-xl bg-[#07101b]/90 px-3.5 py-2.5 border border-[#e8bf68]/35">
          <div className="flex items-center justify-between text-xs font-semibold text-[#e8e3d6]">
            <span>Returning to Lobby</span>
            <span
              data-testid="victory-countdown"
              className="font-mono-num text-base font-extrabold text-[#ffd86e]"
            >
              {secondsLeft}s
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-[#e8bf68] transition-[width] duration-700 linear"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="mt-3.5 grid grid-cols-3 gap-2">
          <div className="rounded-lg bg-[#0b1320]/85 p-2.5 border border-white/10">
            <div className="text-[10px] tracking-wider text-[#9db0c4]">Clear Time</div>
            <div className="font-mono-num mt-0.5 text-sm sm:text-base font-bold text-[#faf6ec]">
              {formatTimeMs(run.elapsedMs)}
            </div>
          </div>
          <div className="rounded-lg bg-[#0b1320]/85 p-2.5 border border-white/10">
            <div className="text-[10px] tracking-wider text-[#9db0c4]">Altitude</div>
            <div className="font-display text-xl sm:text-2xl font-bold text-[#e8bf68]">
              {run.altitude}m
            </div>
          </div>
          <div className="rounded-lg bg-[#0b1320]/85 p-2.5 border border-white/10">
            <div className="text-[10px] tracking-wider text-[#9db0c4]">Falls</div>
            <div className="font-mono-num mt-0.5 text-sm sm:text-base font-bold text-[#faf6ec]">
              {run.falls}
            </div>
          </div>
        </div>

        <label className="mt-3.5 flex items-center justify-center gap-2 text-xs text-[#d6d0c2]">
          <span>Record Name</span>
          <input
            type="text"
            value={callsign}
            maxLength={18}
            onChange={(e) => onCallsignChange(e.target.value)}
            className="w-36 rounded-md border border-[#e2c892]/35 bg-[#0b1320] px-2.5 py-1 text-sm font-medium text-[#faf6ec] focus:border-[#e8bf68] focus:outline-none"
          />
        </label>

        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#e8bf68] py-2.5 text-sm font-bold text-[#111b2b] hover:bg-[#f2ce7e]"
          >
            <RotateCcw className="h-4 w-4" />
            Climb Again
          </button>
          <div className="grid grid-cols-2 gap-2">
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
              Lobby ({secondsLeft}s)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
