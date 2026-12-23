import { useEffect, useRef } from 'react';
import { soundEngine } from '../lib/audio';
import { WheelSegment } from '../types';

interface FortuneWheelProps {
  segments: WheelSegment[];
  rotation: number;
  isSpinning: boolean;
  onSpinClick: () => void;
  disabled?: boolean;
}

export function FortuneWheel({
  segments,
  rotation,
  isSpinning,
  onSpinClick,
  disabled,
}: FortuneWheelProps) {
  const count = Math.max(1, segments.length);
  const sliceAngle = 360 / count;
  const lastTickSliceRef = useRef<number>(-1);
  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const startRotRef = useRef<number>(0);

  // Sync subtle tick sounds during the 4.6s CSS wheel deceleration curve
  useEffect(() => {
    if (!isSpinning) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }
    startTimeRef.current = performance.now();
    const targetRot = rotation;
    const initialRot = startRotRef.current;
    const duration = 4600;

    const easeOutQuart = (t: number) => 1 - Math.pow(1 - t, 4);

    const step = (now: number) => {
      const t = Math.min(1, (now - startTimeRef.current) / duration);
      const currentAngle = initialRot + (targetRot - initialRot) * easeOutQuart(t);
      const normalized = Math.floor(currentAngle / sliceAngle);
      if (normalized !== lastTickSliceRef.current) {
        lastTickSliceRef.current = normalized;
        soundEngine.playTick(Math.round((1 - t) * 180));
      }
      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      }
    };
    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      startRotRef.current = rotation;
    };
  }, [isSpinning, rotation, sliceAngle]);

  useEffect(() => {
    if (!isSpinning) startRotRef.current = rotation;
  }, [isSpinning, rotation]);

  const size = 300;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 126;

  const bulbs = Array.from({ length: 20 });

  return (
    <div className="relative mx-auto flex h-[306px] w-[306px] select-none items-center justify-center">
      {/* Outer golden ambient glow */}
      <div className="pointer-events-none absolute inset-2 rounded-full bg-amber-400/20 blur-xl" />

      {/* Outer brass bezel */}
      <div className="relative h-[300px] w-[300px] rounded-full border-[5px] border-amber-300 bg-gradient-to-b from-[#ffe28a] via-[#d98e0f] to-[#7c4803] p-2 shadow-[0_14px_40px_rgba(0,0,0,0.65)]">
        {/* Marquee bulbs around bezel */}
        {bulbs.map((_, i) => {
          const deg = (i / bulbs.length) * 360;
          const rad = ((deg - 90) * Math.PI) / 180;
          const bx = 145 + Math.cos(rad) * 138;
          const by = 145 + Math.sin(rad) * 138;
          return (
            <span
              key={i}
              style={{ left: `${bx - 4}px`, top: `${by - 4}px` }}
              className={`pointer-events-none absolute h-2 w-2 rounded-full bg-amber-100 shadow-[0_0_8px_#ffd24d] ${
                i % 2 === 0 ? 'bulb-a' : 'bulb-b'
              }`}
            />
          );
        })}

        {/* Rotating wheel disc */}
        <div
          className="h-full w-full overflow-hidden rounded-full bg-[#09153f] shadow-inner"
          style={{
            transform: `rotate(${rotation}deg)`,
            transition: isSpinning ? 'transform 4600ms cubic-bezier(0.12, 0.85, 0.14, 1)' : 'none',
          }}
        >
          <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full">
            <defs>
              <radialGradient id="wheelGloss" cx="50%" cy="35%" r="65%">
                <stop offset="0%" stopColor="rgba(255,255,255,0.22)" />
                <stop offset="100%" stopColor="rgba(0,0,0,0.28)" />
              </radialGradient>
            </defs>
            {segments.map((seg, i) => {
              const startDeg = i * sliceAngle - 90;
              const endDeg = startDeg + sliceAngle;
              const startRad = (startDeg * Math.PI) / 180;
              const endRad = (endDeg * Math.PI) / 180;
              const x1 = cx + radius * Math.cos(startRad);
              const y1 = cy + radius * Math.sin(startRad);
              const x2 = cx + radius * Math.cos(endRad);
              const y2 = cy + radius * Math.sin(endRad);
              const largeArc = sliceAngle > 180 ? 1 : 0;
              const pathD = `M ${cx} ${cy} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z`;
              const midDeg = startDeg + sliceAngle / 2;
              const isLoss = seg.is_loss === 1;
              const shortLabel = isLoss ? 'OMAD' : seg.label.replace(" so'm", '');
              const subLabel = isLoss ? 'KELMADI' : "SO'M";

              return (
                <g key={seg.id}>
                  <path d={pathD} fill={seg.color || '#1D4ED8'} stroke="#fde68a" strokeWidth="1.8" />
                  <path d={pathD} fill="url(#wheelGloss)" />
                  <g transform={`translate(${cx}, ${cy}) rotate(${midDeg})`}>
                    <text
                      x={radius * 0.64}
                      y={-2}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill="#fff8dc"
                      fontSize={isLoss ? '11.5' : '13.5'}
                      fontWeight="800"
                      style={{
                        fontFamily: 'Barlow Condensed, sans-serif',
                        letterSpacing: '0.03em',
                        filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.85))',
                      }}
                    >
                      {shortLabel}
                    </text>
                    <text
                      x={radius * 0.64}
                      y={10}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill={isLoss ? '#fda4af' : '#fde68a'}
                      fontSize="8.5"
                      fontWeight="700"
                      style={{ letterSpacing: '0.08em' }}
                    >
                      {subLabel}
                    </text>
                  </g>
                </g>
              );
            })}
            <circle cx={cx} cy={cy} r={radius} fill="none" stroke="#f59e0b" strokeWidth="3" />
          </svg>
        </div>

        {/* Center interactive golden hub */}
        <button
          type="button"
          onClick={onSpinClick}
          disabled={disabled || isSpinning}
          aria-label="Barabanni aylantirish"
          className="absolute left-1/2 top-1/2 flex h-[68px] w-[68px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-[3px] border-amber-100 bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 text-center font-display text-[13px] font-extrabold leading-tight tracking-wide text-[#1c1002] shadow-[0_6px_18px_rgba(0,0,0,0.6)] transition-transform active:scale-95 disabled:opacity-75"
        >
          {isSpinning ? '•••' : 'OMAD\nSHOU'}
        </button>
      </div>

      {/* Top Pointer Needle */}
      <div className="pointer-events-none absolute -top-2 left-1/2 z-10 -translate-x-1/2 drop-shadow-[0_4px_6px_rgba(0,0,0,0.75)]">
        <svg width="34" height="36" viewBox="0 0 34 36">
          <path d="M17 34L3 6C1.5 3 4 1 7 1H27C30 1 32.5 3 31 6L17 34Z" fill="#ffd24d" stroke="#fff9d6" strokeWidth="2" />
          <circle cx="17" cy="9" r="3.5" fill="#b91c1c" />
        </svg>
      </div>
    </div>
  );
}
