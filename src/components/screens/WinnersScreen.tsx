import { BadgeCheck, CreditCard, Loader2, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiFetch } from '../../lib/api';
import { formatSom } from '../../lib/format';
import { TestimonialItem } from '../../types';

export function WinnersScreen() {
  const [totalPaid, setTotalPaid] = useState(48750000);
  const [items, setItems] = useState<TestimonialItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiFetch<{ totalPaid: number; testimonials: TestimonialItem[] }>('/api/winners')
      .then((res) => {
        if (!active) return;
        setTotalPaid(res.totalPaid);
        setItems(res.testimonials);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="flex flex-1 flex-col gap-4 px-4 pb-6 pt-3">
      <div className="text-center">
        <h1 className="font-display text-[32px] font-extrabold tracking-wide marquee-title leading-none">
          NATIJALAR
        </h1>
        <p className="mt-1 text-[13px] text-blue-200/85">
          G&apos;oliblar fikri va tasdiqlangan to&apos;lovlar
        </p>
      </div>

      {/* JAMI TO'LANGAN banner */}
      <div className="stage-panel relative overflow-hidden rounded-3xl p-5 text-center">
        <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-300/60 bg-amber-400/20 text-amber-300">
          <Trophy className="h-6 w-6" />
        </div>
        <div className="text-[11px] font-extrabold tracking-[0.18em] text-amber-200/85 uppercase">
          JAMI TO&apos;LANGAN
        </div>
        <div className="mt-1 font-display text-[38px] font-extrabold leading-none marquee-title tabular-nums">
          {formatSom(totalPaid)}
        </div>
      </div>

      {/* Winner proof cards */}
      <div className="flex items-center justify-between px-1">
        <h2 className="text-[12px] font-extrabold tracking-widest text-amber-200/90 uppercase">
          G&apos;oliblar fikri
        </h2>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-10 text-amber-300">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((w) => (
            <article key={w.id} className="stage-panel rounded-2xl p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-[15px] font-extrabold text-white">{w.winner_name}</div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-blue-200/80">
                    <span>{w.city}</span>
                    <span aria-hidden="true">·</span>
                    <span>{w.paid_date}</span>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="font-display text-[22px] font-extrabold leading-none text-amber-300 tabular-nums">
                    {formatSom(w.amount)}
                  </div>
                  <div className="mt-1 flex items-center justify-end gap-1 text-[11px] font-semibold text-blue-100/85">
                    <CreditCard className="h-3 w-3 text-amber-300" />
                    {w.method}
                  </div>
                </div>
              </div>

              <p className="mt-3 text-[13px] leading-relaxed text-blue-100/90">
                &ldquo;{w.quote}&rdquo;
              </p>

              <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-[11px]">
                <span className="font-mono text-blue-200/75">{w.card_mask}</span>
                <span className="inline-flex items-center gap-1 font-bold text-emerald-300">
                  <BadgeCheck className="h-4 w-4" />
                  To&apos;lov tasdiqlangan
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
