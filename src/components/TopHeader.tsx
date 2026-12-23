import { Bell, ShieldCheck, Volume2, VolumeX } from 'lucide-react';
import { formatSom } from '../lib/format';
import { UserProfile } from '../types';

interface TopHeaderProps {
  user: UserProfile;
  unreadCount: number;
  soundOn: boolean;
  onToggleSound: () => void;
  onOpenNotifications: () => void;
  onOpenAdmin: () => void;
}

export function TopHeader({
  user,
  unreadCount,
  soundOn,
  onToggleSound,
  onOpenNotifications,
  onOpenAdmin,
}: TopHeaderProps) {
  const initial = (user.firstName || 'O').slice(0, 1).toUpperCase();
  return (
    <header className="sticky top-0 z-30 pt-safe border-b border-amber-400/25 bg-[#08133a]/85 backdrop-blur-md">
      <div className="flex h-14 items-center justify-between gap-2 px-3">
        <div className="flex min-w-0 items-center gap-2.5">
          {user.photoUrl ? (
            <img
              src={user.photoUrl}
              alt={user.firstName}
              referrerPolicy="no-referrer"
              className="h-9 w-9 shrink-0 rounded-full border border-amber-300/70 object-cover"
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-amber-300/70 bg-gradient-to-br from-amber-300 via-amber-500 to-orange-600 text-sm font-extrabold text-[#1c1002]">
              {initial}
            </div>
          )}
          <div className="min-w-0">
            <div className="truncate text-[13px] font-bold leading-tight text-white">
              {user.firstName}
            </div>
            <div className="truncate text-[12px] font-semibold leading-tight text-amber-300 tabular-nums">
              Balans: {formatSom(user.balance)}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onOpenAdmin}
            aria-label="Admin panel"
            title="Admin panel"
            className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors hover:bg-white/10 active:scale-95 ${
              user.isAdmin ? 'text-amber-300' : 'text-blue-200/75'
            }`}
          >
            <ShieldCheck className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundOn ? "Ovozni o'chirish" : 'Ovozni yoqish'}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-blue-100 transition-colors hover:bg-white/10 active:scale-95"
          >
            {soundOn ? <Volume2 className="h-5 w-5 text-amber-300" /> : <VolumeX className="h-5 w-5 text-slate-400" />}
          </button>
          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label="Bildirishnomalar"
            className="relative flex h-10 w-10 items-center justify-center rounded-xl text-blue-100 transition-colors hover:bg-white/10 active:scale-95"
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute right-1.5 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
