import { Volume2, VolumeX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { MarqueeSign } from '../MarqueeSign';

interface SplashScreenProps {
  soundOn: boolean;
  onToggleSound: () => void;
  onDone: () => void;
}

export function SplashScreen({ soundOn, onToggleSound, onDone }: SplashScreenProps) {
  const [progress, setProgress] = useState(14);
  const [audioPct, setAudioPct] = useState(12);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(timer);
          return 100;
        }
        if (prev < 78) return prev + 14;
        if (prev < 88) return prev + 6;
        return Math.min(100, prev + 8);
      });
      setAudioPct((prev) => Math.min(100, prev + 16));
    }, 180);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (progress >= 100) {
      const timeout = window.setTimeout(onDone, 280);
      return () => clearTimeout(timeout);
    }
  }, [progress, onDone]);

  const statusText =
    progress < 45
      ? 'Sahna tayyorlanmoqda...'
      : progress < 80
      ? 'Baraban yuklanmoqda...'
      : progress < 100
      ? `Deyarli tayyor! ${progress}%`
      : 'Tayyor! 100%';

  return (
    <div className="relative flex min-h-full flex-1 flex-col items-center justify-between px-6 py-10">
      <div className="flex w-full justify-end">
        <button
          type="button"
          onClick={onToggleSound}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-amber-400/40 bg-[#0b194b]/80 text-amber-300 transition active:scale-95"
          aria-label={soundOn ? "Ovozni o'chirish" : 'Ovozni yoqish'}
        >
          {soundOn ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5 text-slate-300" />}
        </button>
      </div>

      <div className="flex w-full flex-col items-center gap-7">
        <MarqueeSign />

        <div className="relative animate-float">
          <div className="absolute -inset-4 rounded-full bg-amber-400/20 blur-2xl" />
          <img
            src="/src/assets/images/omad_wheel_emblem_1798010036447.jpg"
            alt="Omadli Baraban"
            referrerPolicy="no-referrer"
            className="relative h-40 w-40 rounded-full border-4 border-amber-300/90 object-cover shadow-[0_14px_38px_rgba(0,0,0,0.6)]"
          />
        </div>
      </div>

      <div className="w-full max-w-[320px] space-y-4">
        <div>
          <div className="mb-1.5 flex items-center justify-between text-sm font-semibold">
            <span className="text-amber-100">{statusText}</span>
            <span className="text-amber-300 tabular-nums">{progress}%</span>
          </div>
          <div className="h-3.5 w-full overflow-hidden rounded-full border border-amber-400/50 bg-[#071030] p-0.5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-400 transition-all duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <div className="text-center text-xs font-medium text-blue-200/85 tabular-nums">
          {audioPct < 100 ? `Musiqa yuklanmoqda... ${audioPct}%` : 'Musiqa va effektlar tayyor'}
        </div>
      </div>
    </div>
  );
}
