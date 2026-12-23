import crypto from 'crypto';
import 'dotenv/config';
import path from 'path';

export interface AppConfig {
  port: number;
  nodeEnv: string;
  isProd: boolean;
  appUrl: string;
  standaloneWebMode: boolean;
  botToken: string;
  botUsername: string;
  webhookSecret: string;
  useBotPolling: boolean;
  requiredChannels: string[];
  adminTelegramIds: Set<number>;
  adminPasscode: string;
  sessionSecret: string;
  databaseUrl: string;
  sqlitePath: string;
  minWithdrawalSom: number;
  requiredReferralsForWithdrawal: number;
}

function parseChannels(raw: string | undefined): string[] {
  const defaults = ['@Parfumera_Rasmiy', '@Parfumeralar_uz'];
  if (!raw || !raw.trim()) return defaults;
  const parsed = raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) =>
      item.startsWith('@') ? item : `@${item.replace(/^https?:\/\/t\.me\//i, '').replace(/\/.*$/, '')}`
    );
  return parsed.length > 0 ? Array.from(new Set(parsed)) : defaults;
}

function parseAdminIds(raw: string | undefined): Set<number> {
  const set = new Set<number>();
  if (!raw) return set;
  for (const part of raw.split(',')) {
    const n = Number(part.trim());
    if (Number.isSafeInteger(n) && n > 0) set.add(n);
  }
  return set;
}

function resolveSqlitePath(databaseUrl: string | undefined): string {
  const cwd = path.resolve(process.cwd());
  if (databaseUrl) {
    const trimmed = databaseUrl.trim();
    const rawPath = trimmed.startsWith('sqlite:')
      ? trimmed.slice('sqlite:'.length).trim()
      : trimmed.startsWith('file:')
      ? trimmed.slice('file:'.length).trim()
      : '';
    if (rawPath) {
      const resolved = path.resolve(cwd, rawPath);
      if (resolved.startsWith(cwd + path.sep)) return resolved;
    }
  }
  return path.resolve(cwd, 'data', 'omadli_baraban.db');
}

const nodeEnv = process.env.NODE_ENV || 'development';
const isProd = nodeEnv === 'production';
const botToken = (process.env.BOT_TOKEN || '').trim();
const telegramRequired = (process.env.TELEGRAM_REQUIRED || 'false').trim().toLowerCase() === 'true';

export const config: AppConfig = {
  port: Number(process.env.PORT || 3000) || 3000,
  nodeEnv,
  isProd,
  appUrl: (process.env.APP_URL || '').trim().replace(/\/+$/, ''),
  // Standalone website mode works cleanly in every browser (dev & prod) without requiring Telegram.
  standaloneWebMode: !telegramRequired || !botToken,
  botToken,
  botUsername: (process.env.BOT_USERNAME || 'baraban_2027_bot').trim().replace(/^@/, ''),
  webhookSecret: (process.env.WEBHOOK_SECRET || '').trim(),
  useBotPolling: (process.env.USE_BOT_POLLING || 'false').toLowerCase() === 'true',
  requiredChannels: parseChannels(process.env.REQUIRED_CHANNELS),
  adminTelegramIds: parseAdminIds(process.env.ADMIN_TELEGRAM_IDS),
  adminPasscode: (process.env.ADMIN_PASSCODE || '').trim(),
  sessionSecret: (process.env.SESSION_SECRET || '').trim() || crypto.randomBytes(32).toString('hex'),
  databaseUrl: process.env.DATABASE_URL || 'file:./data/omadli_baraban.db',
  sqlitePath: resolveSqlitePath(process.env.DATABASE_URL),
  minWithdrawalSom: Math.max(
    1000,
    Number(process.env.MIN_WITHDRAWAL_AMOUNT || process.env.MIN_WITHDRAWAL_SOM || 10000) || 10000
  ),
  requiredReferralsForWithdrawal: Math.max(
    0,
    Number(process.env.REQUIRED_REFERRALS || process.env.REQUIRED_REFERRALS_FOR_WITHDRAWAL || 9) || 9
  ),
};
