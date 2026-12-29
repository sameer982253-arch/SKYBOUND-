import { useRef, useState } from 'react';
import { ArrowUp, Wind, Zap } from 'lucide-react';
import type { TouchInputState } from '../game/SkyboundEngine';

interface TouchControlsProps {
  touchInput: TouchInputState;
  dashCooldownRatio: number;
  dashAvailable: boolean;
}

const STICK_RADIUS = 44;

export function TouchControls({
  touchInput,
  dashCooldownRatio,
  dashAvailable,
}: TouchControlsProps) {
  const stickPointerId = useRef<number | null>(null);
  const stickOrigin = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lookPointerId = useRef<number | null>(null);
  const lastLookPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });
  const [sprintLocked, setSprintLocked] = useState(false);

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerId.current !== null) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    stickPointerId.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    stickOrigin.current = {
      x: rect.left + rect.width * 0.5,
      y: rect.top + rect.height * 0.5,
    };
    updateStick(e.clientX, e.clientY);
  };

  const updateStick = (clientX: number, clientY: number) => {
    const dx = clientX - stickOrigin.current.x;
    const dy = clientY - stickOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, STICK_RADIUS);
    const angle = Math.atan2(dy, dx);
    const kx = clamped > 0 ? Math.cos(angle) * clamped : 0;
    const ky = clamped > 0 ? Math.sin(angle) * clamped : 0;
    setKnob({ x: kx, y: ky, active: true });

    const norm = clamped / STICK_RADIUS;
    if (norm < 0.12) {
      touchInput.moveX = 0;
      touchInput.moveZ = 0;
    } else {
      touchInput.moveX = Math.cos(angle) * norm;
      touchInput.moveZ = -Math.sin(angle) * norm;
    }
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
    setKnob({ x: 0, y: 0, active: false });
  };

  // Smooth open-sky look drag on right half
  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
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

  const ringCirc = 2 * Math.PI * 25;
  const dashOffset = ringCirc * dashCooldownRatio;

  return (
    <div className="pointer-events-none fixed inset-0 z-10">
      {/* Invisible right-side touch-look pad */}
      <div
        className="pointer-events-auto absolute right-0 top-14 bottom-0 left-[38%]"
        style={{ touchAction: 'none' }}
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
        aria-label="Camera look area"
      />

      {/* Left Virtual Analog Joystick */}
      <div
        className="pointer-events-auto absolute bottom-5 left-5 flex h-[124px] w-[124px] items-center justify-center rounded-full sm:bottom-7 sm:left-7"
        style={{
          touchAction: 'none',
          background: knob.active ? 'rgba(15, 24, 38, 0.56)' : 'rgba(15, 24, 38, 0.36)',
          border: '1.5px solid rgba(232, 199, 128, 0.45)',
        }}
        onPointerDown={handleStickDown}
        onPointerMove={handleStickMove}
        onPointerUp={handleStickUp}
        onPointerCancel={handleStickUp}
        role="group"
        aria-label="Movement joystick"
      >
        {/* Crosshair ticks */}
        <div className="pointer-events-none h-2 w-2 rounded-full bg-[#e8bf68]/45" />
        {/* Thumb knob */}
        <div
          className="pointer-events-none absolute h-[52px] w-[52px] rounded-full shadow-md"
          style={{
            background: knob.active
              ? 'rgba(232, 191, 104, 0.92)'
              : 'rgba(246, 242, 232, 0.72)',
            border: '2px solid rgba(17, 27, 43, 0.7)',
            transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
            transition: knob.active ? 'none' : 'transform 140ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        />
      </div>

      {/* Right Ergonomic Action Arc */}
      <div className="pointer-events-none absolute bottom-5 right-5 flex items-end gap-3 sm:bottom-7 sm:right-7">
        {/* Dash button with live circular cooldown gauge */}
        <button
          type="button"
          aria-label="Dash"
          onPointerDown={(e) => {
            e.stopPropagation();
            touchInput.dashQueued = true;
          }}
          className="pointer-events-auto relative flex h-[60px] w-[60px] items-center justify-center rounded-full text-[#f6f1e4] active:scale-95"
          style={{
            touchAction: 'none',
            background: dashAvailable
              ? 'rgba(15, 24, 38, 0.76)'
              : 'rgba(15, 24, 38, 0.45)',
            border: '1.5px solid rgba(115, 226, 245, 0.58)',
          }}
        >
          <svg viewBox="0 0 60 60" className="pointer-events-none absolute inset-0 h-full w-full -rotate-90">
            <circle
              cx="30"
              cy="30"
              r="25"
              fill="none"
              stroke="rgba(115, 226, 245, 0.85)"
              strokeWidth="3"
              strokeDasharray={ringCirc}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <Wind className={`h-6 w-6 ${dashAvailable ? 'text-[#73e2f5]' : 'text-[#8ba0b4]'}`} />
        </button>

        <div className="flex flex-col items-center gap-2.5">
          {/* Sprint toggle */}
          <button
            type="button"
            aria-label={sprintLocked ? 'Sprint on' : 'Sprint off'}
            onPointerDown={(e) => {
              e.stopPropagation();
              const next = !sprintLocked;
              setSprintLocked(next);
              touchInput.sprint = next;
            }}
            className="pointer-events-auto flex h-[46px] w-[46px] items-center justify-center rounded-full active:scale-95"
            style={{
              touchAction: 'none',
              background: sprintLocked
                ? 'rgba(232, 191, 104, 0.92)'
                : 'rgba(15, 24, 38, 0.65)',
              border: '1.5px solid rgba(226, 200, 146, 0.48)',
              color: sprintLocked ? '#111b2b' : '#f6f1e4',
            }}
          >
            <Zap className="h-5 w-5" />
          </button>

          {/* Primary Jump button */}
          <button
            type="button"
            aria-label="Jump"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              touchInput.jumpHeld = true;
              touchInput.jumpQueued = true;
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              touchInput.jumpHeld = false;
            }}
            onPointerCancel={() => {
              touchInput.jumpHeld = false;
            }}
            className="pointer-events-auto flex h-[76px] w-[76px] items-center justify-center rounded-full text-[#111b2b] shadow-lg active:scale-95"
            style={{
              touchAction: 'none',
              background: 'rgba(232, 191, 104, 0.92)',
              border: '2px solid rgba(255, 248, 224, 0.78)',
            }}
          >
            <ArrowUp className="h-9 w-9 stroke-[2.75]" />
          </button>
        </div>
      </div>
    </div>
  );
}
