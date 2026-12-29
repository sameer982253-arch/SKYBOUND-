import { Play, RotateCcw, Save, Trophy, Home } from 'lucide-react';
import { formatTimeMs } from '../game/leaderboard';
import type { HudSnapshot } from '../game/types';

interface PauseModalProps {
  hud: HudSnapshot;
  canSaveProgress: boolean;
  onResume: () => void;
  onRestart: () => void;
  onSaveAndRecord: () => void;
  onOpenLeaderboard: () => void;
  onTitle: () => void;
}

export function PauseModal({
  hud,
  canSaveProgress,
  onResume,
  onRestart,
  onSaveAndRecord,
  onOpenLeaderboard,
  onTitle,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#09111d]/65 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
        className="modal-surface w-full max-w-sm rounded-xl p-6"
      >
        <div className="text-center">
          <h2
            id="pause-title"
            className="font-display text-3xl font-extrabold tracking-widest text-[#faf6ec]"
          >
            PAUSED
          </h2>
          <p className="mt-1 text-xs text-[#c6b793]">
            {hud.locationName} · {hud.zoneName} · {hud.mode === 'classic' ? 'Classic' : 'Assisted'}
          </p>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded-lg bg-[#0b1320]/80 p-2.5 border border-white/10">
            <div className="text-[10px] tracking-wider text-[#9db0c4]">Peak</div>
            <div className="font-display text-2xl font-bold text-[#e8bf68]">{hud.peakAltitude}m</div>
          </div>
          <div className="rounded-lg bg-[#0b1320]/80 p-2.5 border border-white/10">
            <div className="text-[10px] tracking-wider text-[#9db0c4]">Time</div>
            <div className="font-mono-num mt-1 text-sm font-semibold text-[#faf6ec]">
              {formatTimeMs(hud.elapsedMs)}
            </div>
          </div>
          <div className="rounded-lg bg-[#0b1320]/80 p-2.5 border border-white/10">
            <div className="text-[10px] tracking-wider text-[#9db0c4]">Falls</div>
            <div className="font-mono-num mt-1 text-sm font-semibold text-[#faf6ec]">{hud.falls}</div>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#e8bf68] py-2.5 text-sm font-bold text-[#111b2b] hover:bg-[#f2ce7e]"
          >
            <Play className="h-4 w-4 fill-current" />
            Resume
          </button>

          {canSaveProgress && (
            <button
              type="button"
              onClick={onSaveAndRecord}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1c324a] py-2.5 text-sm font-semibold text-[#e7f4fb] border border-[#73e2f5]/40 hover:bg-[#24405d]"
            >
              <Save className="h-4 w-4 text-[#73e2f5]" />
              Save Peak to Leaderboard ({hud.peakAltitude}m)
            </button>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onRestart}
              className="flex items-center justify-center gap-1.5 rounded-lg bg-white/10 py-2 text-sm font-medium text-[#f2ecde] hover:bg-white/15"
            >
              <RotateCcw className="h-4 w-4" />
              Restart
            </button>
            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="flex items-center justify-center gap-1.5 rounded-lg bg-white/10 py-2 text-sm font-medium text-[#f2ecde] hover:bg-white/15"
            >
              <Trophy className="h-4 w-4 text-[#e8bf68]" />
              Board
            </button>
          </div>

          <button
            type="button"
            onClick={onTitle}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium text-[#b5c2d1] hover:bg-white/5 hover:text-white"
          >
            <Home className="h-3.5 w-3.5" />
            Back to Title
          </button>
        </div>
      </div>
    </div>
  );
}
