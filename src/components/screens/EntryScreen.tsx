import { Play, Volume2, VolumeX } from 'lucide-react';
import { MarqueeSign } from '../MarqueeSign';

interface EntryScreenProps {
  soundOn: boolean;
  onToggleSound: () => void;
  onEnter: () => void;
}

export function EntryScreen({ soundOn, onToggleSound, onEnter }: EntryScreenProps) {
  return (
    <div className="relative flex min-h-full flex-1 flex-col items-center justify-between px-6 py-10">
      <div className="flex w-full items-center justify-between">
        <span className="text-xs font-semibold tracking-wider text-amber-200/80 uppercase">
          Rasmiy o&apos;yin sayti
        </span>
        <button
          type="button"
          onClick={onToggleSound}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-amber-400/40 bg-[#0b194b]/80 text-amber-300 transition active:scale-95"
          aria-label={soundOn ? "Ovozni o'chirish" : 'Ovozni yoqish'}
        >
          {soundOn ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5 text-slate-300" />}
        </button>
      </div>

      <div className="flex w-full flex-col items-center gap-6 text-center">
        <MarqueeSign />

        <div className="relative">
          <div className="absolute -inset-6 rounded-full bg-amber-400/20 blur-3xl" />
          <img
            src="/src/assets/images/omad_wheel_emblem_1798010036447.jpg"
            alt="Omad Shou barabani"
            referrerPolicy="no-referrer"
            className="relative h-48 w-48 rounded-full border-4 border-amber-300 object-cover shadow-[0_18px_46px_rgba(0,0,0,0.65)]"
          />
        </div>

        <p className="max-w-[290px] text-[15px] leading-relaxed text-blue-100/90">
          Barabanni aylantiring, sovg&apos;a qutisini oching va do&apos;stlaringizni taklif qilib bonuslar yuting!
        </p>
      </div>

      <div className="w-full max-w-[320px] space-y-4">
        <button
          type="button"
          onClick={onEnter}
          className="btn-crimson-gold flex h-14 w-full items-center justify-center gap-2.5 rounded-2xl font-display text-[24px] font-extrabold tracking-wide transition-transform"
        >
          <Play className="h-6 w-6 fill-current" />
          O&apos;YINGA KIRISH
        </button>

        <button
          type="button"
          onClick={onToggleSound}
          className="flex w-full items-center justify-center gap-2 py-2 text-xs font-medium text-amber-200/90 transition hover:text-amber-100"
        >
          <span>O&apos;yin musiqa bilan — ovozni yoqing</span>
          {soundOn ? <Volume2 className="h-4 w-4 text-amber-300" /> : <VolumeX className="h-4 w-4 text-blue-300" />}
        </button>
      </div>
    </div>
  );
}
