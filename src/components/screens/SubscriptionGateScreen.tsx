import { AlertCircle, CheckCircle2, Loader2, Megaphone, ShieldCheck } from 'lucide-react';
import { openTelegramLink } from '../../lib/telegram';
import { ChannelCheckResult, ChannelInfo } from '../../types';

interface SubscriptionGateScreenProps {
  channels: ChannelInfo[];
  results: ChannelCheckResult[];
  missingChannels: ChannelInfo[];
  errorText: string | null;
  checking: boolean;
  mode: 'live' | 'demo';
  demoJoined: string[];
  onToggleDemoChannel: (username: string) => void;
  onVerify: () => void;
}

export function SubscriptionGateScreen({
  channels,
  results,
  missingChannels,
  errorText,
  checking,
  mode,
  demoJoined,
  onToggleDemoChannel,
  onVerify,
}: SubscriptionGateScreenProps) {
  const joinedMap = new Map<string, boolean>();
  for (const r of results) {
    joinedMap.set(r.channel.username.toLowerCase(), r.joined);
  }

  return (
    <div className="flex min-h-full flex-1 flex-col items-center justify-center px-4 py-8">
      <div className="stage-panel relative w-full max-w-[376px] rounded-[28px] px-5 pb-6 pt-12">
        {/* Top wheel icon badge */}
        <div className="absolute -top-9 left-1/2 -translate-x-1/2">
          <div className="relative flex h-[74px] w-[74px] items-center justify-center rounded-full border-2 border-amber-300 bg-[#0b194b] p-1 shadow-[0_8px_28px_rgba(245,185,53,0.45)]">
            <img
              src="/src/assets/images/omad_wheel_emblem_1798010036447.jpg"
              alt="Omadli Baraban"
              referrerPolicy="no-referrer"
              className="h-full w-full rounded-full object-cover"
            />
          </div>
        </div>

        <div className="text-center">
          <h1 className="font-display text-[34px] font-extrabold tracking-wide text-amber-300 leading-tight">
            Xush kelibsiz!
          </h1>
          <p className="mt-2 text-[14px] leading-relaxed text-blue-100/90">
            O&apos;yinni boshlash va har bir sovrinni olish uchun quyidagi rasmiy kanallarga a&apos;zo bo&apos;ling:
          </p>
        </div>

        <div className="mt-5 space-y-3">
          {channels.map((ch) => {
            const isJoined =
              mode === 'demo'
                ? demoJoined.some((h) => h.toLowerCase() === ch.username.toLowerCase())
                : Boolean(joinedMap.get(ch.username.toLowerCase()));

            return (
              <div
                key={ch.id}
                className={`flex items-center justify-between gap-2.5 rounded-2xl border px-3 py-3 transition-colors ${
                  isJoined
                    ? 'border-emerald-400/50 bg-emerald-500/12'
                    : 'border-amber-300/25 bg-[#0c1d59]/85'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      isJoined
                        ? 'bg-emerald-500/25 text-emerald-300'
                        : 'bg-amber-400/18 text-amber-300'
                    }`}
                  >
                    {isJoined ? <CheckCircle2 className="h-5 w-5" /> : <Megaphone className="h-5 w-5" />}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-[14px] font-bold text-white">{ch.title}</div>
                    <div className="truncate text-[11px] font-medium text-blue-200/80">{ch.username}</div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      openTelegramLink(ch.url);
                      if (mode === 'demo' && !isJoined) {
                        onToggleDemoChannel(ch.username);
                      }
                    }}
                    className={`min-h-[36px] whitespace-nowrap rounded-full px-3.5 text-[11px] font-extrabold tracking-wide transition active:scale-95 ${
                      isJoined
                        ? 'bg-emerald-400 text-[#052e16]'
                        : 'bg-white text-[#0b194b] shadow-sm hover:bg-amber-50'
                    }`}
                  >
                    {isJoined ? "A'ZO" : "A'ZO BO'LISH"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Missing channels or error banner */}
        {(errorText || missingChannels.length > 0) && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2.5 text-[12px] leading-snug text-rose-100">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
            <div>
              {errorText && <div className="font-semibold">{errorText}</div>}
              {missingChannels.length > 0 && (
                <div className="mt-0.5 text-rose-200/90">
                  A&apos;zo bo&apos;lmagan: {missingChannels.map((c) => c.username).join(', ')}
                </div>
              )}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onVerify}
          disabled={checking}
          className="btn-gold mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-[15px] font-extrabold tracking-wide transition disabled:opacity-70"
        >
          {checking ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              Tekshirilmoqda...
            </>
          ) : (
            <>
              <ShieldCheck className="h-5 w-5" />
              A&apos;zolikni tekshirish
            </>
          )}
        </button>

        {mode === 'demo' && (
          <div className="mt-4 rounded-xl border border-amber-300/20 bg-white/5 px-3 py-2.5 text-center text-[11px] leading-snug text-blue-100/80">
            Preview rejimida `BOT_TOKEN` ulanmagan: &quot;A&apos;ZO BO&apos;LISH&quot; tugmasini bosib sinov tariqasida a&apos;zolikni belgilang yoki{' '}
            <button
              type="button"
              onClick={() => {
                channels.forEach((c) => {
                  if (!demoJoined.some((h) => h.toLowerCase() === c.username.toLowerCase())) {
                    onToggleDemoChannel(c.username);
                  }
                });
              }}
              className="font-bold text-amber-300 underline"
            >
              barchasini belgilash
            </button>
            .
          </div>
        )}
      </div>
    </div>
  );
}
