interface TgWebApp {
  initData?: string;
  initDataUnsafe?: {
    start_param?: string;
    user?: {
      id: number;
      first_name: string;
      last_name?: string;
      username?: string;
      photo_url?: string;
    };
  };
  ready: () => void;
  expand: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  openTelegramLink?: (url: string) => void;
  openLink?: (url: string) => void;
  HapticFeedback?: {
    impactOccurred: (style: 'light' | 'medium' | 'heavy') => void;
    notificationOccurred: (type: 'error' | 'success' | 'warning') => void;
  };
}

function getTg(): TgWebApp | null {
  if (typeof window === 'undefined') return null;
  const tg = (window as unknown as { Telegram?: { WebApp?: TgWebApp } }).Telegram?.WebApp;
  return tg || null;
}

export function initTelegramWebApp(): void {
  const tg = getTg();
  if (!tg) return;
  try {
    tg.ready();
    tg.expand();
    tg.setHeaderColor?.('#071033');
    tg.setBackgroundColor?.('#071033');
  } catch {
    // Safe ignore outside Telegram
  }
}

export function getTelegramInitData(): string {
  return getTg()?.initData || '';
}

export function getTelegramStartParam(): string {
  const tgParam = getTg()?.initDataUnsafe?.start_param;
  if (tgParam) return tgParam;
  if (typeof window !== 'undefined') {
    const sp = new URLSearchParams(window.location.search);
    return sp.get('startapp') || sp.get('tgWebAppStartParam') || '';
  }
  return '';
}

export function openTelegramLink(url: string): void {
  const safe = /^https:\/\/t\.me\//i.test(url) ? url : 'https://t.me/';
  const tg = getTg();
  if (tg?.openTelegramLink) {
    try {
      tg.openTelegramLink(safe);
      return;
    } catch {
      // Fallback below
    }
  }
  if (tg?.openLink) {
    try {
      tg.openLink(safe);
      return;
    } catch {
      // Fallback below
    }
  }
  window.open(safe, '_blank', 'noopener,noreferrer');
}

export function shareReferralLink(referralUrl: string): void {
  const text = "🎡 Omadli Baraban o'yinida ishtirok eting va sovrinlar yuting! Meni havolam orqali kiring:";
  const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(referralUrl)}&text=${encodeURIComponent(text)}`;
  openTelegramLink(shareUrl);
}

export function triggerHaptic(type: 'light' | 'medium' | 'heavy' | 'success' | 'error'): void {
  const h = getTg()?.HapticFeedback;
  if (!h) return;
  try {
    if (type === 'success' || type === 'error') {
      h.notificationOccurred(type);
    } else {
      h.impactOccurred(type);
    }
  } catch {
    // Ignore on unsupported devices
  }
}
