import { AlertTriangle, CheckCircle2, Clock, Gift, Loader2, Megaphone, Plus, Star, Users, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, apiFetch } from '../../lib/api';
import { soundEngine } from '../../lib/audio';
import { openTelegramLink, triggerHaptic } from '../../lib/telegram';
import { GroupClaimItem, QuizQuestion } from '../../types';

interface BonusScreenProps {
  botUsername: string;
  giftBoxReady: boolean;
  quizCooldownRemaining: number;
  groupClaims: GroupClaimItem[];
  onRefreshState: () => Promise<void>;
  onOpenGiftBox: () => void;
}

export function BonusScreen({
  botUsername,
  giftBoxReady,
  quizCooldownRemaining,
  groupClaims,
  onRefreshState,
  onOpenGiftBox,
}: BonusScreenProps) {
  const [cooldown, setCooldown] = useState(quizCooldownRemaining);
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizError, setQuizError] = useState<string | null>(null);
  const [question, setQuestion] = useState<QuizQuestion | null>(null);
  const [timeLeft, setTimeLeft] = useState(15);
  const [answering, setAnswering] = useState(false);
  const [quizFeedback, setQuizFeedback] = useState<{ correct: boolean; message: string; correctIndex: number; chosen: number } | null>(null);

  // Add Group / Channel sheet
  const [sheetOpen, setSheetOpen] = useState(false);
  const [targetType, setTargetType] = useState<'group' | 'channel'>('group');
  const [handleInput, setHandleInput] = useState('');
  const [claimLoading, setClaimLoading] = useState(false);
  const [claimMessage, setClaimMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const timedOutRef = useRef(false);

  useEffect(() => {
    setCooldown(quizCooldownRemaining);
  }, [quizCooldownRemaining]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setInterval(() => setCooldown((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const submitAnswer = useCallback(
    async (index: number) => {
      if (!question || answering || quizFeedback) return;
      setAnswering(true);
      try {
        const res = await apiFetch<{ correct: boolean; message: string; correctIndex: number }>('/api/quiz/answer', {
          method: 'POST',
          body: JSON.stringify({ questionId: question.id, answerIndex: index }),
        });
        setQuizFeedback({
          correct: res.correct,
          message: res.message,
          correctIndex: res.correctIndex,
          chosen: index,
        });
        if (res.correct) {
          soundEngine.playWin();
          triggerHaptic('success');
        } else {
          soundEngine.playLoss();
          triggerHaptic('error');
        }
        await onRefreshState();
      } catch (err) {
        setQuizError(err instanceof ApiError ? err.message : 'Server xatosi');
        setQuestion(null);
      } finally {
        setAnswering(false);
      }
    },
    [question, answering, quizFeedback, onRefreshState]
  );

  useEffect(() => {
    if (!question || quizFeedback) return;
    if (timeLeft <= 0) {
      if (!timedOutRef.current) {
        timedOutRef.current = true;
        void submitAnswer(-1);
      }
      return;
    }
    const t = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 5 && prev > 1) soundEngine.playTick(240);
        return Math.max(0, prev - 1);
      });
    }, 1000);
    return () => clearInterval(t);
  }, [question, timeLeft, quizFeedback, submitAnswer]);

  const openQuiz = async () => {
    soundEngine.playClick();
    timedOutRef.current = false;
    setQuizError(null);
    setQuizFeedback(null);
    setQuizLoading(true);
    try {
      const q = await apiFetch<QuizQuestion>('/api/quiz/question');
      setQuestion(q);
      setTimeLeft(q.durationSeconds || 15);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Server xatosi: savolni ochib bo'lmadi.";
      setQuizError(msg);
      triggerHaptic('error');
    } finally {
      setQuizLoading(false);
    }
  };

  const handleGroupClaim = async () => {
    setClaimMessage(null);
    if (!handleInput.trim()) {
      setClaimMessage({ ok: false, text: 'Iltimos, guruh yoki kanal @username kiriting.' });
      return;
    }
    setClaimLoading(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/tasks/group-claim', {
        method: 'POST',
        body: JSON.stringify({ targetType, handle: handleInput }),
      });
      setClaimMessage({ ok: true, text: res.message });
      setHandleInput('');
      soundEngine.playWin();
      triggerHaptic('success');
      await onRefreshState();
    } catch (err) {
      setClaimMessage({
        ok: false,
        text: err instanceof ApiError ? err.message : 'Server xatosi',
      });
      triggerHaptic('error');
    } finally {
      setClaimLoading(false);
    }
  };

  return (
    <div className="flex flex-1 flex-col gap-4 px-4 pb-6 pt-3">
      <div className="text-center">
        <h1 className="font-display text-[32px] font-extrabold tracking-wide marquee-title leading-none">
          BONUS MARKAZI
        </h1>
        <p className="mt-1 text-[13px] text-blue-200/85">
          Qo&apos;shimcha imkoniyatlar va sovg&apos;alarni qo&apos;lga kiriting
        </p>
      </div>

      {/* Screen 6: BONUS SAVOL */}
      <div className="stage-panel relative overflow-hidden rounded-3xl p-4">
        <div className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[12px] font-extrabold text-[#1c1002]">
          +1
          <Star className="h-3 w-3 fill-current" />
        </div>

        <div className="flex items-center gap-3.5">
          <img
            src="/src/assets/images/owl_mascot_1798010036221.jpg"
            alt="Bilimdon boyqush"
            referrerPolicy="no-referrer"
            className="h-20 w-20 shrink-0 rounded-2xl border-2 border-amber-300/70 object-cover shadow-lg"
          />
          <div className="min-w-0 pr-8">
            <div className="font-display text-[24px] font-extrabold tracking-wide text-amber-300 leading-tight">
              BONUS SAVOL
            </div>
            <p className="mt-1 text-[12px] leading-snug text-blue-100/85">
              15 soniya ichida to&apos;g&apos;ri javob bering va <strong>+1 imkoniyat</strong> oling!
            </p>
          </div>
        </div>

        {quizError && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-[12px] text-rose-100">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
            <div className="flex-1">
              <div className="font-bold">Server xatosi</div>
              <div className="text-rose-200/90">{quizError}</div>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={openQuiz}
          disabled={quizLoading || cooldown > 0}
          className="btn-gold mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-[14px] font-extrabold transition disabled:opacity-65"
        >
          {quizLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Yuklanmoqda...
            </>
          ) : cooldown > 0 ? (
            <>
              <Clock className="h-4 w-4" />
              Keyingi savol: {cooldown}s
            </>
          ) : (
            'Savolni ochish'
          )}
        </button>
      </div>

      {/* Gift Box card */}
      <button
        type="button"
        onClick={onOpenGiftBox}
        className="stage-panel flex items-center justify-between gap-3 rounded-2xl p-3.5 text-left transition active:scale-[0.98]"
      >
        <div className="flex items-center gap-3">
          <img
            src="/src/assets/images/gift_box_red_1798010036953.jpg"
            alt="Sovg'a qutisi"
            referrerPolicy="no-referrer"
            className="h-14 w-14 rounded-xl border border-amber-300/50 object-cover"
          />
          <div>
            <div className="text-[15px] font-extrabold text-white">SOVG&apos;A QUTISI</div>
            <div className="text-[12px] text-blue-200/85">
              {giftBoxReady ? 'Tayyor! 3 ta qutidan birini tanlang' : 'Baraban 3-bosqichidan keyin ochiladi'}
            </div>
          </div>
        </div>
        <span
          className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-extrabold ${
            giftBoxReady ? 'bg-emerald-400 text-[#052e16]' : 'bg-white/10 text-blue-200'
          }`}
        >
          {giftBoxReady ? 'OCHISH' : 'YOPOQ'}
        </span>
      </button>

      {/* Screen 7 Trigger: Add Group / Channel */}
      <div className="stage-panel rounded-2xl p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[16px] font-extrabold text-white">Guruh yoki kanal ulashish</div>
            <p className="mt-1 text-[12px] text-blue-200/85">
              50+ a&apos;zoli guruh yoki kanalingizni ko&apos;rsating va qo&apos;shimcha imkoniyat oling
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-1 text-[11px] font-extrabold text-amber-300">
            +1 imkoniyat ★
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setClaimMessage(null);
            setSheetOpen(true);
          }}
          className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-amber-300/50 bg-[#12266e] text-[13px] font-bold text-amber-200 transition hover:bg-[#193391] active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
          Qo&apos;shish va bonus olish
        </button>

        {groupClaims.length > 0 && (
          <div className="mt-3 space-y-1.5 border-t border-white/10 pt-2.5 text-[11px] text-emerald-200">
            {groupClaims.slice(0, 3).map((g) => (
              <div key={g.target_handle} className="flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  {g.target_handle}
                </span>
                <span className="text-amber-300">+1</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quiz Modal */}
      {question && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="stage-panel animate-modal-rise relative w-full max-w-[356px] rounded-3xl p-5">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-1.5 text-[13px] font-extrabold text-amber-300">
                <Clock className="h-4 w-4" />
                <span className="tabular-nums">{timeLeft} soniya</span>
              </div>
              <button
                type="button"
                onClick={() => setQuestion(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-blue-100"
                aria-label="Yopish"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#071033]">
              <div
                className={`h-full rounded-full transition-all duration-1000 linear ${
                  timeLeft <= 5 ? 'bg-rose-500' : 'bg-amber-400'
                }`}
                style={{ width: `${(timeLeft / 15) * 100}%` }}
              />
            </div>

            <h3 className="mt-4 text-[17px] font-bold leading-snug text-white">
              {question.question}
            </h3>

            <div className="mt-4 space-y-2.5">
              {question.options.map((opt, idx) => {
                const isRight = quizFeedback && idx === quizFeedback.correctIndex;
                const isWrongPick = quizFeedback && idx === quizFeedback.chosen && !quizFeedback.correct;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={answering || Boolean(quizFeedback)}
                    onClick={() => submitAnswer(idx)}
                    className={`flex min-h-[46px] w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-[14px] font-semibold transition active:scale-[0.98] ${
                      isRight
                        ? 'border-emerald-400 bg-emerald-500/25 text-emerald-100'
                        : isWrongPick
                        ? 'border-rose-400 bg-rose-500/25 text-rose-100'
                        : 'border-amber-300/25 bg-[#0e2063] text-white hover:border-amber-300/60'
                    }`}
                  >
                    <span>{opt}</span>
                    {isRight && <CheckCircle2 className="h-4 w-4 text-emerald-300" />}
                  </button>
                );
              })}
            </div>

            {quizFeedback && (
              <div className="mt-4 text-center">
                <div
                  className={`text-[14px] font-bold ${
                    quizFeedback.correct ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {quizFeedback.message}
                </div>
                <button
                  type="button"
                  onClick={() => setQuestion(null)}
                  className="btn-gold mt-3 h-11 w-full rounded-xl text-[14px] font-extrabold"
                >
                  Yopish
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Screen 7: Add Group / Channel Bottom Sheet */}
      {sheetOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm">
          <div className="stage-panel animate-modal-rise w-full max-w-[430px] rounded-t-3xl border-b-0 px-5 pb-8 pt-3">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-amber-300/40" />
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[26px] font-extrabold text-amber-300">
                +1 imkoniyat ★
              </h2>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-blue-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-[13px] text-blue-100/85">
              50+ a&apos;zoli guruh yoki kanalingizga <strong>@{botUsername}</strong> ni admin qilib qo&apos;shing va username kiriting.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setTargetType('group');
                  openTelegramLink(`https://t.me/${botUsername}?startgroup=bonus`);
                }}
                className={`flex h-12 items-center justify-center gap-2 rounded-xl border text-[13px] font-bold transition ${
                  targetType === 'group'
                    ? 'border-amber-300 bg-amber-400/20 text-amber-200'
                    : 'border-white/15 bg-white/5 text-blue-100'
                }`}
              >
                <Users className="h-4 w-4" />
                Guruhga qo&apos;shish
              </button>
              <button
                type="button"
                onClick={() => {
                  setTargetType('channel');
                  openTelegramLink(`https://t.me/${botUsername}?startchannel=bonus`);
                }}
                className={`flex h-12 items-center justify-center gap-2 rounded-xl border text-[13px] font-bold transition ${
                  targetType === 'channel'
                    ? 'border-amber-300 bg-amber-400/20 text-amber-200'
                    : 'border-white/15 bg-white/5 text-blue-100'
                }`}
              >
                <Megaphone className="h-4 w-4" />
                Kanalga qo&apos;shish
              </button>
            </div>

            <div className="mt-4">
              <label className="mb-1.5 block text-[12px] font-semibold text-blue-200">
                {targetType === 'group' ? 'Guruh' : 'Kanal'} username (@nomi)
              </label>
              <input
                type="text"
                value={handleInput}
                onChange={(e) => setHandleInput(e.target.value)}
                placeholder="@mening_guruhim"
                className="h-12 w-full rounded-xl border border-amber-300/35 bg-[#071033] px-3.5 text-[14px] text-white placeholder-blue-300/40 focus:border-amber-300 focus:outline-none"
              />
            </div>

            {claimMessage && (
              <div
                className={`mt-3 rounded-xl px-3 py-2 text-[12px] font-semibold ${
                  claimMessage.ok
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                    : 'bg-rose-500/20 text-rose-200 border border-rose-400/40'
                }`}
              >
                {claimMessage.text}
              </div>
            )}

            <button
              type="button"
              onClick={handleGroupClaim}
              disabled={claimLoading}
              className="btn-gold mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-[14px] font-extrabold disabled:opacity-70"
            >
              {claimLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Gift className="h-4 w-4" />}
              Tekshirish va +1 olish
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
