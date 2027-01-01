import type { RefObject } from 'react';
import { Copy, Flag, Gamepad2, Mic, MicOff, Pause, RotateCcw, Users, Volume2, VolumeX } from 'lucide-react';
import { getLocation } from '../game/levelData';
import { formatTimeMs } from '../game/leaderboard';
import type { HudSnapshot, MultiplayerStatus } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  micOn: boolean;
  speaking: boolean;
  touchEnabled: boolean;
  mpStatus: MultiplayerStatus;
  callsign: string;
  nameplatesContainerRef: RefObject<HTMLDivElement | null>;
  railDotRef: RefObject<HTMLDivElement | null>;
  railPeakRef: RefObject<HTMLDivElement | null>;
  railFillRef: RefObject<HTMLDivElement | null>;
  onCopyRoom: () => void;
  onToggleTouch: () => void;
  onToggleMic: () => void;
  onToggleMute: () => void;
  onCheckpointReturn: () => void;
  onRestart: () => void;
  onPause: () => void;
}

export function GameHud({
  hud,
  muted,
  micOn,
  speaking,
  touchEnabled,
  mpStatus,
  callsign,
  nameplatesContainerRef,
  railDotRef,
  railPeakRef,
  railFillRef,
  onCopyRoom,
  onToggleTouch,
  onToggleMic,
  onToggleMute,
  onCheckpointReturn,
  onRestart,
  onPause,
}: GameHudProps) {
  const activeLoc = getLocation(hud.locationId);
  const checkpoints = activeLoc.platforms
    .filter((p) => p.kind === 'checkpoint')
    .sort((a, b) => (a.checkpointIndex ?? 0) - (b.checkpointIndex ?? 0));

  const standings = [
    {
      id: '__self__',
      name: callsign || 'You',
      altitude: hud.altitude,
      color: mpStatus.playerColor || '#e8bf68',
      isSelf: true,
    },
    ...mpStatus.players.map((p) => ({
      id: p.id,
      name: p.name,
      altitude: p.altitude,
      color: p.color,
      isSelf: false,
    })),
  ]
    .sort((a, b) => b.altitude - a.altitude)
    .slice(0, 4);

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
      {/* Projected 3D Remote Player Overhead Nameplates (updated directly via ref, zero 60Hz re-renders) */}
      <div
        ref={nameplatesContainerRef}
        className="pointer-events-none fixed inset-0 overflow-hidden"
        aria-hidden="true"
      />

      {/* Top Perimeter Row */}
      <div className="relative z-10 flex items-start justify-between gap-3">
        {/* Top-Left Compact Altitude & Run Cluster */}
        <div
          className="flex flex-col gap-1 rounded-lg px-2.5 py-1.5 sm:px-3.5 sm:py-2"
          style={{
            background: 'rgba(12, 20, 32, 0.62)',
            border: '1px solid rgba(226, 200, 146, 0.24)',
          }}
        >
          <div className="flex items-end gap-3 sm:gap-5">
            <div className="flex flex-col leading-none">
              <span
                className="text-[10px] sm:text-[11px] font-semibold tracking-wider"
                style={{ color: hud.zoneAccent }}
              >
                {hud.locationName} · {hud.zoneName}
              </span>
              <div className="mt-0.5 flex items-baseline gap-1">
                <span
                  className="font-display text-2xl font-extrabold leading-none tracking-tight text-[#faf7f0] sm:text-4xl lg:text-5xl"
                  data-testid="hud-altitude"
                >
                  {hud.altitude}
                </span>
                <span className="font-display text-sm font-bold text-[#e8bf68] sm:text-lg">
                  / {hud.summitAltitude}m
                </span>
              </div>
            </div>

            <div className="mb-0.5 flex items-center gap-2.5 text-xs font-medium text-[#f5f0e4] sm:mb-1 sm:gap-3">
              <div className="flex flex-col">
                <span className="text-[9px] sm:text-[10px] tracking-wider text-[#cfd6de]">Time</span>
                <span className="font-mono-num text-xs sm:text-sm font-semibold">
                  {formatTimeMs(hud.elapsedMs)}
                </span>
              </div>
              <div className="h-5 w-px bg-white/25" aria-hidden="true" />
              <div className="flex flex-col">
                <span className="text-[9px] sm:text-[10px] tracking-wider text-[#cfd6de]">Falls</span>
                <span className="font-mono-num text-xs sm:text-sm font-semibold">{hud.falls}</span>
              </div>
            </div>
          </div>

          {/* Slim horizontal summit bar on mobile/tablet where vertical rail is tucked away */}
          <div
            className={`relative h-1 w-full overflow-hidden rounded-full bg-[#0f1826]/80 ${
              touchEnabled ? 'lg:hidden' : 'sm:hidden'
            }`}
            aria-hidden="true"
          >
            <div
              className="h-full rounded-full bg-[#e8bf68] transition-[width] duration-150"
              style={{
                width: `${Math.min(100, Math.round((hud.altitude / Math.max(1, hud.summitAltitude)) * 100))}%`,
              }}
            />
          </div>
        </div>

        {/* Top-Right Compact Utility Icon Buttons + Live Room Standings */}
        <div className="flex flex-col items-end gap-2">
          <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              tabIndex={-1}
              aria-label="Copy room code"
              title="Copy Room Code"
              onClick={(e) => {
                e.currentTarget.blur();
                onCopyRoom();
              }}
              className="hud-surface flex h-9 sm:h-10 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-bold tracking-wider text-[#faf6ec] transition-colors hover:bg-[#1b2b42]"
            >
              <Users className="h-3.5 w-3.5 text-[#5eead4]" />
              <span className="font-mono-num">{mpStatus.roomCode}</span>
              <span className="font-mono-num text-[#a9c2d4]">
                ({mpStatus.connected ? mpStatus.onlineCount : 0})
              </span>
              <Copy className="h-3 w-3 text-[#c9b484]" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label={touchEnabled ? 'Hide touch controls' : 'Show touch controls'}
              title="Touch Controls"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleTouch();
              }}
              className={`hud-surface flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg transition-colors hover:bg-[#1b2b42] ${
                touchEnabled ? 'text-[#e8bf68]' : 'text-[#e8e3d6]'
              }`}
            >
              <Gamepad2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-mic-btn"
              aria-label={micOn ? 'Turn mic off' : 'Turn mic on'}
              title={micOn ? 'Mic ON' : 'Mic OFF'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMic();
              }}
              className={`hud-surface flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg transition-all hover:bg-[#1b2b42] ${
                micOn
                  ? speaking
                    ? 'text-white bg-[#0f766e] ring-2 ring-[#5eead4] animate-pulse'
                    : 'text-[#5eead4]'
                  : 'text-[#e8e3d6]'
              }`}
            >
              {micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              title="Mute (M)"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="hud-surface flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg text-[#e8e3d6] transition-colors hover:bg-[#1b2b42]"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            {hud.mode === 'assisted' && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="Return to checkpoint"
                title="Checkpoint (C)"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onCheckpointReturn();
                }}
                className="hud-surface flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg text-[#e8e3d6] transition-colors hover:bg-[#1b2b42]"
              >
                <Flag className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              tabIndex={-1}
              aria-label="Restart climb"
              title="Restart (R)"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="hud-surface flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg text-[#e8e3d6] transition-colors hover:bg-[#1b2b42]"
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause game"
              title="Pause (P)"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="hud-surface flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg text-[#e8e3d6] transition-colors hover:bg-[#1b2b42]"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>

          {/* Live Room Standings (shown when online players are present) */}
          {standings.length > 1 && (
            <div
              className="hidden sm:flex min-w-[168px] flex-col gap-1 rounded-lg px-2.5 py-2 text-[11px]"
              style={{
                background: 'rgba(12, 20, 32, 0.56)',
                border: '1px solid rgba(226, 200, 146, 0.18)',
              }}
            >
              {standings.map((p, idx) => (
                <div
                  key={p.id}
                  className={`flex items-center justify-between gap-2 ${
                    p.isSelf ? 'font-bold text-[#f4cf7a]' : 'text-[#dbe4ee]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-mono-num text-[10px] text-[#9bb0c4]">{idx + 1}</span>
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ background: p.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate max-w-[92px]">{p.isSelf ? 'You' : p.name}</span>
                  </div>
                  <span className="font-mono-num shrink-0">{p.altitude}m</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Transient Zone / Checkpoint Notification Toast */}
      {hud.toast && (
        <div
          key={hud.toast.id}
          className="animate-toast pointer-events-none fixed left-1/2 top-16 flex flex-col items-center rounded-lg px-5 py-2 text-center hud-surface"
        >
          <span className="font-display text-xl font-bold tracking-wider text-[#f2ce7e]">
            {hud.toast.title}
          </span>
          <span className="text-xs text-[#e8e3d6]">{hud.toast.subtitle}</span>
        </div>
      )}

      {/* Right-Edge Slender Vertical Altitude Rail */}
      <div
        className={`pointer-events-none fixed right-3 top-1/2 -translate-y-1/2 flex-col items-center gap-1.5 ${
          touchEnabled ? 'hidden lg:flex' : 'hidden sm:flex'
        }`}
        aria-hidden="true"
      >
        <span className="hud-text-shadow font-mono-num text-[10px] font-semibold text-[#f2ce7e]">
          {hud.summitAltitude}m
        </span>
        <div className="relative h-44 w-1.5 rounded-full bg-[#0f1826]/65 border border-[#e2c892]/35">
          <div
            ref={railFillRef}
            className="absolute bottom-0 left-0 right-0 rounded-full bg-[#e8bf68]/85"
            style={{ height: '0%' }}
          />
          {checkpoints.map((cp) => {
            const pct = Math.round((cp.y / hud.summitAltitude) * 100);
            const lit = (cp.checkpointIndex ?? 0) <= hud.checkpointIndex;
            return (
              <div
                key={cp.id}
                className="absolute left-1/2 h-2 w-2 -translate-x-1/2 translate-y-1/2 rotate-45 border border-[#111b2b]"
                style={{
                  bottom: `${pct}%`,
                  background: lit ? '#ffd578' : '#6c8094',
                }}
              />
            );
          })}
          <div
            ref={railPeakRef}
            className="absolute left-1/2 h-0.5 w-3.5 -translate-x-1/2 bg-[#73e2f5]"
            style={{ bottom: '0%' }}
          />
          <div
            ref={railDotRef}
            className="absolute left-1/2 h-3 w-3 -translate-x-1/2 translate-y-1/2 rounded-full bg-[#faf7f0] border-2 border-[#111b2b] shadow"
            style={{ bottom: '0%' }}
          />
        </div>
        <span className="hud-text-shadow font-mono-num text-[10px] text-[#e8e3d6]/85">0m</span>
      </div>

      {/* Bottom Desktop Dash Readiness Hint */}
      {!touchEnabled && (
        <div className="flex items-end justify-between text-xs text-[#faf6ec]">
          <div
            className="flex items-center gap-2 rounded-md px-2.5 py-1"
            style={{ background: 'rgba(11, 19, 32, 0.62)' }}
          >
            <span className="font-semibold">Dash</span>
            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[#0f1826]/85 border border-white/25">
              <div
                className="h-full bg-[#73e2f5]"
                style={{
                  width: `${Math.round((1 - hud.dashCooldownRatio) * 100)}%`,
                }}
              />
            </div>
            <span className="text-[11px] text-[#d8e0e8]">Shift</span>
          </div>
          <div
            className="hidden rounded-md px-2.5 py-1 text-[11px] tracking-wide text-[#faf6ec]/95 md:block"
            style={{ background: 'rgba(11, 19, 32, 0.62)' }}
          >
            Drag to Look · Q/E Orbit · Space Jump
          </div>
        </div>
      )}
    </div>
  );
}
