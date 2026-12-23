/**
 * Standalone browser helper (works cleanly without Telegram SDK).
 */

export function initTelegramWebApp(): void {
  // No-op in standalone website mode.
}

export function getTelegramInitData(): string {
  return '';
}

export function getReferralQueryParam(): string {
  if (typeof window === 'undefined') return '';
  const sp = new URLSearchParams(window.location.search);
  return sp.get('ref') || sp.get('startapp') || sp.get('tgWebAppStartParam') || '';
}

export function openExternalLink(url: string): void {
  if (typeof window === 'undefined') return;
  const safe = /^https:\/\//i.test(url) ? url : 'https://t.me/';
  window.open(safe, '_blank', 'noopener,noreferrer');
}

// Keep alias used by existing components
export const openTelegramLink = openExternalLink;

export async function shareReferralLink(referralUrl: string): Promise<'shared' | 'copied' | 'failed'> {
  const text = "Omadli Baraban o'yinida ishtirok eting va sovrinlar yuting! Meni havolam orqali kiring:";
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: 'Omadli Baraban', text, url: referralUrl });
      return 'shared';
    } catch {
      // User canceled or share unsupported; fall back to clipboard
    }
  }
  if (typeof navigator !== 'undefined' && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(referralUrl);
      return 'copied';
    } catch {
      // Fallback below
    }
  }
  return 'failed';
}

export function triggerHaptic(type: 'light' | 'medium' | 'heavy' | 'success' | 'error'): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    if (type === 'success') navigator.vibrate([18, 30, 18]);
    else if (type === 'error') navigator.vibrate([45, 30, 45]);
    else navigator.vibrate(14);
  } catch {
    // Ignore on unsupported browsers
  }
}
