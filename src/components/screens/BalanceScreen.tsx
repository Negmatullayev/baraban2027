import { ArrowDownLeft, ArrowUpRight, CheckCircle2, ChevronRight, CreditCard, Loader2, Users, Wallet } from 'lucide-react';
import React, { useRef, useState } from 'react';
import { ApiError, apiFetch } from '../../lib/api';
import { soundEngine } from '../../lib/audio';
import { formatCardInput, formatDateTime, formatSom, formatUzPhone } from '../../lib/format';
import { triggerHaptic } from '../../lib/telegram';
import { TransactionItem, UserProfile, WithdrawalItem } from '../../types';

interface BalanceScreenProps {
  user: UserProfile;
  referralCount: number;
  requiredReferrals: number;
  minWithdrawalSom: number;
  transactions: TransactionItem[];
  withdrawals: WithdrawalItem[];
  onGoFriends: () => void;
  onRefreshState: () => Promise<void>;
}

const METHODS = ['Uzcard', 'Humo', 'Visa', 'Mastercard', 'Click', 'Payme', 'Paynet', 'Naqd pul'];
const CARD_METHODS = new Set(['Uzcard', 'Humo', 'Visa', 'Mastercard']);

export function BalanceScreen({
  user,
  referralCount,
  requiredReferrals,
  minWithdrawalSom,
  transactions,
  withdrawals,
  onGoFriends,
  onRefreshState,
}: BalanceScreenProps) {
  const [view, setView] = useState<'overview' | 'withdraw'>('overview');
  const [amountInput, setAmountInput] = useState('');
  const [method, setMethod] = useState('Uzcard');
  const [cardNumber, setCardNumber] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [phone, setPhone] = useState('+998 ');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Slide-to-submit control
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [slidePct, setSlidePct] = useState(0);
  const draggingRef = useRef(false);

  const setPercent = (pct: number) => {
    const val = Math.floor((user.balance * pct) / 100);
    setAmountInput(String(val));
    soundEngine.playClick();
  };

  const handleSubmit = async () => {
    if (submitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    const amount = Math.floor(Number(amountInput) || 0);
    if (amount < minWithdrawalSom) {
      setErrorMsg(`Minimal summa — ${formatSom(minWithdrawalSom)}.`);
      setSlidePct(0);
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/withdrawals', {
        method: 'POST',
        body: JSON.stringify({
          amount,
          method,
          cardNumber: cardNumber.replace(/\s+/g, ''),
          cardHolder,
          phone,
        }),
      });
      setSuccessMsg(res.message);
      setAmountInput('');
      setCardNumber('');
      setSlidePct(0);
      soundEngine.playWin();
      triggerHaptic('success');
      await onRefreshState();
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Server xatosi');
      setSlidePct(0);
      triggerHaptic('error');
    } finally {
      setSubmitting(false);
    }
  };

  const updateSlider = (clientX: number) => {
    const track = trackRef.current;
    if (!track || submitting) return;
    const rect = track.getBoundingClientRect();
    const handleSize = 46;
    const maxTravel = Math.max(1, rect.width - handleSize - 8);
    const rel = Math.max(0, Math.min(maxTravel, clientX - rect.left - handleSize / 2));
    const pct = Math.round((rel / maxTravel) * 100);
    setSlidePct(pct);
    if (pct >= 92) {
      draggingRef.current = false;
      setSlidePct(100);
      void handleSubmit();
    }
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (submitting) return;
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateSlider(e.clientX);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateSlider(e.clientX);
  };

  const onPointerUp = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (slidePct < 92) setSlidePct(0);
  };

  const statusLabels: Record<WithdrawalItem['status'], { text: string; cls: string }> = {
    pending: { text: 'Kutilmoqda', cls: 'text-amber-300' },
    approved: { text: "To'landi", cls: 'text-emerald-300' },
    rejected: { text: 'Rad etildi', cls: 'text-rose-300' },
    refunded: { text: 'Qaytarildi', cls: 'text-sky-300' },
  };

  if (view === 'withdraw') {
    const needsCard = CARD_METHODS.has(method);
    return (
      <div className="flex flex-1 flex-col gap-3.5 px-4 pb-6 pt-3">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setView('overview')}
            className="h-9 rounded-xl bg-white/10 px-3 text-[13px] font-semibold text-blue-100"
          >
            ← Orqaga
          </button>
          <span className="text-[12px] font-bold text-amber-300 tabular-nums">
            {formatSom(user.balance)}
          </span>
        </div>

        <h1 className="font-display text-[30px] font-extrabold tracking-wide marquee-title leading-none">
          Pulni yechib olish
        </h1>

        <div className="stage-panel space-y-3.5 rounded-3xl p-4">
          {/* Amount */}
          <div>
            <label className="mb-1.5 block text-[12px] font-semibold text-blue-200">
              Summa (so&apos;m)
            </label>
            <input
              type="number"
              inputMode="numeric"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="10 000"
              className="h-12 w-full rounded-xl border border-amber-300/40 bg-[#071033] px-3.5 font-display text-[22px] font-bold text-amber-300 placeholder-blue-300/35 focus:border-amber-300 focus:outline-none tabular-nums"
            />
            <div className="mt-2 grid grid-cols-3 gap-2">
              {[
                { label: '25%', pct: 25 },
                { label: '50%', pct: 50 },
                { label: 'Hammasi', pct: 100 },
              ].map((b) => (
                <button
                  key={b.label}
                  type="button"
                  onClick={() => setPercent(b.pct)}
                  className="h-9 rounded-xl border border-amber-300/30 bg-[#10246a] text-[12px] font-bold text-amber-200 transition hover:bg-[#193391] active:scale-95"
                >
                  {b.label}
                </button>
              ))}
            </div>
            <div className="mt-1.5 text-[11px] text-blue-200/80">
              Minimal summa — {formatSom(minWithdrawalSom)}
            </div>
          </div>

          {/* Payment methods */}
          <div>
            <label className="mb-1.5 block text-[12px] font-semibold text-blue-200">
              To&apos;lov usuli
            </label>
            <div className="grid grid-cols-2 gap-2">
              {METHODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethod(m)}
                  className={`flex h-10 items-center justify-center gap-1.5 rounded-xl border text-[12px] font-bold transition ${
                    method === m
                      ? 'border-amber-300 bg-amber-400/20 text-amber-200'
                      : 'border-white/15 bg-[#0a1746] text-blue-100/85'
                  }`}
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  {m}
                </button>
              ))}
            </div>
          </div>

          {needsCard && (
            <>
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-blue-200">
                  Karta raqami
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={cardNumber}
                  onChange={(e) => setCardNumber(formatCardInput(e.target.value))}
                  placeholder="8600 0000 0000 0000"
                  className="h-11 w-full rounded-xl border border-amber-300/35 bg-[#071033] px-3.5 font-mono text-[14px] text-white placeholder-blue-300/35 focus:border-amber-300 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-blue-200">
                  Karta egasi
                </label>
                <input
                  type="text"
                  value={cardHolder}
                  onChange={(e) => setCardHolder(e.target.value)}
                  placeholder="ISM FAMILIYA"
                  className="h-11 w-full rounded-xl border border-amber-300/35 bg-[#071033] px-3.5 text-[14px] text-white placeholder-blue-300/35 focus:border-amber-300 focus:outline-none"
                />
              </div>
            </>
          )}

          <div>
            <label className="mb-1 block text-[12px] font-semibold text-blue-200">
              Telefon raqami
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(formatUzPhone(e.target.value))}
              placeholder="+998 90 123 45 67"
              className="h-11 w-full rounded-xl border border-amber-300/35 bg-[#071033] px-3.5 font-mono text-[14px] text-white placeholder-blue-300/35 focus:border-amber-300 focus:outline-none"
            />
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-[12px] font-semibold text-rose-100">
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-[12px] font-semibold text-emerald-100">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />
              {successMsg}
            </div>
          )}

          {/* Slide-to-submit */}
          <div
            ref={trackRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            className="relative flex h-14 w-full touch-none select-none items-center overflow-hidden rounded-full border-2 border-amber-300/70 bg-[#071033] p-1"
          >
            <div
              className="pointer-events-none absolute inset-y-0 left-0 bg-gradient-to-r from-amber-500/40 to-amber-300/20"
              style={{ width: `${Math.max(12, slidePct)}%` }}
            />
            <span className="pointer-events-none w-full pl-10 text-center text-[13px] font-extrabold tracking-wide text-amber-200">
              {submitting ? 'Yuborilmoqda...' : "Surib so'rov yuboring"}
            </span>
            <div
              className="btn-gold absolute left-1 flex h-11 w-11 items-center justify-center rounded-full shadow-lg"
              style={{
                left: `calc(4px + (100% - 52px) * ${slidePct / 100})`,
              }}
            >
              {submitting ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <ChevronRight className="h-6 w-6" />
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-4 px-4 pb-6 pt-3">
      {/* Balance Hero Card */}
      <div className="stage-panel rounded-3xl p-5 text-center">
        <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-300/50 bg-amber-400/20 text-amber-300">
          <Wallet className="h-6 w-6" />
        </div>
        <div className="text-[12px] font-bold tracking-wider text-blue-200/85 uppercase">
          Joriy balans
        </div>
        <div className="mt-1 font-display text-[42px] font-extrabold leading-none marquee-title tabular-nums">
          {formatSom(user.balance)}
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setErrorMsg(null);
            setSuccessMsg(null);
            setView('withdraw');
          }}
          className="btn-gold mt-4 h-12 w-full rounded-2xl text-[15px] font-extrabold"
        >
          Pulni yechib olish
        </button>
      </div>

      {/* Referral Requirement Row */}
      <div className="stage-panel flex items-center justify-between gap-3 rounded-2xl px-4 py-3">
        <div className="flex items-center gap-2.5">
          <Users className="h-5 w-5 text-amber-300" />
          <div>
            <div className="text-[14px] font-bold text-white tabular-nums">
              Do&apos;stlar: {referralCount} / {requiredReferrals}
            </div>
            <div className="text-[11px] text-blue-200/80">
              Minimal yechish — {formatSom(minWithdrawalSom)}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onGoFriends}
          className="h-9 rounded-xl bg-amber-400 px-3.5 text-[12px] font-extrabold text-[#1c1002] transition active:scale-95"
        >
          Taklif
        </button>
      </div>

      {/* Active withdrawals */}
      {withdrawals.length > 0 && (
        <div>
          <h2 className="mb-2 px-1 text-[12px] font-extrabold tracking-widest text-amber-200/90 uppercase">
            Pul yechish so&apos;rovlari
          </h2>
          <div className="divide-y divide-white/10 rounded-2xl border border-amber-300/25 bg-[#0b194d]/90">
            {withdrawals.slice(0, 5).map((w) => {
              const st = statusLabels[w.status];
              return (
                <div key={w.id} className="flex items-center justify-between gap-2 px-3.5 py-3">
                  <div>
                    <div className="text-[13px] font-bold text-white">
                      {formatSom(w.amount)} · {w.method}
                    </div>
                    <div className="text-[11px] text-blue-200/75">{formatDateTime(w.created_at)}</div>
                  </div>
                  <span className={`text-[12px] font-bold ${st.cls}`}>{st.text}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TARIX */}
      <div>
        <h2 className="mb-2 px-1 text-[12px] font-extrabold tracking-widest text-amber-200/90 uppercase">
          TARIX
        </h2>
        {transactions.length === 0 ? (
          <div className="stage-panel rounded-2xl p-5 text-center text-[13px] text-blue-200/80">
            Hali operatsiyalar tarixi yo&apos;q. Barabanni aylantiring!
          </div>
        ) : (
          <div className="divide-y divide-white/10 rounded-2xl border border-amber-300/25 bg-[#0b194d]/90">
            {transactions.slice(0, 15).map((tx) => {
              const isOut = tx.amount < 0;
              return (
                <div key={tx.id} className="flex items-center justify-between gap-2 px-3.5 py-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        isOut ? 'bg-rose-500/20 text-rose-300' : 'bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      {isOut ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownLeft className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-semibold text-white">{tx.title}</div>
                      <div className="text-[11px] text-blue-200/75">{formatDateTime(tx.created_at)}</div>
                    </div>
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    {tx.amount !== 0 && (
                      <div className={`text-[13px] font-bold ${isOut ? 'text-rose-300' : 'text-emerald-300'}`}>
                        {isOut ? '' : '+'}
                        {formatSom(tx.amount)}
                      </div>
                    )}
                    {tx.spins_delta !== 0 && (
                      <div className="text-[11px] font-bold text-amber-300">
                        {tx.spins_delta > 0 ? `+${tx.spins_delta}` : tx.spins_delta} imkoniyat
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
