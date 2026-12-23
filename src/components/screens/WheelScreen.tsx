import { Check, Gift, Plus, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { soundEngine } from '../../lib/audio';
import { formatSom } from '../../lib/format';
import { triggerHaptic } from '../../lib/telegram';
import { SpinOutcome, UserProfile, WheelSegment } from '../../types';
import { ConfettiBurst } from '../ConfettiBurst';
import { FortuneWheel } from '../FortuneWheel';

interface WheelScreenProps {
  user: UserProfile;
  segments: WheelSegment[];
  onSpin: () => Promise<SpinOutcome | null>;
  onOpenGiftBox: () => void;
  onGoFriends: () => void;
  onGoBonus: () => void;
}

export function WheelScreen({
  user,
  segments,
  onSpin,
  onOpenGiftBox,
  onGoFriends,
  onGoBonus,
}: WheelScreenProps) {
  const [rotation, setRotation] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [resultModal, setResultModal] = useState<SpinOutcome | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const steps = [
    { num: 1, label: '1' },
    { num: 2, label: '2' },
    { num: 3, label: '3' },
    { num: 4, label: 'FINAL' },
  ];

  const handleSpin = async () => {
    if (isSpinning) return;
    setErrorMsg(null);
    if (user.spins < 1) {
      soundEngine.playClick();
      triggerHaptic('error');
      setErrorMsg("Imkoniyatingiz tugadi! Bonus savol ishlang yoki do'stlarni taklif qiling.");
      return;
    }

    soundEngine.playClick();
    triggerHaptic('medium');
    const outcome = await onSpin();
    if (!outcome) return;

    const count = Math.max(1, segments.length);
    const sliceAngle = 360 / count;
    // Target angle so chosen segment lands right under the top pointer (0 deg)
    const sliceCenter = outcome.segmentIndex * sliceAngle + sliceAngle / 2;
    const jitter = (Math.random() - 0.5) * (sliceAngle * 0.48);
    const normalizedTarget = (360 - sliceCenter + jitter) % 360;
    const currentMod = ((rotation % 360) + 360) % 360;
    const delta = ((normalizedTarget - currentMod) + 360) % 360;
    const extraTurns = 360 * 6;
    const nextRotation = rotation + extraTurns + delta;

    setRotation(nextRotation);
    setIsSpinning(true);

    window.setTimeout(() => {
      setIsSpinning(false);
      setResultModal(outcome);
      if (outcome.prize > 0) {
        soundEngine.playWin();
        triggerHaptic('success');
        setShowConfetti(true);
        window.setTimeout(() => setShowConfetti(false), 2600);
      } else {
        soundEngine.playLoss();
        triggerHaptic('error');
      }
    }, 4650);
  };

  return (
    <div className="relative flex flex-1 flex-col items-center px-4 pb-4 pt-3">
      <ConfettiBurst active={showConfetti} />

      {/* Top status bar */}
      <div className="flex w-full items-center justify-between gap-2">
        <button
          type="button"
          onClick={onGoBonus}
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-amber-300/70 bg-gradient-to-r from-amber-500/25 to-orange-500/25 px-3 text-[12px] font-extrabold text-amber-200 transition active:scale-95"
        >
          <Sparkles className="h-3.5 w-3.5 text-amber-300" />
          BONUS
        </button>

        <div className="inline-flex min-h-[34px] items-center rounded-full border border-amber-300/60 bg-[#0d1f5c]/90 px-3.5 text-[12px] font-extrabold text-white tabular-nums">
          IMKONIYAT: <span className="ml-1 text-amber-300">{user.spins} ta</span>
        </div>
      </div>

      {/* Sub-info row */}
      <div className="mt-2 flex w-full items-center justify-center gap-4 text-[11px] font-medium text-blue-200/90">
        <span>{user.spins} ta imkoniyat</span>
        <span aria-hidden="true" className="text-amber-400/70">·</span>
        <button type="button" onClick={onGoFriends} className="underline decoration-amber-300/50 underline-offset-2 hover:text-amber-200">
          Har bir do&apos;st — +1
        </button>
      </div>

      {/* Round Stepper (1 -> 2 -> 3 -> FINAL) */}
      <div className="mt-3 flex w-full max-w-[320px] items-center justify-between px-1">
        {steps.map((step, idx) => {
          const isActive = user.roundStep === step.num;
          const isDone = user.roundStep > step.num;
          return (
            <div key={step.label} className="flex flex-1 items-center last:flex-none">
              <div
                className={`flex h-8 items-center justify-center rounded-full border text-[11px] font-extrabold transition-all ${
                  step.num === 4 ? 'px-2.5' : 'w-8'
                } ${
                  isActive
                    ? 'border-amber-200 bg-gradient-to-b from-amber-300 to-amber-500 text-[#1c1002] shadow-[0_0_12px_rgba(245,185,53,0.6)]'
                    : isDone
                    ? 'border-emerald-400/70 bg-emerald-500/25 text-emerald-200'
                    : 'border-blue-300/30 bg-[#0d1d55] text-blue-200/70'
                }`}
              >
                {isDone ? <Check className="h-3.5 w-3.5" /> : step.label}
              </div>
              {idx < steps.length - 1 && (
                <div
                  className={`mx-1 h-0.5 flex-1 rounded-full ${
                    isDone ? 'bg-emerald-400/70' : 'bg-blue-300/20'
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Wheel */}
      <div className="mt-3">
        <FortuneWheel
          segments={segments}
          rotation={rotation}
          isSpinning={isSpinning}
          onSpinClick={handleSpin}
          disabled={isSpinning}
        />
      </div>

      {/* BANK counter */}
      <div className="mt-3 flex w-full max-w-[260px] items-center justify-between rounded-2xl border border-amber-400/50 bg-[#0c1d59]/90 px-4 py-2 shadow-inner">
        <span className="text-[11px] font-extrabold tracking-widest text-amber-200/80 uppercase">
          BANK
        </span>
        <span className="font-display text-[24px] font-extrabold leading-none text-amber-300 tabular-nums">
          {formatSom(user.bank)}
        </span>
      </div>

      {/* Gift box ready prompt */}
      {user.giftBoxReady && !isSpinning && (
        <button
          type="button"
          onClick={onOpenGiftBox}
          className="mt-3 flex w-full max-w-[300px] items-center justify-center gap-2 rounded-xl border border-emerald-300/60 bg-emerald-500/20 px-4 py-2.5 text-[13px] font-bold text-emerald-100 transition hover:bg-emerald-500/30 active:scale-[0.98]"
        >
          <Gift className="h-4 w-4 text-emerald-300" />
          Sovg&apos;a qutisi tayyor — ochish!
        </button>
      )}

      {errorMsg && (
        <div className="mt-2.5 w-full max-w-[300px] rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-center text-[12px] font-medium text-rose-100">
          {errorMsg}
        </div>
      )}

      {/* Primary Action */}
      <div className="mt-3 w-full max-w-[300px] space-y-2">
        <button
          type="button"
          onClick={handleSpin}
          disabled={isSpinning}
          className="btn-gold flex h-13 w-full items-center justify-center rounded-2xl font-display text-[24px] font-extrabold tracking-wider transition disabled:opacity-75"
        >
          {isSpinning ? 'AYLANMOQDA...' : 'AYLANTIRISH'}
        </button>

        <button
          type="button"
          onClick={onGoFriends}
          className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-amber-300/30 bg-white/5 text-[13px] font-semibold text-amber-200 transition hover:bg-white/10 active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
          Imkoniyat olish
        </button>
      </div>

      {/* Prize Result Modal */}
      {resultModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="stage-panel animate-modal-rise relative w-full max-w-[320px] rounded-3xl p-6 text-center">
            <button
              type="button"
              onClick={() => setResultModal(null)}
              aria-label="Yopish"
              className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-blue-100 hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full border-2 border-amber-300 bg-amber-400/20 text-3xl">
              {resultModal.prize > 0 ? '🎉' : '😔'}
            </div>

            <h2 className="font-display text-[28px] font-extrabold tracking-wide text-amber-300">
              {resultModal.prize > 0 ? 'TABRIKLAYMIZ!' : 'OMAD KELMADI'}
            </h2>
            <p className="mt-1 text-[14px] text-blue-100">
              {resultModal.prize > 0
                ? `Siz ${formatSom(resultModal.prize)} yutib oldingiz!`
                : "Bu safar omad kulib boqmadi. Yana urinib ko'ring!"}
            </p>

            {resultModal.giftBoxReady && (
              <button
                type="button"
                onClick={() => {
                  setResultModal(null);
                  onOpenGiftBox();
                }}
                className="btn-crimson-gold mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl text-[14px] font-extrabold"
              >
                <Gift className="h-4 w-4" />
                Sovg&apos;a qutisini ochish
              </button>
            )}

            <button
              type="button"
              onClick={() => setResultModal(null)}
              className="btn-gold mt-3 h-11 w-full rounded-xl text-[14px] font-extrabold"
            >
              Davom etish
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
