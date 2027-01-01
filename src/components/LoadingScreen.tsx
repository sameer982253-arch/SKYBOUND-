import { useEffect, useState } from 'react';

const TIPS = [
  'Drag left or right on the lobby hero to inspect your outfit.',
  'Form a 2P Duo or 4P Squad and launch directly into the same sky room.',
  'Tap the Mic icon in the lobby or HUD for real-time squad voice chat.',
  'Use Shift / Dash in mid-air to bridge wide gaps between spires.',
  'Every checkpoint unlocks a distinct architectural tier on your climb.',
];

interface LoadingScreenProps {
  onDone: () => void;
  durationMs?: number;
}

export function LoadingScreen({ onDone, durationMs = 1400 }: LoadingScreenProps) {
  const [progress, setProgress] = useState(0);
  const [tipIndex] = useState(() => Math.floor(Math.random() * TIPS.length));

  useEffect(() => {
    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      // Smooth ease-out curve so loading feels crisp and responsive
      const eased = 1 - Math.pow(1 - t, 2.2);
      setProgress(Math.round(eased * 100));
      if (t >= 1) {
        onDone();
      } else {
        raf = requestAnimationFrame(step);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [onDone, durationMs]);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-between px-6 py-8 sm:py-12 select-none"
      style={{
        background:
          'radial-gradient(circle at 50% 35%, #274a75 0%, #13253e 48%, #09121f 100%)',
      }}
      data-testid="loading-screen"
    >
      {/* Top subtle emblem mark */}
      <div className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.28em] text-[#e8bf68]/80 uppercase">
        <span className="h-px w-8 bg-[#e8bf68]/50" />
        <span>Vertical Expedition</span>
        <span className="h-px w-8 bg-[#e8bf68]/50" />
      </div>

      {/* Center Winged Crest & Title */}
      <div className="flex flex-col items-center gap-3">
        <svg
          viewBox="0 0 380 112"
          className="h-auto w-[250px] sm:w-[340px]"
          aria-label="Skybound"
          role="img"
        >
          <defs>
            <filter id="loadGlow" x="-15%" y="-15%" width="130%" height="130%">
              <feDropShadow dx="0" dy="4" stdDeviation="6" floodColor="#040a14" floodOpacity="0.6" />
            </filter>
          </defs>
          <g filter="url(#loadGlow)">
            <path
              d="M128 24 L168 15 L190 4 L212 15 L252 24 L212 29 L190 38 L168 29 Z"
              fill="#e8bf68"
              stroke="#142235"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path d="M190 9 L198 21 L190 33 L182 21 Z" fill="#faf7f0" />
            <text
              x="190"
              y="92"
              textAnchor="middle"
              fill="#faf7f0"
              stroke="#0f1b2d"
              strokeWidth="4"
              paintOrder="stroke fill"
              fontFamily="Barlow Condensed, system-ui, sans-serif"
              fontWeight="800"
              fontSize="72"
              letterSpacing="6"
            >
              SKYBOUND
            </text>
          </g>
        </svg>
        <p className="max-w-sm text-center text-xs sm:text-sm font-medium text-[#c9d8e8]">
          {TIPS[tipIndex]}
        </p>
      </div>

      {/* Bottom Free Fire-style progress bar */}
      <div className="flex w-full max-w-md flex-col gap-2">
        <div className="flex items-center justify-between text-[11px] font-bold tracking-wider uppercase text-[#e8bf68]">
          <span>Preparing Sky Sanctuary</span>
          <span className="font-mono-num text-[#faf6ec]">{progress}%</span>
        </div>
        <div className="relative h-2 w-full overflow-hidden rounded-full bg-[#09121f]/90 border border-[#e8bf68]/35">
          <div
            className="h-full rounded-full transition-[width] duration-75"
            style={{
              width: `${progress}%`,
              background: 'linear-gradient(90deg, #c99436 0%, #f5d47d 60%, #5eead4 100%)',
            }}
          />
        </div>
      </div>
    </div>
  );
}
