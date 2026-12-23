interface MarqueeSignProps {
  title?: string;
  subtitle?: string;
  compact?: boolean;
}

export function MarqueeSign({
  title = 'OMADLI BARABAN',
  subtitle = 'OMAD SHOU',
  compact = false,
}: MarqueeSignProps) {
  const bulbs = Array.from({ length: compact ? 10 : 14 });
  return (
    <div className="relative mx-auto w-full max-w-[340px] select-none">
      <div className="relative rounded-2xl border-2 border-amber-400/90 bg-gradient-to-b from-[#172f7d] via-[#0e1f58] to-[#081236] px-4 py-3 shadow-[0_10px_32px_rgba(245,185,53,0.28)]">
        {/* Top bulbs */}
        <div className="pointer-events-none absolute -top-1.5 left-3 right-3 flex justify-between">
          {bulbs.map((_, i) => (
            <span
              key={`t-${i}`}
              className={`h-2.5 w-2.5 rounded-full bg-amber-200 shadow-[0_0_8px_#ffd24d] ${
                i % 2 === 0 ? 'bulb-a' : 'bulb-b'
              }`}
            />
          ))}
        </div>
        {/* Bottom bulbs */}
        <div className="pointer-events-none absolute -bottom-1.5 left-3 right-3 flex justify-between">
          {bulbs.map((_, i) => (
            <span
              key={`b-${i}`}
              className={`h-2.5 w-2.5 rounded-full bg-amber-200 shadow-[0_0_8px_#ffd24d] ${
                i % 2 === 1 ? 'bulb-a' : 'bulb-b'
              }`}
            />
          ))}
        </div>

        <div className="text-center">
          <div
            className={`font-display font-extrabold tracking-wide marquee-title leading-none ${
              compact ? 'text-[30px]' : 'text-[38px]'
            }`}
          >
            {title}
          </div>
          {subtitle && (
            <div className="mt-1 text-[11px] font-semibold tracking-[0.22em] text-amber-200/85 uppercase">
              {subtitle}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
