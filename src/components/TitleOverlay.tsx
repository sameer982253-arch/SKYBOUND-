import { Trophy, Users, MapPin } from 'lucide-react';
import { LOCATIONS } from '../game/levelData';
import { formatTimeMs } from '../game/leaderboard';
import type { GameMode, LeaderboardEntry, LocationId, RoomSummary } from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleOverlayProps {
  mode: GameMode;
  locationId: LocationId;
  roomCode: string;
  rooms: RoomSummary[];
  onlineCount: number;
  connected: boolean;
  connectionError: string | null;
  bestEntry: LeaderboardEntry | null;
  onModeChange: (mode: GameMode) => void;
  onLocationChange: (loc: LocationId) => void;
  onRoomCodeChange: (code: string) => void;
  onJoinRoom: () => void;
  onStart: () => void;
  onOpenLeaderboard: () => void;
}

export function TitleOverlay({
  mode,
  locationId,
  roomCode,
  rooms,
  onlineCount,
  connected,
  connectionError,
  bestEntry,
  onModeChange,
  onLocationChange,
  onRoomCodeChange,
  onJoinRoom,
  onStart,
  onOpenLeaderboard,
}: TitleOverlayProps) {
  const activeLoc = LOCATIONS.find((l) => l.id === locationId) ?? LOCATIONS[0];

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-8 md:p-10">
      {/* Upper Row: Left Title Lockup + Right Compact Biome & Room Controls */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="pointer-events-auto flex max-w-md flex-col items-start gap-3 sm:gap-4">
          {/* Bespoke inline SVG winged compass-crown title lockup */}
          <svg
            viewBox="0 0 380 108"
            className="h-auto w-[220px] sm:w-[300px] md:w-[350px]"
            aria-label="Skybound"
            role="img"
          >
            <defs>
              <filter id="skyboundDrop" x="-10%" y="-15%" width="120%" height="140%">
                <feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="#0b1729" floodOpacity="0.48" />
              </filter>
            </defs>
            <g filter="url(#skyboundDrop)">
              <path
                d="M12 22 L42 15 L52 6 L62 15 L92 22 L66 26 L52 34 L38 26 Z"
                fill={activeLoc.accentHex}
                stroke="#18273c"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <path d="M52 10 L58 20 L52 29 L46 20 Z" fill="#f7f4eb" />
              <line x1="104" y1="21" x2="210" y2="21" stroke={activeLoc.accentHex} strokeWidth="1.5" strokeOpacity="0.78" />
              <text
                x="6"
                y="88"
                fill="#faf7f0"
                stroke="#142235"
                strokeWidth="4"
                paintOrder="stroke fill"
                fontFamily="Barlow Condensed, system-ui, sans-serif"
                fontWeight="800"
                fontSize="74"
                letterSpacing="5"
              >
                SKYBOUND
              </text>
            </g>
          </svg>

          {/* Compact mode segmented selector */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-[#0f1826]/82 p-1 border border-[#e2c892]/30">
              <button
                type="button"
                onClick={() => onModeChange('assisted')}
                className={`whitespace-nowrap rounded-md px-3 py-1 text-xs font-semibold tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f0c86d] ${
                  mode === 'assisted'
                    ? 'bg-[#e8bf68] text-[#111b2b]'
                    : 'text-[#e9e4d6] hover:bg-white/10'
                }`}
              >
                Assisted
              </button>
              <button
                type="button"
                onClick={() => onModeChange('classic')}
                className={`whitespace-nowrap rounded-md px-3 py-1 text-xs font-semibold tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f0c86d] ${
                  mode === 'classic'
                    ? 'bg-[#e8bf68] text-[#111b2b]'
                    : 'text-[#e9e4d6] hover:bg-white/10'
                }`}
              >
                Classic
              </button>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg bg-[#0f1826]/78 px-2.5 py-1.5 text-[11px] font-semibold text-[#e9e4d6] border border-white/15">
              <Users className="h-3.5 w-3.5 text-[#5eead4]" />
              <span className="font-mono-num">
                {connected ? `${onlineCount} online` : 'Connecting'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onStart();
              }}
              className="whitespace-nowrap rounded-lg bg-[#e8bf68] px-7 py-2.5 font-display text-xl sm:text-2xl font-extrabold tracking-[0.14em] text-[#111b2b] shadow-lg transition-transform duration-150 hover:scale-[1.02] hover:bg-[#f2ce7e] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              PLAY
            </button>
            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#0f1826]/86 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-[#f6f1e4] border border-[#e2c892]/35 transition-colors hover:bg-[#19283e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f0c86d]"
            >
              <Trophy className="h-4 w-4 text-[#e8bf68]" />
              Leaderboard
            </button>
            <PWAInstallButton />
          </div>

          {bestEntry && (
            <div className="hud-text-shadow flex items-center gap-2 text-xs font-medium text-[#f7f2e6]">
              <span>Best ({activeLoc.name})</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">
                {bestEntry.summitReached
                  ? `Summit ${formatTimeMs(bestEntry.elapsedMs)}`
                  : `${bestEntry.altitude}m`}
              </span>
            </div>
          )}
        </div>

        {/* Right Side: Location Switcher & Live Multiplayer Room Input */}
        <div className="pointer-events-auto flex w-full max-w-[270px] flex-col gap-2 rounded-xl bg-[#0e1725]/82 p-3 border border-[#e2c892]/28 sm:w-[270px]">
          <div className="flex items-center justify-between text-[11px] font-semibold tracking-wider text-[#d9c79c]">
            <span className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-[#e8bf68]" />
              Location
            </span>
            <span className="font-mono-num text-[#b8c6d6]">{activeLoc.summitAltitude}m</span>
          </div>

          <div className="flex flex-col gap-1.5">
            {LOCATIONS.map((loc) => {
              const selected = loc.id === locationId;
              const locPlayers = rooms
                .filter((r) => r.locationId === loc.id)
                .reduce((acc, r) => acc + r.playerCount, 0);
              return (
                <button
                  key={loc.id}
                  type="button"
                  data-location={loc.id}
                  onClick={() => onLocationChange(loc.id)}
                  className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-left transition-colors border ${
                    selected
                      ? 'bg-[#1e2f47] border-[#e8bf68]/70 text-[#faf7f0]'
                      : 'bg-[#0b121e]/65 border-white/10 text-[#d8e0e8] hover:bg-[#162336]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ background: loc.accentHex }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold tracking-wide">{loc.name}</div>
                      <div className="truncate text-[10px] text-[#9fb0c3]">{loc.tagline}</div>
                    </div>
                  </div>
                  <span className="font-mono-num ml-2 shrink-0 text-[10px] text-[#b7c7d6]">
                    {locPlayers}p
                  </span>
                </button>
              );
            })}
          </div>

          {/* Room Code Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onJoinRoom();
            }}
            className="mt-1 flex items-center gap-1.5 border-t border-white/10 pt-2"
          >
            <input
              type="text"
              value={roomCode}
              maxLength={10}
              aria-label="Multiplayer room code"
              onChange={(e) => onRoomCodeChange(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              placeholder="ROOM CODE"
              className="font-mono-num min-w-0 flex-1 rounded-md border border-[#e2c892]/30 bg-[#09101b] px-2 py-1.5 text-xs font-semibold tracking-wider text-[#faf6ec] focus:border-[#e8bf68] focus:outline-none"
            />
            <button
              type="submit"
              className="shrink-0 rounded-md bg-[#223854] px-3 py-1.5 text-[11px] font-bold tracking-wide text-[#f4ecda] border border-[#e2c892]/30 hover:bg-[#2d496c]"
            >
              Join
            </button>
          </form>
          {connectionError && (
            <div className="text-[10px] text-[#ff9f87]">{connectionError}</div>
          )}
        </div>
      </div>

      {/* Single flat bottom control-hint line */}
      <div className="hidden sm:flex items-center justify-center">
        <div
          className="px-4 py-1.5 rounded-md text-xs font-semibold tracking-wide text-[#faf6ec]"
          style={{
            background: 'rgba(13, 22, 36, 0.58)',
            textShadow: '0 1px 2px rgba(6, 12, 22, 0.6)',
          }}
        >
          WASD Move · Space Jump · Shift Dash · Drag Camera · P Pause
        </div>
      </div>
    </div>
  );
}
