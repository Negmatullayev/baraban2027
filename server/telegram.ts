import crypto from 'crypto';
import { config } from './config.js';
import { DbChannel, getActiveChannels, getOrCreateUser, rewardReferrerIfEligible } from './db.js';

export interface TelegramWebAppUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
}

export interface ValidatedInitData {
  user: TelegramWebAppUser;
  authDate: number;
  startParam?: string;
}

export interface ChannelCheckResult {
  channel: DbChannel;
  joined: boolean;
  status: string;
  error?: string;
}

const VALID_MEMBER_STATUSES = new Set(['creator', 'administrator', 'member', 'restricted']);

export function parseStartRef(startParam: string | undefined): number | null {
  if (!startParam) return null;
  const match = /^ref_(\d{1,16})$/.exec(startParam.trim());
  if (!match) return null;
  const id = Number(match[1]);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function validateInitData(initData: string): ValidatedInitData | null {
  if (!initData || !config.botToken) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash || !/^[a-f0-9]{64}$/i.test(hash)) return null;

  const pairs: string[] = [];
  params.forEach((value, key) => {
    if (key !== 'hash') pairs.push(`${key}=${value}`);
  });
  pairs.sort();
  const dataCheckString = pairs.join('\n');

  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(config.botToken).digest();
  const computedHash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');

  const a = Buffer.from(computedHash, 'hex');
  const b = Buffer.from(hash, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  const authDate = Number(params.get('auth_date') || 0);
  if (!Number.isFinite(authDate) || authDate <= 0) return null;
  // Reject initData older than 24 hours
  const ageSeconds = Math.floor(Date.now() / 1000) - authDate;
  if (ageSeconds > 86400) return null;

  const userJson = params.get('user');
  if (!userJson) return null;
  try {
    const parsed = JSON.parse(userJson) as TelegramWebAppUser;
    if (!parsed || !Number.isSafeInteger(parsed.id) || parsed.id <= 0 || !parsed.first_name) return null;
    return {
      user: {
        id: parsed.id,
        first_name: String(parsed.first_name).slice(0, 80),
        last_name: parsed.last_name ? String(parsed.last_name).slice(0, 80) : undefined,
        username: parsed.username ? String(parsed.username).slice(0, 64) : undefined,
        photo_url: parsed.photo_url && /^https:\/\//.test(parsed.photo_url) ? parsed.photo_url : undefined,
      },
      authDate,
      startParam: params.get('start_param') || undefined,
    };
  } catch {
    return null;
  }
}

async function telegramApi<T = Record<string, unknown>>(
  method: string,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; result?: T; description?: string; error_code?: number }> {
  if (!config.botToken) {
    return { ok: false, description: 'BOT_TOKEN sozlanmagan' };
  }
  const url = `https://api.telegram.org/bot${config.botToken}/${method}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(8000),
  });
  return (await response.json()) as { ok: boolean; result?: T; description?: string; error_code?: number };
}

export async function checkUserSubscriptions(
  userId: number,
  demoJoinedHandles?: string[]
): Promise<{ subscribed: boolean; results: ChannelCheckResult[]; missing: DbChannel[]; mode: 'live' | 'demo' }> {
  const channels = getActiveChannels();

  if (!config.botToken || config.standaloneWebMode) {
    const demoSet = new Set((demoJoinedHandles || []).map((h) => h.trim().toLowerCase()));
    const results: ChannelCheckResult[] = channels.map((channel) => {
      const joined = demoSet.has(channel.username.toLowerCase());
      return { channel, joined, status: joined ? 'member' : 'left' };
    });
    const missing = results.filter((r) => !r.joined).map((r) => r.channel);
    return { subscribed: missing.length === 0, results, missing, mode: 'demo' };
  }

  const results: ChannelCheckResult[] = await Promise.all(
    channels.map(async (channel) => {
      try {
        const res = await telegramApi<{ status: string; is_member?: boolean }>('getChatMember', {
          chat_id: channel.username,
          user_id: userId,
        });
        if (!res.ok || !res.result) {
          return {
            channel,
            joined: false,
            status: 'unknown',
            error: res.description || 'Kanal tekshiruvida xatolik',
          };
        }
        const status = res.result.status;
        const joined =
          VALID_MEMBER_STATUSES.has(status) && (status !== 'restricted' || res.result.is_member !== false);
        return { channel, joined, status };
      } catch {
        return {
          channel,
          joined: false,
          status: 'error',
          error: "Telegram API bilan bog'lanib bo'lmadi",
        };
      }
    })
  );

  const missing = results.filter((r) => !r.joined).map((r) => r.channel);
  return { subscribed: missing.length === 0, results, missing, mode: 'live' };
}

export async function checkChatMemberCount(chatHandle: string): Promise<number | null> {
  if (!config.botToken) return null;
  try {
    const res = await telegramApi<number>('getChatMemberCount', { chat_id: chatHandle });
    if (res.ok && typeof res.result === 'number') return res.result;
    return null;
  } catch {
    return null;
  }
}

export async function sendTelegramMessage(
  chatId: number | string,
  text: string,
  replyMarkup?: Record<string, unknown>
): Promise<boolean> {
  if (!config.botToken) return false;
  try {
    const res = await telegramApi('sendMessage', {
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
      ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function buildBotKeyboard(missing: DbChannel[], webAppUrl: string): Record<string, unknown> {
  const rows: Array<Array<Record<string, unknown>>> = [];
  for (const ch of missing) {
    rows.push([{ text: `📢 ${ch.title}`, url: ch.url }]);
  }
  if (missing.length > 0) {
    rows.push([{ text: "✅ A'zolikni tekshirish", callback_data: 'check_sub' }]);
  }
  if (webAppUrl && /^https:\/\//.test(webAppUrl)) {
    rows.push([{ text: "🎡 O'yinni ochish", web_app: { url: webAppUrl } }]);
  }
  return { inline_keyboard: rows };
}

export async function handleBotUpdate(update: Record<string, unknown>): Promise<void> {
  const message = update.message as Record<string, unknown> | undefined;
  const callbackQuery = update.callback_query as Record<string, unknown> | undefined;

  if (message) {
    const text = String(message.text || '').trim();
    const from = message.from as TelegramWebAppUser | undefined;
    const chat = message.chat as { id: number; type: string } | undefined;
    if (!from || !chat || chat.type !== 'private') return;

    if (text.startsWith('/start')) {
      const startParam = text.split(/\s+/)[1];
      const refId = parseStartRef(startParam);
      getOrCreateUser({
        telegramId: from.id,
        username: from.username || null,
        firstName: from.first_name || "O'yinchi",
        lastName: from.last_name || null,
        referrerId: refId,
      });

      const sub = await checkUserSubscriptions(from.id);
      if (sub.subscribed) {
        rewardReferrerIfEligible(from.id);
        await sendTelegramMessage(
          chat.id,
          `🎉 <b>Xush kelibsiz, ${escapeHtml(from.first_name)}!</b>\n\nSiz barcha majburiy kanallarga a'zo bo'lgansiz. Quyidagi tugmani bosib <b>Omadli Baraban</b> o'yinini boshlang!`,
          buildBotKeyboard([], config.appUrl)
        );
      } else {
        const list = sub.missing.map((c) => `• <a href="${escapeAttr(c.url)}">${escapeHtml(c.title)}</a> (${escapeHtml(c.username)})`).join('\n');
        await sendTelegramMessage(
          chat.id,
          `👋 <b>Assalomu alaykum, ${escapeHtml(from.first_name)}!</b>\n\n<b>Omadli Baraban</b> o'yinini ochish uchun quyidagi kanallarga a'zo bo'ling:\n\n${list}\n\nA'zo bo'lgach, <b>"✅ A'zolikni tekshirish"</b> tugmasini bosing.`,
          buildBotKeyboard(sub.missing, config.appUrl)
        );
      }
    }
    return;
  }

  if (callbackQuery) {
    const data = String(callbackQuery.data || '');
    const from = callbackQuery.from as TelegramWebAppUser | undefined;
    const queryId = String(callbackQuery.id || '');
    const msg = callbackQuery.message as { chat?: { id: number } } | undefined;
    if (!from || !msg?.chat?.id) return;

    if (data === 'check_sub') {
      const sub = await checkUserSubscriptions(from.id);
      if (sub.subscribed) {
        rewardReferrerIfEligible(from.id);
        await telegramApi('answerCallbackQuery', {
          callback_query_id: queryId,
          text: "✅ A'zolik tasdiqlandi! Endi o'yinga kirishingiz mumkin.",
          show_alert: true,
        });
        await sendTelegramMessage(
          msg.chat.id,
          `✅ <b>Rahmat, ${escapeHtml(from.first_name)}!</b>\n\nBarcha kanallarga a'zoligingiz tasdiqlandi. Omad yor bo'lsin!`,
          buildBotKeyboard([], config.appUrl)
        );
      } else {
        const missingNames = sub.missing.map((c) => c.username).join(', ');
        await telegramApi('answerCallbackQuery', {
          callback_query_id: queryId,
          text: `❌ Hali a'zo bo'lmagansiz: ${missingNames}`,
          show_alert: true,
        });
      }
    }
  }
}

