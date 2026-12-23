import { ArrowLeft, Gift, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { soundEngine } from '../../lib/audio';
import { triggerHaptic } from '../../lib/telegram';
import { GiftBoxOutcome } from '../../types';
import { ConfettiBurst } from '../ConfettiBurst';

interface GiftBoxScreenProps {
  ready: boolean;
  onOpenBox: (index: number) => Promise<GiftBoxOutcome | null>;
  onBack: () => void;
}

const BOX_ASSETS = [
  {
    name: 'Qizil quti',
    src: '/src/assets/images/gift_box_red_1798010036953.jpg',
    ring: 'border-rose-400/70 shadow-[0_10px_28px_rgba(244,63,94,0.3)]',
  },
  {
    name: 'Binafsha quti',
    src: '/src/assets/images/gift_box_purple_1798010036063.jpg',
    ring: 'border-purple-400/70 shadow-[0_10px_28px_rgba(168,85,247,0.3)]',
  },
  {
    name: 'Yashil quti',
    src: '/src/assets/images/gift_box_green_1798010036792.jpg',
    ring: 'border-emerald-400/70 shadow-[0_10px_28px_rgba(16,185,129,0.3)]',
  },
];

export function GiftBoxScreen({ ready, onOpenBox, onBack }: GiftBoxScreenProps) {
  const [openingIdx, setOpeningIdx] = useState<number | null>(null);
  const [outcome, setOutcome] = useState<GiftBoxOutcome | null>(null);
  const [confetti, setConfetti] = useState(false);

  const handlePick = async (idx: number) => {
    if (!ready || openingIdx !== null || outcome) return;
    setOpeningIdx(idx);
    soundEngine.playGiftPop();
    triggerHaptic('medium');
    const res = await onOpenBox(idx);
    window.setTimeout(() => {
      setOpeningIdx(null);
      if (res) {
        setOutcome(res);
        soundEngine.playWin();
        triggerHaptic('success');
        setConfetti(true);
        window.setTimeout(() => setConfetti(false), 2600);
      }
    }, 650);
  };

  return (
    <div className="relative flex flex-1 flex-col px-4 pb-6 pt-3">
      <ConfettiBurst active={confetti} />

      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-white/10 px-3 text-[13px] font-semibold text-blue-100 hover:bg-white/15"
        >
          <ArrowLeft className="h-4 w-4" />
          Orqaga
        </button>
      </div>

      <div className="mt-5 text-center">
        <h1 className="font-display text-[36px] font-extrabold tracking-wide marquee-title leading-none">
          SOVG&apos;A QUTISI
        </h1>
        <p className="mt-2 text-[14px] text-blue-100/90">
          {outcome
            ? `Sizning yutug'ingiz: ${outcome.reward.label}`
            : ready
            ? 'Uchta qutidan birini tanlang'
            : "Sovg'a qutisini ochish uchun barabanni 3-bosqichgacha aylantiring"}
        </p>
      </div>

      <div className="mt-8 grid grid-cols-3 gap-3">
        {BOX_ASSETS.map((box, idx) => {
          const isOpening = openingIdx === idx;
          const isChosen = outcome?.chosenIndex === idx;
          const revealed = outcome?.boxes[idx];

          return (
            <button
              key={box.name}
              type="button"
              disabled={!ready || openingIdx !== null || Boolean(outcome)}
              onClick={() => handlePick(idx)}
              className={`group relative flex flex-col items-center rounded-2xl border-2 bg-[#0b194d]/90 p-2 transition-transform active:scale-95 disabled:cursor-default ${
                isChosen ? 'border-amber-300 ring-2 ring-amber-300/60 scale-[1.03]' : box.ring
              } ${isOpening ? 'animate-box-shake' : ''} ${!ready && !outcome ? 'opacity-55' : ''}`}
            >
              <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-[#071033]">
                <img
                  src={box.src}
                  alt={box.name}
                  referrerPolicy="no-referrer"
                  className={`h-full w-full object-cover transition-transform duration-300 ${
                    revealed ? 'opacity-30 scale-105' : 'group-hover:scale-105'
                  }`}
                />
                {isOpening && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                    <Loader2 className="h-7 w-7 animate-spin text-amber-300" />
                  </div>
                )}
                {revealed && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-1 text-center">
                    <span className="font-display text-[17px] font-extrabold leading-tight text-amber-300">
                      {revealed.label}
                    </span>
                    {isChosen && (
                      <span className="mt-1 text-[10px] font-bold text-emerald-300 uppercase">
                        Sizniki!
                      </span>
                    )}
                  </div>
                )}
              </div>
              <span className="mt-2 text-[11px] font-bold text-blue-100/90">
                {idx + 1}-quti
              </span>
            </button>
          );
        })}
      </div>

      {outcome && (
        <div className="stage-panel animate-modal-rise mt-8 rounded-2xl p-5 text-center">
          <div className="text-xs font-semibold tracking-wider text-amber-200/80 uppercase">
            Tabriklaymiz
          </div>
          <div className="mt-1 font-display text-[32px] font-extrabold text-amber-300">
            {outcome.reward.label}
          </div>
          <p className="mt-1 text-[13px] text-blue-100/85">
            Sovrin hisobingizga qo&apos;shildi!
          </p>
          <button
            type="button"
            onClick={onBack}
            className="btn-gold mt-4 h-12 w-full rounded-xl text-[15px] font-extrabold"
          >
            Barabanga qaytish
          </button>
        </div>
      )}

      {!ready && !outcome && (
        <div className="mt-8 rounded-2xl border border-amber-300/30 bg-[#0b194d]/75 p-4 text-center text-[13px] text-blue-100/90">
          <Gift className="mx-auto mb-2 h-7 w-7 text-amber-300" />
          Barabanni aylantirib bosqichni tugating — shunda 3 ta sovg&apos;a qutisidan birini ochish imkoniyati beriladi.
        </div>
      )}
    </div>
  );
}
