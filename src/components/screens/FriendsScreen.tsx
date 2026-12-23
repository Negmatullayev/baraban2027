import { Check, Copy, Share2, Star, Users } from 'lucide-react';
import { useState } from 'react';
import { soundEngine } from '../../lib/audio';
import { formatDateTime } from '../../lib/format';
import { shareReferralLink, triggerHaptic } from '../../lib/telegram';
import { ReferralEntry, UserProfile } from '../../types';

interface FriendsScreenProps {
  user: UserProfile;
  referrals: ReferralEntry[];
  requiredForWithdrawal: number;
}

export function FriendsScreen({ user, referrals, requiredForWithdrawal }: FriendsScreenProps) {
  const [copied, setCopied] = useState(false);
  const count = referrals.length;
  const target = 10;
  const progressPct = Math.min(100, Math.round((count / target) * 100));

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(user.referralLink);
      setCopied(true);
      soundEngine.playClick();
      triggerHaptic('success');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback silent
    }
  };

  const handleShare = async () => {
    soundEngine.playClick();
    const res = await shareReferralLink(user.referralLink);
    if (res === 'copied') {
      setCopied(true);
      triggerHaptic('success');
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="flex flex-1 flex-col gap-4 px-4 pb-6 pt-3">
      <div className="text-center">
        <h1 className="font-display text-[32px] font-extrabold tracking-wide marquee-title leading-none">
          DO&apos;STLAR
        </h1>
        <p className="mt-1 text-[13px] text-blue-200/85">
          Har bir taklif qilingan do&apos;st uchun <strong className="text-amber-300">+1 imkoniyat ★</strong>
        </p>
      </div>

      {/* Progress card */}
      <div className="stage-panel rounded-3xl p-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[12px] font-semibold text-blue-200/85">Takliflar jarayoni</div>
            <div className="font-display text-[32px] font-extrabold leading-none text-amber-300 tabular-nums">
              {count} / {target}
            </div>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-300/50 bg-amber-400/20 text-amber-300">
            <Star className="h-6 w-6 fill-current" />
          </div>
        </div>

        <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-[#071033] p-0.5">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-500 via-yellow-300 to-emerald-400 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="mt-2.5 flex items-center justify-between text-[12px] text-blue-100/85">
          <span>Pul yechish talabi: {count} / {requiredForWithdrawal}</span>
          <span className={count >= requiredForWithdrawal ? 'font-bold text-emerald-300' : 'text-amber-200'}>
            {count >= requiredForWithdrawal ? 'Bajarildi' : `Yana ${requiredForWithdrawal - count} ta`}
          </span>
        </div>

        {/* Share link */}
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-300/30 bg-[#071033] px-3 py-2">
          <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-blue-100">
            {user.referralLink}
          </span>
          <button
            type="button"
            onClick={copyLink}
            aria-label="Havoladan nusxa olish"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-400/20 text-amber-300 transition active:scale-95"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />}
          </button>
        </div>

        <button
          type="button"
          onClick={handleShare}
          className="btn-gold mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-[15px] font-extrabold"
        >
          {copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
          {copied ? 'Havola nusxalandi!' : "Do'stlarni taklif qilish"}
        </button>
      </div>

      {/* QO'SHILGANLAR list */}
      <div>
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-[12px] font-extrabold tracking-widest text-amber-200/90 uppercase">
            QO&apos;SHILGANLAR ({count})
          </h2>
        </div>

        {referrals.length === 0 ? (
          <div className="stage-panel rounded-2xl p-6 text-center">
            <Users className="mx-auto h-9 w-9 text-amber-300/60" />
            <p className="mt-2 text-[13px] font-semibold text-blue-100">
              Hali do&apos;stlar qo&apos;shilmagan
            </p>
            <p className="mt-1 text-[12px] text-blue-200/75">
              Yuqoridagi tugma orqali havolani ulashing va har bir do&apos;st uchun +1 imkoniyat oling!
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/10 rounded-2xl border border-amber-300/30 bg-[#0b194d]/90">
            {referrals.map((ref) => (
              <div key={ref.telegram_id} className="flex items-center justify-between gap-3 px-3.5 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-indigo-700 text-[13px] font-extrabold text-white">
                    {(ref.first_name || 'D').slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-[14px] font-bold text-white">
                      {ref.first_name} {ref.last_name || ''}
                    </div>
                    <div className="text-[11px] text-blue-200/75">
                      {ref.username ? `@${ref.username} · ` : ''}
                      {formatDateTime(ref.created_at)}
                    </div>
                  </div>
                </div>
                <span className="shrink-0 text-[12px] font-extrabold text-amber-300 tabular-nums">
                  {ref.referral_rewarded ? '+1 ★' : 'Kutilmoqda'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