export async function startBotPollingIfEnabled(): Promise<void> {
  if (!config.useBotPolling || !config.botToken) return;
  let offset = 0;
  console.log(`[BOT] Long-polling started for @${config.botUsername}`);
  const poll = async () => {
    try {
      const res = await telegramApi<Array<Record<string, unknown>>>('getUpdates', {
        offset,
        timeout: 25,
        allowed_updates: ['message', 'callback_query'],
      });
      if (res.ok && Array.isArray(res.result)) {
        for (const upd of res.result) {
          offset = Number(upd.update_id || 0) + 1;
          await handleBotUpdate(upd);
        }
      }
    } catch {
      // Transient network error; retry shortly
    } finally {
      setTimeout(poll, 1200);
    }
  };
  void poll();
}

export async function configureBotOnBoot(): Promise<void> {
  if (!config.botToken) return;
  const hasHttpsUrl = /^https:\/\//i.test(config.appUrl);
  if (!hasHttpsUrl) return;

  try {
    const menuRes = await telegramApi('setChatMenuButton', {
      menu_button: {
        type: 'web_app',
        text: "🎡 O'yinni ochish",
        web_app: { url: config.appUrl },
      },
    });
    if (menuRes.ok) {
      console.log(`[BOT] Menu button connected to ${config.appUrl}`);
    } else {
      console.warn(`[BOT] Failed to set menu button: ${menuRes.description || 'unknown error'}`);
    }

    if (!config.useBotPolling) {
      const hookPayload: Record<string, unknown> = {
        url: `${config.appUrl}/api/telegram/webhook`,
        allowed_updates: ['message', 'callback_query'],
      };
      if (config.webhookSecret) {
        hookPayload.secret_token = config.webhookSecret;
      }
      const hookRes = await telegramApi('setWebhook', hookPayload);
      if (hookRes.ok) {
        console.log(`[BOT] Webhook registered at ${config.appUrl}/api/telegram/webhook`);
      } else {
        console.warn(`[BOT] Failed to set webhook: ${hookRes.description || 'unknown error'}`);
      }
    }
  } catch (err) {
    console.warn(`[BOT] Auto-setup skipped due to network error: ${err instanceof Error ? err.message : 'unknown'}`);
  }
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeAttr(url: string): string {
  return /^https:\/\/t\.me\//i.test(url) ? url.replace(/"/g, '&quot;') : 'https://t.me/';
}
