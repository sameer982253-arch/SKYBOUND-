import { useState } from 'react';
import {
  Check,
  Crown,
  MapPin,
  Mic,
  MicOff,
  Plus,
  Search,
  Settings,
  Shirt,
  Trophy,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { LOCATIONS } from '../game/levelData';
import { OUTFITS } from '../game/outfits';
import type {
  FriendInfo,
  FriendRequestInfo,
  GameMode,
  GameSettings,
  GraphicsQuality,
  LocationId,
  OutfitId,
  PartyInviteInfo,
  PartyState,
  PlayerDirectoryEntry,
  PlayType,
  RoomSummary,
  SquadSize,
} from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

type ActiveDrawer = 'none' | 'outfit' | 'world' | 'settings' | 'friends' | 'add_friend';

interface LobbyMenuProps {
  callsign: string;
  outfitId: OutfitId;
  mode: GameMode;
  playType: PlayType;
  squadSize: SquadSize;
  locationId: LocationId;
  roomCode: string;
  rooms: RoomSummary[];
  onlineCount: number;
  connected: boolean;
  playerId: string | null;
  settings: GameSettings;
  micOn: boolean;
  speaking: boolean;
  voiceError: string | null;
  friends: FriendInfo[];
  requests: FriendRequestInfo[];
  directory: PlayerDirectoryEntry[];
  party: PartyState | null;
  incomingPartyInvite: PartyInviteInfo | null;
  onCallsignChange: (name: string) => void;
  onOutfitChange: (id: OutfitId) => void;
  onModeChange: (mode: GameMode) => void;
  onPlayTypeChange: (pt: PlayType) => void;
  onSquadSizeChange: (size: SquadSize) => void;
  onLocationChange: (loc: LocationId) => void;
  onRoomCodeChange: (code: string) => void;
  onJoinRoom: () => void;
  onSettingsChange: (next: GameSettings) => void;
  onToggleMic: () => void;
  onOpenLeaderboard: () => void;
  onRefreshDirectory: (search: string) => void;
  onSendFriendRequest: (targetId: string) => void;
  onAcceptFriendRequest: (requestId: string) => void;
  onDeclineFriendRequest: (requestId: string) => void;
  onRemoveFriend: (friendId: string) => void;
  onInviteToParty: (targetId: string) => void;
  onAcceptPartyInvite: (partyId: string) => void;
  onDismissPartyInvite: () => void;
  onLeaveParty: () => void;
  onTogglePartyReady: () => void;
  onKickFromParty: (targetId: string) => void;
  onStart: () => void;
}

export function LobbyMenu({
  callsign,
  outfitId,
  mode,
  playType,
  squadSize,
  locationId,
  roomCode,
  rooms,
  onlineCount,
  connected,
  playerId,
  settings,
  micOn,
  speaking,
  voiceError,
  friends,
  requests,
  directory,
  party,
  incomingPartyInvite,
  onCallsignChange,
  onOutfitChange,
  onModeChange,
  onPlayTypeChange,
  onSquadSizeChange,
  onLocationChange,
  onRoomCodeChange,
  onJoinRoom,
  onSettingsChange,
  onToggleMic,
  onOpenLeaderboard,
  onRefreshDirectory,
  onSendFriendRequest,
  onAcceptFriendRequest,
  onDeclineFriendRequest,
  onRemoveFriend,
  onInviteToParty,
  onAcceptPartyInvite,
  onDismissPartyInvite,
  onLeaveParty,
  onTogglePartyReady,
  onKickFromParty,
  onStart,
}: LobbyMenuProps) {
  const [drawer, setDrawer] = useState<ActiveDrawer>('none');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingName, setEditingName] = useState(false);

  const toggleDrawer = (next: ActiveDrawer) => {
    setDrawer((curr) => (curr === next ? 'none' : next));
    if (next === 'add_friend') {
      onRefreshDirectory(searchQuery);
    }
  };

  const activeLoc = LOCATIONS.find((l) => l.id === locationId) ?? LOCATIONS[0];
  const isInParty = Boolean(party && party.members.length > 0);
  const isLeader = !party || party.leaderId === playerId;
  const selfMember = party?.members.find((m) => m.id === playerId);
  const effectiveSlots: SquadSize = party ? party.maxSize : squadSize;

  const filteredDirectory = directory
    .filter((p) =>
      searchQuery.trim()
        ? p.name.toLowerCase().includes(searchQuery.trim().toLowerCase())
        : true,
    )
    .slice(0, 20);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex h-full w-full flex-col justify-between overflow-hidden p-2.5 sm:p-4 md:p-5 select-none">
      {/* ===================================================================
          TOP BAR: Callsign + Add Friend (20 real players) + Friends + Mic + Settings
         =================================================================== */}
      <div className="flex items-start justify-between gap-2">
        {/* Left: Compact Brand + Editable Callsign Profile */}
        <div className="pointer-events-auto flex items-center gap-2 rounded-xl bg-[#0b1524]/82 px-2.5 py-1.5 sm:px-3 sm:py-2 border border-[#e2c892]/30">
          <div
            className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg border border-[#e8bf68]/60 bg-[#172840]"
            aria-hidden="true"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4 sm:h-5 sm:w-5" fill="none">
              <path d="M2 13L9 10L12 4L15 10L22 13L15 15L12 20L9 15Z" fill="#e8bf68" />
            </svg>
          </div>
          <div className="min-w-0">
            {editingName ? (
              <input
                type="text"
                autoFocus
                maxLength={18}
                value={callsign}
                onChange={(e) => onCallsignChange(e.target.value)}
                onBlur={() => setEditingName(false)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === 'Escape') setEditingName(false);
                }}
                className="w-28 rounded bg-[#07101b] px-1.5 py-0.5 text-xs font-bold text-[#faf6ec] border border-[#e8bf68]/60 focus:outline-none"
              />
            ) : (
              <button
                type="button"
                onClick={() => setEditingName(true)}
                className="block truncate max-w-[110px] sm:max-w-[150px] text-left text-xs sm:text-sm font-extrabold tracking-wide text-[#faf6ec] hover:text-[#f2ce7e]"
                title="Click to edit name"
              >
                {callsign || 'Sky Runner'}
              </button>
            )}
            <div className="flex items-center gap-1.5 text-[10px] font-medium text-[#b4c6d9]">
              <span
                className={`h-1.5 w-1.5 rounded-full ${connected ? 'bg-[#4ade80]' : 'bg-[#f59e0b]'}`}
              />
              <span className="font-mono-num">
                {connected ? `${onlineCount} in room` : 'Connecting'}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Free Fire-style Top Action Icons */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            data-testid="add-friend-tab"
            onClick={() => toggleDrawer('add_friend')}
            className={`flex h-9 items-center gap-1.5 rounded-lg px-2.5 sm:px-3 text-[11px] font-bold tracking-wide border transition-colors ${
              drawer === 'add_friend'
                ? 'bg-[#e8bf68] text-[#111b2b] border-[#f4d484]'
                : 'bg-[#0b1524]/84 text-[#faf6ec] border-[#e2c892]/30 hover:bg-[#16273e]'
            }`}
            title="Add Friend (Live Players)"
          >
            <UserPlus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span className="hidden sm:inline">Add Friend</span>
          </button>

          <button
            type="button"
            data-testid="friends-tab"
            onClick={() => toggleDrawer('friends')}
            className={`relative flex h-9 items-center gap-1.5 rounded-lg px-2.5 sm:px-3 text-[11px] font-bold tracking-wide border transition-colors ${
              drawer === 'friends'
                ? 'bg-[#e8bf68] text-[#111b2b] border-[#f4d484]'
                : 'bg-[#0b1524]/84 text-[#faf6ec] border-[#e2c892]/30 hover:bg-[#16273e]'
            }`}
            title="Friends & Requests"
          >
            <Users className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span className="hidden sm:inline">Friends</span>
            {requests.length > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#ef4444] px-1 text-[9px] font-extrabold text-white">
                {requests.length}
              </span>
            )}
          </button>

          {/* Minimal Mic ON/OFF button only (user requirement) */}
          <button
            type="button"
            data-testid="lobby-mic-btn"
            aria-label={micOn ? 'Turn mic off' : 'Turn mic on'}
            title={voiceError || (micOn ? 'Mic ON' : 'Mic OFF')}
            onClick={onToggleMic}
            className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-all ${
              micOn
                ? speaking
                  ? 'bg-[#0f766e] text-white border-[#5eead4] ring-2 ring-[#5eead4]/70 animate-pulse'
                  : 'bg-[#134e4a] text-[#5eead4] border-[#5eead4]/70'
                : 'bg-[#0b1524]/84 text-[#c9d6e4] border-[#e2c892]/30 hover:bg-[#16273e]'
            }`}
          >
            {micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
          </button>

          <button
            type="button"
            data-testid="settings-btn"
            aria-label="Settings"
            title="Settings"
            onClick={() => toggleDrawer('settings')}
            className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
              drawer === 'settings'
                ? 'bg-[#e8bf68] text-[#111b2b] border-[#f4d484]'
                : 'bg-[#0b1524]/84 text-[#faf6ec] border-[#e2c892]/30 hover:bg-[#16273e]'
            }`}
          >
            <Settings className="h-4 w-4" />
          </button>

          <div className="hidden sm:block">
            <PWAInstallButton />
          </div>
        </div>
      </div>

      {/* Incoming Party Invite Toast */}
      {incomingPartyInvite && (
        <div className="pointer-events-auto fixed left-1/2 top-14 sm:top-16 z-40 flex -translate-x-1/2 items-center gap-3 rounded-xl bg-[#0b1626]/95 px-4 py-2.5 border border-[#e8bf68]/60 shadow-2xl">
          <div className="text-xs">
            <div className="font-bold text-[#faf6ec]">
              {incomingPartyInvite.fromName}{' '}
              <span className="font-normal text-[#b7c7d8]">invited you</span>
            </div>
            <div className="text-[10px] text-[#e8bf68]">
              {incomingPartyInvite.maxSize}P Squad ·{' '}
              {LOCATIONS.find((l) => l.id === incomingPartyInvite.locationId)?.name}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onAcceptPartyInvite(incomingPartyInvite.partyId)}
            className="rounded-md bg-[#4ade80] px-2.5 py-1 text-[11px] font-extrabold text-[#0b1f13] hover:bg-[#86efac]"
          >
            Join
          </button>
          <button
            type="button"
            onClick={onDismissPartyInvite}
            className="rounded-md bg-white/10 p-1 text-[#d1dce8] hover:bg-white/20"
            aria-label="Decline invite"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* ===================================================================
          MIDDLE ROW: Left Icon Rail (Outfit / World / Leaderboard) | Open Hero | Right Squad Panel
         =================================================================== */}
      <div className="flex flex-1 items-center justify-between gap-2 my-1.5 sm:my-2 min-h-0">
        {/* Left Navigation Rail */}
        <div className="pointer-events-auto flex flex-col gap-1.5 sm:gap-2">
          <button
            type="button"
            data-testid="outfit-tab"
            onClick={() => toggleDrawer('outfit')}
            className={`flex w-16 sm:w-20 flex-col items-center gap-0.5 rounded-xl py-2 px-1 border text-[10px] font-bold tracking-wide transition-colors ${
              drawer === 'outfit'
                ? 'bg-[#e8bf68] text-[#111b2b] border-[#f6d98a]'
                : 'bg-[#0b1524]/82 text-[#faf6ec] border-[#e2c892]/28 hover:bg-[#172840]'
            }`}
          >
            <Shirt className="h-4 w-4 sm:h-5 sm:w-5" />
            <span>Outfit</span>
          </button>

          <button
            type="button"
            data-testid="world-tab"
            onClick={() => toggleDrawer('world')}
            className={`flex w-16 sm:w-20 flex-col items-center gap-0.5 rounded-xl py-2 px-1 border text-[10px] font-bold tracking-wide transition-colors ${
              drawer === 'world'
                ? 'bg-[#e8bf68] text-[#111b2b] border-[#f6d98a]'
                : 'bg-[#0b1524]/82 text-[#faf6ec] border-[#e2c892]/28 hover:bg-[#172840]'
            }`}
          >
            <MapPin className="h-4 w-4 sm:h-5 sm:w-5" />
            <span>World</span>
          </button>

          <button
            type="button"
            data-testid="leaderboard-tab"
            onClick={onOpenLeaderboard}
            className="flex w-16 sm:w-20 flex-col items-center gap-0.5 rounded-xl py-2 px-1 bg-[#0b1524]/82 text-[#faf6ec] border border-[#e2c892]/28 text-[10px] font-bold tracking-wide transition-colors hover:bg-[#172840]"
          >
            <Trophy className="h-4 w-4 sm:h-5 sm:w-5 text-[#e8bf68]" />
            <span>Rank</span>
          </button>
        </div>

        {/* Center stays wide open so the live 3D rotating hero is front and center! */}
        <div className="flex-1" />

        {/* Right Free Fire-style Mode, Squad (1P/2P/4P) & START Panel */}
        <div className="pointer-events-auto flex w-[188px] sm:w-[244px] max-h-full flex-col gap-1.5 sm:gap-2 rounded-xl bg-[#0b1524]/84 p-2 sm:p-3 border border-[#e2c892]/30">
          <div className="flex flex-col gap-1.5 sm:gap-2 min-h-0 overflow-y-auto pr-0.5">
          {/* Selected World Pill */}
          <button
            type="button"
            onClick={() => toggleDrawer('world')}
            className="flex items-center justify-between rounded-lg bg-[#142338] px-2.5 py-1.5 text-left border border-white/10 hover:border-[#e8bf68]/50"
          >
            <div className="min-w-0">
              <div className="text-[9px] font-bold uppercase tracking-wider text-[#e8bf68]">
                Selected World
              </div>
              <div className="truncate text-xs font-extrabold text-[#faf6ec]">
                {activeLoc.name}
              </div>
            </div>
            <span className="font-mono-num ml-1 shrink-0 text-[10px] font-semibold text-[#5eead4]">
              {activeLoc.summitAltitude}m
            </span>
          </button>

          {/* Solo / Multiplayer Toggle */}
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#070f1a] p-0.5 border border-white/10">
            <button
              type="button"
              onClick={() => onPlayTypeChange('solo')}
              className={`rounded-md py-1 text-[10px] sm:text-[11px] font-bold transition-colors ${
                playType === 'solo'
                  ? 'bg-[#e8bf68] text-[#111b2b]'
                  : 'text-[#cbd6e2] hover:bg-white/10'
              }`}
            >
              Single Player
            </button>
            <button
              type="button"
              onClick={() => onPlayTypeChange('multiplayer')}
              className={`rounded-md py-1 text-[10px] sm:text-[11px] font-bold transition-colors ${
                playType === 'multiplayer'
                  ? 'bg-[#5eead4] text-[#082026]'
                  : 'text-[#cbd6e2] hover:bg-white/10'
              }`}
            >
              Multiplayer
            </button>
          </div>

          {/* Squad Size Selector & Slots (visible in Multiplayer mode) */}
          {playType === 'multiplayer' && (
            <>
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#070f1a] p-0.5 border border-white/10">
                {([1, 2, 4] as SquadSize[]).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    data-testid={`squad-${sz}`}
                    disabled={!isLeader && isInParty}
                    onClick={() => onSquadSizeChange(sz)}
                    className={`rounded-md py-1 text-[10px] font-extrabold transition-colors disabled:opacity-60 ${
                      effectiveSlots === sz
                        ? 'bg-[#2b4568] text-[#faf6ec] border border-[#5eead4]/50'
                        : 'text-[#9bb0c4] hover:bg-white/10'
                    }`}
                  >
                    {sz === 1 ? 'Solo' : sz === 2 ? 'Duo 2P' : 'Squad 4P'}
                  </button>
                ))}
              </div>

              {effectiveSlots > 1 && (
                <div className="grid grid-cols-2 gap-1">
                  {Array.from({ length: effectiveSlots }).map((_, idx) => {
                    const member = party?.members[idx];
                    if (member) {
                      return (
                        <div
                          key={member.id}
                          className="relative flex items-center gap-1.5 rounded-md bg-[#132238] px-1.5 py-1 border border-white/10"
                        >
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/40"
                            style={{ background: member.color }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-0.5 text-[10px] font-bold text-[#faf6ec] truncate">
                              {member.isLeader && (
                                <Crown className="h-2.5 w-2.5 shrink-0 text-[#f5d47d]" />
                              )}
                              <span className="truncate">
                                {member.id === playerId ? 'You' : member.name}
                              </span>
                            </div>
                          </div>
                          {member.ready && !member.isLeader && (
                            <Check className="h-3 w-3 shrink-0 text-[#4ade80]" />
                          )}
                          {isLeader && member.id !== playerId && (
                            <button
                              type="button"
                              aria-label={`Remove ${member.name}`}
                              onClick={() => onKickFromParty(member.id)}
                              className="text-[#ef4444]/80 hover:text-[#ef4444]"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      );
                    }
                    return (
                      <button
                        key={`empty-${idx}`}
                        type="button"
                        onClick={() => toggleDrawer('friends')}
                        className="flex items-center justify-center gap-1 rounded-md border border-dashed border-[#5eead4]/40 bg-[#0b1829]/70 py-1.5 text-[10px] font-semibold text-[#5eead4] hover:bg-[#12263f]"
                      >
                        <Plus className="h-3 w-3" />
                        Invite
                      </button>
                    );
                  })}
                </div>
              )}

              {isInParty && (
                <button
                  type="button"
                  onClick={onLeaveParty}
                  className="text-center text-[10px] font-semibold text-[#f87171] hover:underline"
                >
                  Leave Squad
                </button>
              )}
            </>
          )}

          {/* Assisted / Classic Difficulty Toggle */}
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#070f1a] p-0.5 border border-white/10">
            {(['assisted', 'classic'] as GameMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onModeChange(m)}
                className={`rounded-md py-1 text-[10px] font-bold capitalize ${
                  mode === m
                    ? 'bg-[#2a3f5c] text-[#f2ce7e]'
                    : 'text-[#9bb0c4] hover:bg-white/10'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          </div>

          {/* Big Free Fire-style START / READY button (always pinned visible!) */}
          {playType === 'multiplayer' && isInParty && !isLeader ? (
            <button
              type="button"
              onClick={onTogglePartyReady}
              className={`shrink-0 w-full rounded-lg py-2 sm:py-2.5 font-display text-lg sm:text-xl font-extrabold tracking-[0.16em] uppercase shadow-lg transition-transform active:scale-[0.98] ${
                selfMember?.ready
                  ? 'bg-[#22c55e] text-[#052e16]'
                  : 'bg-[#e8bf68] text-[#111b2b]'
              }`}
            >
              {selfMember?.ready ? 'READY ✓' : 'READY'}
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onStart}
              className="shrink-0 w-full rounded-lg py-2 sm:py-2.5 font-display text-lg sm:text-xl font-extrabold tracking-[0.18em] text-[#111b2b] shadow-lg transition-transform hover:scale-[1.02] active:scale-[0.98]"
              style={{
                background: 'linear-gradient(180deg, #f5d47d 0%, #d9a038 100%)',
              }}
            >
              START
            </button>
          )}
        </div>
      </div>

      {/* Bottom subtle hint */}
      <div className="hidden sm:flex justify-center">
        <div className="rounded-md bg-[#0b1524]/65 px-3 py-1 text-[11px] font-medium text-[#d8e3ee]">
          Drag hero to rotate · Outfit updates live in 3D
        </div>
      </div>

      {/* ===================================================================
          SLIDE-OVER DRAWERS: Outfit / World / Settings / Friends / Add Friend (20 real players)
         =================================================================== */}
      {drawer !== 'none' && (
        <div
          className="pointer-events-auto fixed left-20 sm:left-24 top-14 sm:top-16 bottom-4 z-30 flex w-[280px] sm:w-[340px] max-w-[calc(100vw-96px)] flex-col rounded-xl bg-[#0b1524]/95 border border-[#e2c892]/35 shadow-2xl overflow-hidden"
          role="dialog"
        >
          <div className="flex items-center justify-between border-b border-white/10 px-3.5 py-2.5">
            <h2 className="font-display text-lg font-extrabold tracking-wider text-[#f2ce7e]">
              {drawer === 'outfit' && 'OUTFIT VAULT'}
              {drawer === 'world' && 'SELECT WORLD'}
              {drawer === 'settings' && 'SETTINGS'}
              {drawer === 'friends' && `FRIENDS (${friends.length})`}
              {drawer === 'add_friend' && 'ADD FRIEND (LIVE)'}
            </h2>
            <button
              type="button"
              onClick={() => setDrawer('none')}
              className="rounded-lg p-1 text-[#c9d6e4] hover:bg-white/10"
              aria-label="Close panel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {/* OUTFIT DRAWER */}
            {drawer === 'outfit' &&
              OUTFITS.map((o) => {
                const active = o.id === outfitId;
                return (
                  <button
                    key={o.id}
                    type="button"
                    data-testid={`outfit-${o.id}`}
                    onClick={() => onOutfitChange(o.id)}
                    className={`flex w-full items-center gap-3 rounded-lg p-2.5 text-left border transition-colors ${
                      active
                        ? 'bg-[#1c304a] border-[#e8bf68]'
                        : 'bg-[#08101c] border-white/10 hover:bg-[#132238]'
                    }`}
                  >
                    <div
                      className="h-10 w-10 shrink-0 rounded-lg border-2 border-white/30"
                      style={{ background: o.swatch }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-[#faf6ec]">{o.name}</span>
                        {active && (
                          <span className="text-[10px] font-bold text-[#e8bf68]">EQUIPPED</span>
                        )}
                      </div>
                      <p className="text-[10px] text-[#9fb2c7] truncate">{o.tagline}</p>
                    </div>
                  </button>
                );
              })}

            {/* WORLD DRAWER */}
            {drawer === 'world' && (
              <>
                {LOCATIONS.map((loc) => {
                  const selected = loc.id === locationId;
                  const count = rooms
                    .filter((r) => r.locationId === loc.id)
                    .reduce((acc, r) => acc + r.playerCount, 0);
                  return (
                    <button
                      key={loc.id}
                      type="button"
                      data-location={loc.id}
                      onClick={() => onLocationChange(loc.id)}
                      className={`flex w-full items-center justify-between rounded-lg p-2.5 text-left border transition-colors ${
                        selected
                          ? 'bg-[#1c304a] border-[#e8bf68]'
                          : 'bg-[#08101c] border-white/10 hover:bg-[#132238]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="h-3 w-3 shrink-0 rounded-full"
                          style={{ background: loc.accentHex }}
                        />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-extrabold text-[#faf6ec]">
                            {loc.name}
                          </div>
                          <div className="truncate text-[10px] text-[#9fb2c7]">{loc.tagline}</div>
                        </div>
                      </div>
                      <div className="ml-2 text-right shrink-0">
                        <div className="font-mono-num text-[10px] font-bold text-[#e8bf68]">
                          {loc.summitAltitude}m
                        </div>
                        <div className="font-mono-num text-[9px] text-[#5eead4]">{count}p</div>
                      </div>
                    </button>
                  );
                })}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onJoinRoom();
                  }}
                  className="mt-2 flex items-center gap-1.5 border-t border-white/10 pt-2.5"
                >
                  <input
                    type="text"
                    value={roomCode}
                    maxLength={10}
                    onChange={(e) =>
                      onRoomCodeChange(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                    }
                    placeholder="ROOM CODE"
                    className="font-mono-num min-w-0 flex-1 rounded-md border border-[#e2c892]/30 bg-[#070f1a] px-2.5 py-1.5 text-xs font-bold text-[#faf6ec] focus:border-[#e8bf68] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-md bg-[#2b4568] px-3 py-1.5 text-xs font-bold text-[#faf6ec] hover:bg-[#385a87]"
                  >
                    Join
                  </button>
                </form>
              </>
            )}

            {/* SETTINGS DRAWER */}
            {drawer === 'settings' && (
              <div className="space-y-3.5 text-xs text-[#e5edf5]">
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="font-semibold">Sound Effects</span>
                    <span className="font-mono-num text-[#e8bf68]">
                      {Math.round(settings.sfxVolume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.sfxVolume}
                    onChange={(e) =>
                      onSettingsChange({ ...settings, sfxVolume: parseFloat(e.target.value) })
                    }
                    className="w-full accent-[#e8bf68]"
                  />
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span className="font-semibold">Wind Ambience</span>
                    <span className="font-mono-num text-[#e8bf68]">
                      {Math.round(settings.windVolume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.windVolume}
                    onChange={(e) =>
                      onSettingsChange({ ...settings, windVolume: parseFloat(e.target.value) })
                    }
                    className="w-full accent-[#e8bf68]"
                  />
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span className="font-semibold">Camera Sensitivity</span>
                    <span className="font-mono-num text-[#e8bf68]">
                      {settings.lookSensitivity.toFixed(1)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={2.0}
                    step={0.1}
                    value={settings.lookSensitivity}
                    onChange={(e) =>
                      onSettingsChange({
                        ...settings,
                        lookSensitivity: parseFloat(e.target.value),
                      })
                    }
                    className="w-full accent-[#e8bf68]"
                  />
                </div>

                <div>
                  <div className="mb-1.5 font-semibold">Graphics Quality</div>
                  <div className="grid grid-cols-3 gap-1">
                    {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => onSettingsChange({ ...settings, graphicsQuality: q })}
                        className={`rounded-md py-1.5 text-[11px] font-bold capitalize border ${
                          settings.graphicsQuality === q
                            ? 'bg-[#e8bf68] text-[#111b2b] border-[#f4d484]'
                            : 'bg-[#070f1a] text-[#c7d6e6] border-white/10 hover:bg-[#132238]'
                        }`}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center justify-between rounded-lg bg-[#08101c] p-2.5 border border-white/10 cursor-pointer">
                  <span className="font-semibold">Show Touch Controls</span>
                  <input
                    type="checkbox"
                    checked={settings.showTouchOnDesktop}
                    onChange={(e) =>
                      onSettingsChange({ ...settings, showTouchOnDesktop: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#e8bf68]"
                  />
                </label>

                <div className="sm:hidden pt-1">
                  <PWAInstallButton />
                </div>
              </div>
            )}

            {/* FRIENDS DRAWER */}
            {drawer === 'friends' && (
              <div className="space-y-2.5">
                {requests.length > 0 && (
                  <div className="space-y-1.5 border-b border-white/10 pb-2.5">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#f87171]">
                      Friend Requests ({requests.length})
                    </div>
                    {requests.map((req) => (
                      <div
                        key={req.id}
                        className="flex items-center justify-between gap-2 rounded-lg bg-[#162336] p-2 border border-[#e8bf68]/30"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-[#faf6ec]">
                            {req.fromName}
                          </div>
                          <div className="text-[10px] text-[#9fb2c7]">wants to be friends</div>
                        </div>
                        <div className="flex gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onAcceptFriendRequest(req.id)}
                            className="rounded bg-[#4ade80] px-2 py-1 text-[10px] font-extrabold text-[#082012]"
                          >
                            Accept
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeclineFriendRequest(req.id)}
                            className="rounded bg-white/10 px-1.5 py-1 text-[10px] text-[#d6e0ea]"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {friends.length === 0 ? (
                  <div className="rounded-lg bg-[#08101c] p-4 text-center text-xs text-[#9fb2c7] border border-white/10">
                    No friends added yet. Open{' '}
                    <button
                      type="button"
                      onClick={() => toggleDrawer('add_friend')}
                      className="font-bold text-[#e8bf68] underline"
                    >
                      Add Friend
                    </button>{' '}
                    to find real players online.
                  </div>
                ) : (
                  friends.map((f) => (
                    <div
                      key={f.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-[#08101c] p-2 border border-white/10"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                            f.online ? 'bg-[#4ade80]' : 'bg-[#64748b]'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-[#faf6ec]">{f.name}</div>
                          <div className="text-[10px] text-[#9fb2c7]">
                            {f.online ? 'Online' : 'Offline'} · Best {f.bestAltitude}m
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {f.online && (
                          <button
                            type="button"
                            onClick={() => onInviteToParty(f.id)}
                            className="rounded bg-[#5eead4] px-2 py-1 text-[10px] font-extrabold text-[#082026] hover:bg-[#99f6e4]"
                          >
                            Invite
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onRemoveFriend(f.id)}
                          aria-label={`Remove ${f.name}`}
                          className="rounded p-1 text-[#9fb2c7] hover:bg-white/10 hover:text-[#f87171]"
                        >
                          <UserMinus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* ADD FRIEND DRAWER (Up to 20 real players — zero mock/fake names) */}
            {drawer === 'add_friend' && (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 rounded-lg bg-[#070f1a] px-2.5 py-1.5 border border-white/15">
                  <Search className="h-3.5 w-3.5 text-[#9fb2c7]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      onRefreshDirectory(e.target.value);
                    }}
                    placeholder="Search real players..."
                    className="w-full bg-transparent text-xs text-[#faf6ec] focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-between text-[10px] text-[#9fb2c7] px-0.5">
                  <span>Showing {filteredDirectory.length} / 20 real players</span>
                  <button
                    type="button"
                    onClick={() => onRefreshDirectory(searchQuery)}
                    className="font-bold text-[#5eead4] hover:underline"
                  >
                    Refresh
                  </button>
                </div>

                {filteredDirectory.length === 0 ? (
                  <div className="rounded-lg bg-[#08101c] p-4 text-center text-xs text-[#9fb2c7] border border-white/10">
                    No other real players are connected right now. Share your link so friends join
                    and appear here automatically!
                  </div>
                ) : (
                  filteredDirectory.map((p) => {
                    const pendingReq = requests.find((r) => r.fromId === p.id);
                    return (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-2 rounded-lg bg-[#08101c] p-2 border border-white/10"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                              p.online ? 'bg-[#4ade80]' : 'bg-[#64748b]'
                            }`}
                          />
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold text-[#faf6ec]">
                              {p.name}
                            </div>
                            <div className="text-[10px] text-[#9fb2c7]">
                              {p.online ? `Online${p.roomCode ? ` · ${p.roomCode}` : ''}` : 'Recent'}{' '}
                              · {p.bestAltitude}m
                            </div>
                          </div>
                        </div>

                        {p.relation === 'friend' ? (
                          <span className="flex items-center gap-1 rounded bg-[#134e4a] px-2 py-1 text-[10px] font-bold text-[#5eead4]">
                            <UserCheck className="h-3 w-3" /> Friend
                          </span>
                        ) : p.relation === 'outgoing' ? (
                          <span className="rounded bg-white/10 px-2 py-1 text-[10px] font-semibold text-[#cbd6e2]">
                            Sent
                          </span>
                        ) : p.relation === 'incoming' && pendingReq ? (
                          <button
                            type="button"
                            onClick={() => onAcceptFriendRequest(pendingReq.id)}
                            className="rounded bg-[#4ade80] px-2 py-1 text-[10px] font-extrabold text-[#082012]"
                          >
                            Accept
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onSendFriendRequest(p.id)}
                            className="rounded bg-[#e8bf68] px-2.5 py-1 text-[10px] font-extrabold text-[#111b2b] hover:bg-[#f2ce7e]"
                          >
                            Add
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
