import { useRef, useState } from 'react';
import { ArrowUp, Wind, Zap } from 'lucide-react';
import { PHYSICS } from '../game/physics';
import type { TouchInputState } from '../game/SkyboundEngine';

interface TouchControlsProps {
  touchInput: TouchInputState;
  dashCooldownRatio: number;
  dashAvailable: boolean;
  sprintActive: boolean;
  onToggleSprint: (next: boolean) => void;
  onDash: () => void;
  onUnlockAudio: () => void;
}

const STICK_RADIUS = 46;
const DEADZONE = 0.05;

function safeSetPointerCapture(el: Element, pointerId: number): void {
  try {
    el.setPointerCapture(pointerId);
  } catch {
    // Ignore synthetic/non-active pointer IDs
  }
}

export function TouchControls({
  touchInput,
  dashCooldownRatio,
  dashAvailable,
  sprintActive,
  onToggleSprint,
  onDash,
  onUnlockAudio,
}: TouchControlsProps) {
  const stickPointerId = useRef<number | null>(null);
  const stickOrigin = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lookPointerId = useRef<number | null>(null);
  const lastLookPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lastDashPointerAt = useRef(0);
  const lastSprintPointerAt = useRef(0);
  const lastJumpPointerAt = useRef(0);

  const baseRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);

  const [stickActive, setStickActive] = useState(false);
  const [jumpPressed, setJumpPressed] = useState(false);
  const [dashPressed, setDashPressed] = useState(false);

  const applyStickDom = (ox: number, oy: number, kx: number, ky: number) => {
    if (baseRef.current) {
      baseRef.current.style.transform = `translate3d(${ox - 56}px, ${oy - 56}px, 0)`;
    }
    if (knobRef.current) {
      knobRef.current.style.transform = `translate3d(${kx}px, ${ky}px, 0)`;
    }
  };

  const updateStick = (clientX: number, clientY: number) => {
    let dx = clientX - stickOrigin.current.x;
    let dy = clientY - stickOrigin.current.y;
    const dist = Math.hypot(dx, dy);

    // Floating follow: dragging past STICK_RADIUS glides the joystick base smoothly with the thumb
    if (dist > STICK_RADIUS && dist > 1e-4) {
      const pull = dist - STICK_RADIUS;
      stickOrigin.current.x += (dx / dist) * pull;
      stickOrigin.current.y += (dy / dist) * pull;
      dx = clientX - stickOrigin.current.x;
      dy = clientY - stickOrigin.current.y;
    }

    const clamped = Math.min(Math.hypot(dx, dy), STICK_RADIUS);
    const angle = Math.atan2(dy, dx);
    const kx = clamped > 0 ? Math.cos(angle) * clamped : 0;
    const ky = clamped > 0 ? Math.sin(angle) * clamped : 0;

    // Direct DOM write — zero React re-renders during drag for silky 60/120Hz phones
    applyStickDom(stickOrigin.current.x, stickOrigin.current.y, kx, ky);

    const norm = clamped / STICK_RADIUS;
    if (norm <= DEADZONE) {
      touchInput.moveX = 0;
      touchInput.moveZ = 0;
    } else {
      const scaled = Math.pow((norm - DEADZONE) / (1 - DEADZONE), 1.12);
      touchInput.moveX = Math.cos(angle) * scaled;
      touchInput.moveZ = -Math.sin(angle) * scaled;
    }
  };

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerId.current !== null) return;
    e.stopPropagation();
    onUnlockAudio();
    safeSetPointerCapture(e.currentTarget, e.pointerId);
    stickPointerId.current = e.pointerId;
    stickOrigin.current = { x: e.clientX, y: e.clientY };
    setStickActive(true);
    applyStickDom(e.clientX, e.clientY, 0, 0);
    touchInput.moveX = 0;
    touchInput.moveZ = 0;
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateStick(e.clientX, e.clientY);
  };

  const handleStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerId.current !== e.pointerId) return;
    stickPointerId.current = null;
    touchInput.moveX = 0;
    touchInput.moveZ = 0;
    setStickActive(false);
  };

  // Smooth open-sky look drag on right 50% of viewport
  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== null) return;
    onUnlockAudio();
    safeSetPointerCapture(e.currentTarget, e.pointerId);
    lookPointerId.current = e.pointerId;
    lastLookPos.current = { x: e.clientX, y: e.clientY };
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    const dx = e.clientX - lastLookPos.current.x;
    const dy = e.clientY - lastLookPos.current.y;
    lastLookPos.current = { x: e.clientX, y: e.clientY };
    touchInput.lookDeltaX += dx;
    touchInput.lookDeltaY += dy;
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    lookPointerId.current = null;
  };

  const triggerDash = () => {
    setDashPressed(true);
    onDash();
    window.setTimeout(() => setDashPressed(false), 160);
  };

  const triggerSprint = () => {
    onToggleSprint(!sprintActive);
  };

  const releaseJump = () => {
    touchInput.jumpHeld = false;
    setJumpPressed(false);
  };

  const ringCirc = 2 * Math.PI * 31;
  const dashOffset = ringCirc * dashCooldownRatio;
  const cooldownSec = (dashCooldownRatio * PHYSICS.DASH_COOLDOWN).toFixed(1);

  return (
    <div className="pointer-events-none fixed inset-0 z-10 select-none">
      {/* Free-floating left movement zone: strictly left 50% of screen moves/turns player only */}
      <div
        className="pointer-events-auto absolute bottom-0 left-0 top-14 w-1/2"
        style={{ touchAction: 'none' }}
        onPointerDown={handleStickDown}
        onPointerMove={handleStickMove}
        onPointerUp={handleStickUp}
        onPointerCancel={handleStickUp}
        onLostPointerCapture={handleStickUp}
        role="group"
        aria-label="Movement joystick"
      />

      {/* Right-side touch-look pad: strictly right 50% of screen rotates camera */}
      <div
        className="pointer-events-auto absolute bottom-0 left-1/2 right-0 top-14"
        style={{ touchAction: 'none' }}
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
        onLostPointerCapture={handleLookUp}
        aria-label="Camera look area"
      />

      {/* Subtle idle ring hint when thumb is lifted */}
      {!stickActive && (
        <div
          className="pointer-events-none fixed bottom-5 left-5 flex h-[96px] w-[96px] items-center justify-center rounded-full sm:bottom-7 sm:left-7"
          style={{
            background: 'rgba(15, 24, 38, 0.16)',
            border: '1.5px solid rgba(232, 199, 128, 0.34)',
          }}
        >
          <div
            className="h-[38px] w-[38px] rounded-full"
            style={{
              background: 'rgba(246, 242, 232, 0.36)',
              border: '1.5px solid rgba(17, 27, 43, 0.35)',
            }}
          />
        </div>
      )}

      {/* Active free-floating analog joystick positioned via direct GPU transforms */}
      <div
        ref={baseRef}
        className="pointer-events-none fixed left-0 top-0 flex h-[112px] w-[112px] items-center justify-center rounded-full will-change-transform"
        style={{
          opacity: stickActive ? 1 : 0,
          background: 'rgba(15, 24, 38, 0.36)',
          border: '1.5px solid rgba(232, 199, 128, 0.62)',
        }}
      >
        <div className="h-1.5 w-1.5 rounded-full bg-[#e8bf68]/60" />
        <div
          ref={knobRef}
          className="absolute h-[46px] w-[46px] rounded-full will-change-transform"
          style={{
            background: 'rgba(232, 191, 104, 0.92)',
            border: '2px solid rgba(17, 27, 43, 0.72)',
          }}
        />
      </div>

      {/* Right Ergonomic Action Arc — layered strictly above right look pad */}
      <div className="pointer-events-none fixed bottom-4 right-4 z-20 flex items-end gap-3 sm:bottom-6 sm:right-6 sm:gap-3.5">
        {/* Dash button (Wind) */}
        <button
          type="button"
          data-testid="touch-dash-btn"
          aria-label="Dash"
          aria-pressed={dashPressed}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            lastDashPointerAt.current = performance.now();
            triggerDash();
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (performance.now() - lastDashPointerAt.current < 350) return;
            triggerDash();
          }}
          className={`pointer-events-auto relative flex h-[70px] w-[70px] flex-col items-center justify-center rounded-full shadow-lg transition-transform sm:h-[76px] sm:w-[76px] ${
            dashPressed ? 'scale-90' : 'active:scale-90'
          }`}
          style={{
            touchAction: 'none',
            background: dashAvailable
              ? dashPressed
                ? 'rgba(56, 189, 248, 0.9)'
                : 'rgba(12, 32, 48, 0.78)'
              : 'rgba(15, 24, 38, 0.5)',
            border: dashAvailable
              ? '2px solid rgba(115, 226, 245, 0.92)'
              : '2px solid rgba(115, 226, 245, 0.35)',
            boxShadow: dashAvailable
              ? '0 0 18px rgba(56, 189, 248, 0.32), 0 6px 16px rgba(0, 0, 0, 0.35)'
              : '0 4px 12px rgba(0, 0, 0, 0.3)',
          }}
        >
          <svg
            viewBox="0 0 70 70"
            className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
          >
            <circle
              cx="35"
              cy="35"
              r="31"
              fill="none"
              stroke="rgba(115, 226, 245, 0.18)"
              strokeWidth="3.5"
            />
            <circle
              cx="35"
              cy="35"
              r="31"
              fill="none"
              stroke={dashAvailable ? 'rgba(115, 226, 245, 0.95)' : 'rgba(148, 163, 184, 0.7)'}
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeDasharray={ringCirc}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <Wind
            className={`h-6 w-6 sm:h-7 sm:w-7 ${
              dashAvailable ? 'text-[#73e2f5]' : 'text-[#9cb0c4]'
            }`}
          />
          <span
            className={`mt-0.5 text-[10px] font-extrabold leading-none tracking-wider ${
              dashAvailable ? 'text-[#e0f9ff]' : 'text-[#9cb0c4]'
            }`}
          >
            {dashCooldownRatio > 0.04 ? `${cooldownSec}s` : 'DASH'}
          </span>
        </button>

        {/* Sprint toggle (Zap / Lightning) stacked above large Jump button */}
        <div className="flex flex-col items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            data-testid="touch-sprint-btn"
            aria-label={sprintActive ? 'Sprint on' : 'Sprint off'}
            aria-pressed={sprintActive}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              lastSprintPointerAt.current = performance.now();
              triggerSprint();
            }}
            onClick={(e) => {
              e.stopPropagation();
              if (performance.now() - lastSprintPointerAt.current < 350) return;
              triggerSprint();
            }}
            className="pointer-events-auto flex h-[58px] w-[58px] flex-col items-center justify-center rounded-full shadow-lg transition-all active:scale-90 sm:h-[64px] sm:w-[64px]"
            style={{
              touchAction: 'none',
              background: sprintActive
                ? 'linear-gradient(145deg, #fde047 0%, #eab308 100%)'
                : 'rgba(15, 24, 38, 0.76)',
              border: sprintActive
                ? '2px solid rgba(255, 252, 224, 0.96)'
                : '2px solid rgba(232, 199, 128, 0.65)',
              color: sprintActive ? '#111b2b' : '#f8f2e2',
              boxShadow: sprintActive
                ? '0 0 22px rgba(250, 204, 21, 0.62), 0 6px 14px rgba(0, 0, 0, 0.35)'
                : '0 4px 12px rgba(0, 0, 0, 0.35)',
            }}
          >
            <Zap
              className={`h-5 w-5 sm:h-6 sm:w-6 ${sprintActive ? 'fill-[#111b2b]' : 'text-[#facc15]'}`}
            />
            <span className="mt-0.5 text-[9px] font-extrabold leading-none tracking-wider">
              {sprintActive ? 'ON' : 'RUN'}
            </span>
          </button>

          {/* Extra-large ergonomic Jump button */}
          <button
            type="button"
            data-testid="touch-jump-btn"
            aria-label="Jump"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              lastJumpPointerAt.current = performance.now();
              onUnlockAudio();
              safeSetPointerCapture(e.currentTarget, e.pointerId);
              setJumpPressed(true);
              touchInput.jumpHeld = true;
              touchInput.jumpQueued = true;
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              releaseJump();
            }}
            onPointerCancel={releaseJump}
            onLostPointerCapture={releaseJump}
            onClick={(e) => {
              e.stopPropagation();
              if (performance.now() - lastJumpPointerAt.current < 350) return;
              onUnlockAudio();
              touchInput.jumpQueued = true;
            }}
            className={`pointer-events-auto flex h-[96px] w-[96px] flex-col items-center justify-center rounded-full text-[#111b2b] shadow-xl transition-transform sm:h-[108px] sm:w-[108px] ${
              jumpPressed ? 'scale-90' : 'active:scale-90'
            }`}
            style={{
              touchAction: 'none',
              background: jumpPressed
                ? 'linear-gradient(145deg, #fde68a 0%, #f59e0b 100%)'
                : 'linear-gradient(145deg, rgba(246, 214, 128, 0.96) 0%, rgba(226, 174, 72, 0.94) 100%)',
              border: '3px solid rgba(255, 250, 232, 0.92)',
              boxShadow: jumpPressed
                ? '0 0 26px rgba(251, 191, 36, 0.65), 0 4px 12px rgba(0, 0, 0, 0.4)'
                : '0 8px 22px rgba(0, 0, 0, 0.42), inset 0 2px 4px rgba(255, 255, 255, 0.45)',
            }}
          >
            <ArrowUp className="h-11 w-11 stroke-[3] sm:h-12 sm:w-12" />
            <span className="mt-0.5 text-[11px] font-black leading-none tracking-widest">
              JUMP
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
