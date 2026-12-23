import crypto from 'crypto';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { config } from './server/config.js';
import {
  DbChannel,
  DbNotification,
  DbQuestion,
  DbTestimonial,
  DbTransaction,
  DbUser,
  DbWithdrawal,
  addNotification,
  addTransaction,
  getActiveChannels,
  getAllChannels,
  getDb,
  getOrCreateUser,
  getSetting,
  getWheelSegments,
  hashPasscode,
  pickWeightedSegment,
  rewardReferrerIfEligible,
  setSetting,
  verifyPasscode,
  visitorIdToNumericId,
  withTransaction,
} from './server/db.js';
import {
  checkChatMemberCount,
  checkUserSubscriptions,
  configureBotOnBoot,
  handleBotUpdate,
  parseStartRef,
  sendTelegramMessage,
  startBotPollingIfEnabled,
  validateInitData,
} from './server/telegram.js';

interface AuthContext {
  user: DbUser;
  isAdmin: boolean;
  isWeb: boolean;
  webJoinedHandles: string[];
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

const VALID_METHODS = new Set(['Uzcard', 'Humo', 'Visa', 'Mastercard', 'Click', 'Payme', 'Paynet', 'Naqd pul']);
const CARD_METHODS = new Set(['Uzcard', 'Humo', 'Visa', 'Mastercard']);

function parseJoinedHandlesHeader(req: Request): string[] {
  const raw = req.header('x-web-joined-channels') || req.header('x-demo-joined-channels') || '';
  if (!raw) return [];
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^@[a-zA-Z0-9_]{3,64}$/.test(s));
}

function parseRefParam(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.trim();
  const tgRef = parseStartRef(cleaned);
  if (tgRef) return tgRef;
  if (/^\d{4,16}$/.test(cleaned)) {
    const num = Number(cleaned);
    return Number.isSafeInteger(num) && num > 0 ? num : null;
  }
  return null;
}

function sanitizeDisplayName(raw: string | undefined): string {
  const cleaned = (raw || '').replace(/[\r\n<>]/g, '').trim().slice(0, 48);
  return cleaned || "O'yinchi";
}

function signAdminToken(): string {
  const payload = Buffer.from(
    JSON.stringify({ role: 'admin', exp: Date.now() + 1000 * 60 * 60 * 12 }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', config.sessionSecret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminToken(authHeader: string | undefined): boolean {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', config.sessionSecret).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { role?: string; exp?: number };
    return parsed.role === 'admin' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

function isAdminPasscodeConfigured(): boolean {
  if (config.adminPasscode) return true;
  return Boolean(getSetting('admin_password_hash', ''));
}

function verifySubmittedAdminPasscode(passcode: string): boolean {
  if (!passcode) return false;
  if (config.adminPasscode) {
    const a = Buffer.from(passcode);
    const b = Buffer.from(config.adminPasscode);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  const savedHash = getSetting('admin_password_hash', '');
  if (!savedHash) return false;
  return verifyPasscode(passcode, savedHash);
}

function resolveRequestOrigin(req: Request): string {
  if (config.appUrl && /^https?:\/\//i.test(config.appUrl)) return config.appUrl;
  const proto = req.header('x-forwarded-proto') || req.protocol || 'http';
  const host = req.header('x-forwarded-host') || req.header('host') || `localhost:${config.port}`;
  return `${proto}://${host}`;
}

function requireAuth(req: Request, res: Response, next: NextFunction): void {
  // Optional Telegram Mini App verification when TELEGRAM_REQUIRED=true and BOT_TOKEN is set
  const initData = req.header('x-telegram-init-data') || '';
  if (!config.standaloneWebMode && initData) {
    const validated = validateInitData(initData);
    if (!validated) {
      res.status(401).json({ error: "Telegram autentifikatsiyasi noto'g'ri yoki muddati tugagan." });
      return;
    }
    const { user } = getOrCreateUser({
      telegramId: validated.user.id,
      username: validated.user.username,
      firstName: validated.user.first_name,
      lastName: validated.user.last_name,
      photoUrl: validated.user.photo_url,
      referrerId: parseStartRef(validated.startParam),
    });
    req.auth = {
      user,
      isAdmin: config.adminTelegramIds.has(user.telegram_id) || verifyAdminToken(req.header('authorization')),
      isWeb: false,
      webJoinedHandles: [],
    };
    next();
    return;
  }

  // Standalone website mode: works cleanly in every browser (dev & production) with zero Telegram dependency.
  if (config.standaloneWebMode) {
    const rawVisitorId = (req.header('x-visitor-id') || '').trim();
    const safeVisitorId = /^[a-zA-Z0-9_-]{8,64}$/.test(rawVisitorId) ? rawVisitorId : 'default_web_guest';
    const userId = visitorIdToNumericId(safeVisitorId);
    const refParam = parseRefParam(req.header('x-ref-param') || undefined);
    const customName = req.header('x-player-name') ? sanitizeDisplayName(decodeSafe(req.header('x-player-name')!)) : undefined;

    const { user } = getOrCreateUser({
      telegramId: userId,
      username: null,
      firstName: customName || "O'yinchi",
      lastName: null,
      photoUrl: null,
      referrerId: refParam,
    });

    req.auth = {
      user,
      isAdmin: verifyAdminToken(req.header('authorization')),
      isWeb: true,
      webJoinedHandles: parseJoinedHandlesHeader(req),
    };
    next();
    return;
  }

  res.status(401).json({ error: 'Iltimos, ilovani Telegram bot orqali oching.' });
}

function decodeSafe(val: string): string {
  try {
    return decodeURIComponent(val);
  } catch {
    return val;
  }
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (verifyAdminToken(req.header('authorization'))) {
    next();
    return;
  }
  if (req.auth?.isAdmin) {
    next();
    return;
  }
  res.status(403).json({ error: "Admin panelga kirish uchun parolni kiriting." });
}

async function checkSubscriptionsForReq(req: Request) {
  const auth = req.auth!;
  if (auth.isWeb) {
    const channels = getActiveChannels();
    const joinedSet = new Set(auth.webJoinedHandles.map((h) => h.toLowerCase()));
    const results = channels.map((channel) => {
      const joined = joinedSet.has(channel.username.toLowerCase());
      return { channel, joined, status: joined ? 'member' : 'left' };
    });
    const missing = results.filter((r) => !r.joined).map((r) => r.channel);
    return {
      subscribed: missing.length === 0,
      results,
      missing,
      mode: 'web' as const,
    };
  }
  return checkUserSubscriptions(auth.user.telegram_id);
}

async function ensureSubscribed(req: Request, res: Response): Promise<boolean> {
  const auth = req.auth!;
  // In standalone web mode, never block gameplay with Telegram API errors
  if (auth.isWeb) {
    getDb()
      .prepare("UPDATE users SET is_subscribed = 1, updated_at = datetime('now') WHERE telegram_id = ?")
      .run(auth.user.telegram_id);
    rewardReferrerIfEligible(auth.user.telegram_id);
    return true;
  }

  const sub = await checkSubscriptionsForReq(req);
  getDb()
    .prepare("UPDATE users SET is_subscribed = ?, updated_at = datetime('now') WHERE telegram_id = ?")
    .run(sub.subscribed ? 1 : 0, auth.user.telegram_id);
  if (sub.subscribed) {
    rewardReferrerIfEligible(auth.user.telegram_id);
    return true;
  }
  res.status(403).json({
    error: "Davom etish uchun barcha majburiy kanallarga a'zo bo'ling.",
    code: 'SUBSCRIPTION_REQUIRED',
    missingChannels: sub.missing,
    results: sub.results,
  });
  return false;
}

function buildStatePayload(
  req: Request,
  auth: AuthContext,
  sub: { subscribed: boolean; missing: DbChannel[]; results: unknown[]; mode: 'live' | 'demo' | 'web' }
) {
  const db = getDb();
  const user = db.prepare('SELECT * FROM users WHERE telegram_id = ?').get(auth.user.telegram_id) as unknown as DbUser;
  const referrals = db
    .prepare(
      `SELECT telegram_id, first_name, last_name, username, is_subscribed, referral_rewarded, created_at
       FROM users WHERE referred_by = ? ORDER BY created_at DESC LIMIT 100`
    )
    .all(user.telegram_id);
  const notifications = db
    .prepare('SELECT * FROM notifications WHERE telegram_id = ? ORDER BY id DESC LIMIT 30')
    .all(user.telegram_id) as unknown as DbNotification[];
  const transactions = db
    .prepare('SELECT * FROM transactions WHERE telegram_id = ? ORDER BY id DESC LIMIT 50')
    .all(user.telegram_id) as unknown as DbTransaction[];
  const withdrawals = db
    .prepare('SELECT * FROM withdrawals WHERE telegram_id = ? ORDER BY id DESC LIMIT 30')
    .all(user.telegram_id) as unknown as DbWithdrawal[];
  const claims = db
    .prepare('SELECT target_handle, target_type, created_at FROM group_claims WHERE telegram_id = ? ORDER BY id DESC')
    .all(user.telegram_id);

  const minWithdrawal = Number(getSetting('min_withdrawal_som', String(config.minWithdrawalSom)));
  const requiredReferrals = Number(getSetting('required_referrals', String(config.requiredReferralsForWithdrawal)));
  const cooldownMs = 60_000;
  const quizCooldownRemaining = Math.max(0, Math.ceil((user.last_quiz_at + cooldownMs - Date.now()) / 1000));
  const origin = resolveRequestOrigin(req);
  const referralLink = auth.isWeb
    ? `${origin}/?ref=${user.telegram_id}`
    : `https://t.me/${config.botUsername}?start=ref_${user.telegram_id}`;

  return {
    mode: auth.isWeb ? 'web' : 'live',
    botUsername: config.botUsername,
    user: {
      telegramId: user.telegram_id,
      username: user.username,
      firstName: user.first_name,
      lastName: user.last_name,
      photoUrl: user.photo_url,
      balance: user.balance,
      spins: user.spins,
      roundStep: user.round_step,
      bank: user.bank,
      giftBoxReady: user.gift_box_ready === 1,
      isSubscribed: auth.isWeb ? true : sub.subscribed,
      isAdmin: auth.isAdmin,
      referralLink,
    },
    channels: getActiveChannels(),
    subscription: sub,
    wheelSegments: getWheelSegments(),
    referrals,
    referralCount: referrals.length,
    minWithdrawalSom: minWithdrawal,
    requiredReferralsForWithdrawal: requiredReferrals,
    quizCooldownRemaining,
    notifications,
    unreadCount: notifications.filter((n) => n.is_read === 0).length,
    transactions,
    withdrawals,
    groupClaims: claims,
  };
}

function isValidTelegramChannelUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && (parsed.hostname === 't.me' || parsed.hostname === 'telegram.me');
  } catch {
    return false;
  }
}

async function createServer() {
  getDb(); // Ensure schema & seed ready on boot
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      mode: config.standaloneWebMode ? 'web' : 'live',
      botUsername: config.botUsername,
    });
  });

  app.get('/api/config', (_req, res) => {
    res.json({
      botUsername: config.botUsername,
      mode: config.standaloneWebMode ? 'web' : 'live',
      minWithdrawalSom: Number(getSetting('min_withdrawal_som', String(config.minWithdrawalSom))),
      requiredReferralsForWithdrawal: Number(
        getSetting('required_referrals', String(config.requiredReferralsForWithdrawal))
      ),
      channels: getActiveChannels(),
    });
  });

  // Optional Telegram Bot Webhook (only active when BOT_TOKEN is configured)
  app.post('/api/telegram/webhook', async (req, res) => {
    if (config.webhookSecret) {
      const provided = req.header('x-telegram-bot-api-secret-token') || '';
      const a = Buffer.from(provided);
      const b = Buffer.from(config.webhookSecret);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(403).json({ error: 'Invalid webhook secret' });
        return;
      }
    }
    res.status(200).json({ ok: true });
    if (config.botToken) void handleBotUpdate(req.body || {});
  });

  // Session & State
  app.post('/api/auth/session', requireAuth, async (req, res) => {
    const sub = await checkSubscriptionsForReq(req);
    getDb()
      .prepare("UPDATE users SET is_subscribed = ?, updated_at = datetime('now') WHERE telegram_id = ?")
      .run(req.auth!.isWeb || sub.subscribed ? 1 : 0, req.auth!.user.telegram_id);
    if (req.auth!.isWeb || sub.subscribed) rewardReferrerIfEligible(req.auth!.user.telegram_id);
    res.json(buildStatePayload(req, req.auth!, sub));
  });

  app.get('/api/me', requireAuth, async (req, res) => {
    const sub = await checkSubscriptionsForReq(req);
    getDb()
      .prepare("UPDATE users SET is_subscribed = ?, updated_at = datetime('now') WHERE telegram_id = ?")
      .run(req.auth!.isWeb || sub.subscribed ? 1 : 0, req.auth!.user.telegram_id);
    if (req.auth!.isWeb || sub.subscribed) rewardReferrerIfEligible(req.auth!.user.telegram_id);
    res.json(buildStatePayload(req, req.auth!, sub));
  });

  app.post('/api/profile/name', requireAuth, (req, res) => {
    const name = sanitizeDisplayName(req.body?.firstName);
    getDb()
      .prepare("UPDATE users SET first_name = ?, updated_at = datetime('now') WHERE telegram_id = ?")
      .run(name, req.auth!.user.telegram_id);
    res.json({ ok: true, firstName: name });
  });

  app.post('/api/subscription/check', requireAuth, async (req, res) => {
    const sub = await checkSubscriptionsForReq(req);
    const ok = sub.subscribed || req.body?.skipWebGate === true;
    getDb()
      .prepare("UPDATE users SET is_subscribed = ?, updated_at = datetime('now') WHERE telegram_id = ?")
      .run(ok ? 1 : 0, req.auth!.user.telegram_id);
    if (ok) rewardReferrerIfEligible(req.auth!.user.telegram_id);
    res.json({
      subscribed: ok,
      missingChannels: ok ? [] : sub.missing,
      results: sub.results,
      mode: sub.mode,
      state: buildStatePayload(req, req.auth!, { ...sub, subscribed: ok }),
    });
  });

  // Wheel Spin (server-authoritative weighted RNG + atomic update)
  app.post('/api/wheel/spin', requireAuth, async (req, res) => {
    if (!(await ensureSubscribed(req, res))) return;
    const segments = getWheelSegments();
    if (segments.length === 0) {
      res.status(500).json({ error: 'Baraban segmentlari topilmadi.' });
      return;
    }

    try {
      const outcome = withTransaction((db) => {
        const user = db.prepare('SELECT * FROM users WHERE telegram_id = ?').get(req.auth!.user.telegram_id) as
          | DbUser
          | undefined;
        if (!user || user.spins < 1) {
          throw new Error('NO_SPINS');
        }
        const { segment, index } = pickWeightedSegment(segments);
        const prize = segment.is_loss ? 0 : Math.max(0, Number(segment.amount) || 0);
        const newSpins = user.spins - 1;
        const newBalance = user.balance + prize;
        const newBank = user.bank + prize;
        const completedFinal = user.round_step >= 4;
        const nextStep = completedFinal ? 1 : user.round_step + 1;
        const grantGiftBox = completedFinal || user.round_step === 3 ? 1 : user.gift_box_ready;

        db.prepare(
          `UPDATE users
           SET spins = ?, balance = ?, bank = ?, round_step = ?, gift_box_ready = ?, updated_at = datetime('now')
           WHERE telegram_id = ? AND spins >= 1`
        ).run(newSpins, newBalance, newBank, nextStep, grantGiftBox, user.telegram_id);

        db.prepare(
          'INSERT INTO transactions (telegram_id, kind, title, amount, spins_delta) VALUES (?, ?, ?, ?, -1)'
        ).run(
          user.telegram_id,
          prize > 0 ? 'wheel_win' : 'wheel_loss',
          prize > 0 ? `Baraban yutug'i (${segment.label})` : 'Baraban: OMAD KELMADI',
          prize
        );

        if (prize > 0) {
          db.prepare('INSERT INTO notifications (telegram_id, title, body) VALUES (?, ?, ?)').run(
            user.telegram_id,
            `Tabriklaymiz! +${prize.toLocaleString('uz-UZ')} so'm`,
            `Baraban "${segment.label}" sektorida to'xtadi.`
          );
        }

        return {
          segmentIndex: index,
          segment,
          prize,
          spins: newSpins,
          balance: newBalance,
          bank: newBank,
          roundStep: nextStep,
          giftBoxReady: grantGiftBox === 1,
        };
      });

      res.json(outcome);
    } catch (err) {
      if (err instanceof Error && err.message === 'NO_SPINS') {
        res.status(400).json({ error: "Imkoniyatingiz tugadi! Do'stlarni taklif qiling yoki bonus savol ishlang." });
        return;
      }
      res.status(500).json({ error: "Server xatosi yuz berdi. Qayta urinib ko'ring." });
    }
  });

  // Gift Box
  app.post('/api/giftbox/open', requireAuth, async (req, res) => {
    if (!(await ensureSubscribed(req, res))) return;
    const boxIndex = Number(req.body?.boxIndex);
    if (!Number.isInteger(boxIndex) || boxIndex < 0 || boxIndex > 2) {
      res.status(400).json({ error: "Noto'g'ri quti tanlandi." });
      return;
    }

    try {
      const outcome = withTransaction((db) => {
        const user = db.prepare('SELECT * FROM users WHERE telegram_id = ?').get(req.auth!.user.telegram_id) as
          | DbUser
          | undefined;
        if (!user || user.gift_box_ready !== 1) {
          throw new Error('NOT_READY');
        }
        const pool = [
          { type: 'cash', amount: 1000, spins: 0, label: "1 000 so'm" },
          { type: 'cash', amount: 3000, spins: 0, label: "3 000 so'm" },
          { type: 'cash', amount: 5000, spins: 0, label: "5 000 so'm" },
          { type: 'spin', amount: 0, spins: 1, label: '+1 imkoniyat' },
          { type: 'spin', amount: 0, spins: 2, label: '+2 imkoniyat' },
        ];
        const boxes = [0, 1, 2].map(() => pool[crypto.randomInt(0, pool.length)]);
        const chosen = boxes[boxIndex];

        db.prepare(
          `UPDATE users
           SET gift_box_ready = 0, balance = balance + ?, spins = spins + ?, updated_at = datetime('now')
           WHERE telegram_id = ? AND gift_box_ready = 1`
        ).run(chosen.amount, chosen.spins, user.telegram_id);

        db.prepare(
          'INSERT INTO transactions (telegram_id, kind, title, amount, spins_delta) VALUES (?, ?, ?, ?, ?)'
        ).run(user.telegram_id, 'gift_box', `Sovg'a qutisi: ${chosen.label}`, chosen.amount, chosen.spins);

        db.prepare('INSERT INTO notifications (telegram_id, title, body) VALUES (?, ?, ?)').run(
          user.telegram_id,
          "Sovg'a qutisi ochildi!",
          `Siz tanlagan qutidan ${chosen.label} chiqdi.`
        );

        const updated = db.prepare('SELECT balance, spins FROM users WHERE telegram_id = ?').get(user.telegram_id) as {
          balance: number;
          spins: number;
        };

        return {
          chosenIndex: boxIndex,
          reward: chosen,
          boxes,
          balance: updated.balance,
          spins: updated.spins,
        };
      });

      res.json(outcome);
    } catch (err) {
      if (err instanceof Error && err.message === 'NOT_READY') {
        res.status(400).json({ error: "Sovg'a qutisi ochish uchun avval barabanni 3-bosqichgacha aylantiring." });
        return;
      }
      res.status(500).json({ error: 'Server xatosi' });
    }
  });

  // Bonus Quiz Question
  app.get('/api/quiz/question', requireAuth, async (req, res) => {
    if (!(await ensureSubscribed(req, res))) return;
    const db = getDb();
    const user = db.prepare('SELECT last_quiz_at FROM users WHERE telegram_id = ?').get(req.auth!.user.telegram_id) as {
      last_quiz_at: number;
    };
    const cooldownMs = 60_000;
    const remaining = Math.ceil((user.last_quiz_at + cooldownMs - Date.now()) / 1000);
    if (remaining > 0) {
      res.status(429).json({
        error: `Keyingi bonus savol ${remaining} soniyadan keyin ochiladi.`,
        cooldownRemaining: remaining,
      });
      return;
    }

    const questions = db.prepare('SELECT * FROM quiz_questions WHERE is_active = 1').all() as unknown as DbQuestion[];
    if (questions.length === 0) {
      res.status(503).json({ error: 'Server xatosi: faol savollar topilmadi.' });
      return;
    }
    const picked = questions[crypto.randomInt(0, questions.length)];
    const expiresAt = Date.now() + 17_000;
    db.prepare('UPDATE users SET active_quiz_id = ?, active_quiz_expires_at = ? WHERE telegram_id = ?').run(
      picked.id,
      expiresAt,
      req.auth!.user.telegram_id
    );

    res.json({
      id: picked.id,
      question: picked.question,
      options: JSON.parse(picked.options_json) as string[],
      durationSeconds: 15,
    });
  });

  app.post('/api/quiz/answer', requireAuth, async (req, res) => {
    if (!(await ensureSubscribed(req, res))) return;
    const questionId = Number(req.body?.questionId);
    const answerIndex = Number(req.body?.answerIndex);

    const db = getDb();
    const user = db
      .prepare('SELECT active_quiz_id, active_quiz_expires_at FROM users WHERE telegram_id = ?')
      .get(req.auth!.user.telegram_id) as { active_quiz_id: number | null; active_quiz_expires_at: number };

    if (!user.active_quiz_id || user.active_quiz_id !== questionId) {
      res.status(400).json({ error: "Savol eskirgan yoki noto'g'ri." });
      return;
    }

    const expired = Date.now() > user.active_quiz_expires_at;
    const q = db.prepare('SELECT * FROM quiz_questions WHERE id = ?').get(questionId) as DbQuestion | undefined;
    if (!q) {
      res.status(404).json({ error: 'Savol topilmadi.' });
      return;
    }

    const isCorrect = !expired && Number.isInteger(answerIndex) && answerIndex === q.correct_index;

    withTransaction((tx) => {
      tx.prepare(
        `UPDATE users
         SET active_quiz_id = NULL, active_quiz_expires_at = 0, last_quiz_at = ?,
             spins = spins + ?, updated_at = datetime('now')
         WHERE telegram_id = ?`
      ).run(Date.now(), isCorrect ? 1 : 0, req.auth!.user.telegram_id);

      if (isCorrect) {
        tx.prepare(
          'INSERT INTO transactions (telegram_id, kind, title, amount, spins_delta) VALUES (?, ?, ?, 0, 1)'
        ).run(req.auth!.user.telegram_id, 'quiz', "Bonus savol to'g'ri javobi");
        tx.prepare('INSERT INTO notifications (telegram_id, title, body) VALUES (?, ?, ?)').run(
          req.auth!.user.telegram_id,
          "To'g'ri javob! +1 imkoniyat",
          "Bonus savolga to'g'ri javob berdingiz va +1 imkoniyat yutdingiz."
        );
      }
    });

    const updated = db.prepare('SELECT spins FROM users WHERE telegram_id = ?').get(req.auth!.user.telegram_id) as {
      spins: number;
    };

    res.json({
      correct: isCorrect,
      expired,
      correctIndex: q.correct_index,
      spins: updated.spins,
      message: expired
        ? 'Vaqt tugadi!'
        : isCorrect
        ? "Barakalla! +1 imkoniyat qo'shildi."
        : "Afsus, javob noto'g'ri. 1 daqiqadan keyin qayta urinib ko'ring.",
    });
  });

  // Add Group / Channel task claim (works cleanly in standalone mode too)
  app.post('/api/tasks/group-claim', requireAuth, async (req, res) => {
    if (!(await ensureSubscribed(req, res))) return;
    const targetType = req.body?.targetType === 'channel' ? 'channel' : 'group';
    const rawHandle = String(req.body?.handle || '').trim();
    const cleaned = rawHandle.replace(/^https?:\/\/t\.me\//i, '').replace(/\/.*$/, '');
    const handle = cleaned.startsWith('@') ? cleaned : `@${cleaned}`;

    if (!/^@[a-zA-Z0-9_]{4,64}$/.test(handle)) {
      res.status(400).json({ error: "Iltimos, to'g'ri @username kiriting (kamida 4 ta belgi)." });
      return;
    }

    if (!req.auth!.isWeb && config.botToken) {
      const count = await checkChatMemberCount(handle);
      if (count === null) {
        res.status(400).json({
          error: `Bot (@${config.botUsername}) hali ${handle} guruh/kanaliga admin qilib qo'shilmagan.`,
        });
        return;
      }
      if (count < 50) {
        res.status(400).json({
          error: `A'zolar soni ${count} ta. Kamida 50 ta a'zoga ega bo'lishi kerak.`,
        });
        return;
      }
    }

    try {
      withTransaction((db) => {
        db.prepare('INSERT INTO group_claims (telegram_id, target_type, target_handle) VALUES (?, ?, ?)').run(
          req.auth!.user.telegram_id,
          targetType,
          handle.toLowerCase()
        );
        db.prepare("UPDATE users SET spins = spins + 1, updated_at = datetime('now') WHERE telegram_id = ?").run(
          req.auth!.user.telegram_id
        );
        db.prepare(
          'INSERT INTO transactions (telegram_id, kind, title, amount, spins_delta) VALUES (?, ?, ?, 0, 1)'
        ).run(req.auth!.user.telegram_id, 'group_task', `${targetType === 'channel' ? 'Kanal' : 'Guruh'}: ${handle}`);
      });
      const updated = getDb()
        .prepare('SELECT spins FROM users WHERE telegram_id = ?')
        .get(req.auth!.user.telegram_id) as { spins: number };
      res.json({
        ok: true,
        spins: updated.spins,
        message: `${handle} qabul qilindi! Sizga +1 imkoniyat berildi.`,
      });
    } catch {
      res.status(409).json({ error: 'Bu guruh yoki kanal uchun bonus avval olingan.' });
    }
  });

  // Winners & Proof
  app.get('/api/winners', (_req, res) => {
    const db = getDb();
    const testimonials = db
      .prepare('SELECT * FROM testimonials ORDER BY id DESC LIMIT 50')
      .all() as unknown as DbTestimonial[];
    const approvedSum = Number(
      (db.prepare("SELECT COALESCE(SUM(amount), 0) as s FROM withdrawals WHERE status = 'approved'").get() as {
        s: number;
      }).s
    );
    const offset = Number(getSetting('total_paid_offset', '48750000'));
    res.json({
      totalPaid: offset + approvedSum,
      testimonials,
    });
  });

  // Withdrawals
  app.post('/api/withdrawals', requireAuth, async (req, res) => {
    if (!(await ensureSubscribed(req, res))) return;
    const amount = Math.floor(Number(req.body?.amount));
    const method = String(req.body?.method || '').trim();
    const cardNumber = String(req.body?.cardNumber || '').replace(/\D/g, '');
    const cardHolder = String(req.body?.cardHolder || '').trim().slice(0, 80);
    const phoneRaw = String(req.body?.phone || '').replace(/[^\d+]/g, '');
    const phone = phoneRaw.startsWith('+998') ? phoneRaw : `+998${phoneRaw.replace(/^998/, '').replace(/\D/g, '')}`;

    const minWithdrawal = Number(getSetting('min_withdrawal_som', String(config.minWithdrawalSom)));
    const requiredRefs = Number(getSetting('required_referrals', String(config.requiredReferralsForWithdrawal)));

    if (!VALID_METHODS.has(method)) {
      res.status(400).json({ error: "To'lov usulini tanlang." });
      return;
    }
    if (!Number.isFinite(amount) || amount < minWithdrawal) {
      res.status(400).json({ error: `Minimal summa — ${minWithdrawal.toLocaleString('uz-UZ')} so'm.` });
      return;
    }
    if (CARD_METHODS.has(method) && cardNumber.length !== 16) {
      res.status(400).json({ error: "Karta raqami 16 ta raqamdan iborat bo'lishi kerak." });
      return;
    }
    if (CARD_METHODS.has(method) && cardHolder.length < 3) {
      res.status(400).json({ error: 'Karta egasining ism-familiyasini kiriting.' });
      return;
    }
    if (!/^\+998\d{9}$/.test(phone)) {
      res.status(400).json({ error: 'Telefon raqamini +998 XX XXX XX XX formatida kiriting.' });
      return;
    }

    try {
      const result = withTransaction((db) => {
        const user = db.prepare('SELECT * FROM users WHERE telegram_id = ?').get(req.auth!.user.telegram_id) as
          | DbUser
          | undefined;
        if (!user) throw new Error('USER_NOT_FOUND');

        const refCount = Number(
          (db.prepare('SELECT COUNT(*) as c FROM users WHERE referred_by = ?').get(user.telegram_id) as { c: number }).c
        );
        if (refCount < requiredRefs) {
          throw new Error(`NEED_REFS:${refCount}:${requiredRefs}`);
        }
        if (user.balance < amount) {
          throw new Error('LOW_BALANCE');
        }

        const updated = db
          .prepare("UPDATE users SET balance = balance - ?, updated_at = datetime('now') WHERE telegram_id = ? AND balance >= ?")
          .run(amount, user.telegram_id, amount);
        if (Number(updated.changes) === 0) throw new Error('LOW_BALANCE');

        const maskedCard =
          CARD_METHODS.has(method) && cardNumber.length === 16
            ? `${cardNumber.slice(0, 4)} •••• •••• ${cardNumber.slice(-4)}`
            : phone;

        const insert = db
          .prepare(
            `INSERT INTO withdrawals (telegram_id, user_name, amount, method, card_number, card_holder, phone, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`
          )
          .run(
            user.telegram_id,
            `${user.first_name}${user.last_name ? ' ' + user.last_name : ''}`,
            amount,
            method,
            maskedCard,
            cardHolder || user.first_name,
            phone
          );

        db.prepare(
          'INSERT INTO transactions (telegram_id, kind, title, amount, spins_delta) VALUES (?, ?, ?, ?, 0)'
        ).run(user.telegram_id, 'withdrawal', `Pul yechish (${method})`, -amount);

        db.prepare('INSERT INTO notifications (telegram_id, title, body) VALUES (?, ?, ?)').run(
          user.telegram_id,
          "So'rov qabul qilindi",
          `${amount.toLocaleString('uz-UZ')} so'm (${method}) yechish so'rovingiz ko'rib chiqilmoqda.`
        );

        const nextUser = db.prepare('SELECT balance FROM users WHERE telegram_id = ?').get(user.telegram_id) as {
          balance: number;
        };

        return { id: Number(insert.lastInsertRowid), balance: nextUser.balance, maskedCard };
      });

      if (!req.auth!.isWeb && config.botToken && config.adminTelegramIds.size > 0) {
        const msg = `💸 <b>Yangi pul yechish so'rovi #${result.id}</b>\nSumma: <b>${amount.toLocaleString('uz-UZ')} so'm</b>\nUsul: ${method}\nTelefon: ${phone}`;
        for (const adminId of config.adminTelegramIds) {
          void sendTelegramMessage(adminId, msg);
        }
      }

      res.status(201).json({
        ok: true,
        withdrawalId: result.id,
        balance: result.balance,
        message: "Pul yechish so'rovingiz muvaffaqiyatli yuborildi!",
      });
    } catch (err) {
      if (err instanceof Error) {
        if (err.message.startsWith('NEED_REFS:')) {
          const [, have, need] = err.message.split(':');
          res.status(400).json({
            error: `Pul yechish uchun kamida ${need} ta do'st taklif qilish kerak. Hozir: ${have} / ${need}.`,
          });
          return;
        }
        if (err.message === 'LOW_BALANCE') {
          res.status(400).json({ error: "Balansingizda yetarli mablag' yo'q." });
          return;
        }
      }
      res.status(500).json({ error: 'Server xatosi' });
    }
  });

  app.post('/api/notifications/read', requireAuth, (req, res) => {
    getDb()
      .prepare('UPDATE notifications SET is_read = 1 WHERE telegram_id = ?')
      .run(req.auth!.user.telegram_id);
    res.json({ ok: true });
  });

  // ==================== ADMIN AUTH (STANDALONE WEB) ====================
  app.get('/api/admin/status', (_req, res) => {
    res.json({
      configured: isAdminPasscodeConfigured(),
      usesEnvPasscode: Boolean(config.adminPasscode),
    });
  });

  app.post('/api/admin/setup', (req, res) => {
    if (isAdminPasscodeConfigured()) {
      res.status(409).json({ error: "Admin paroli allaqachon o'rnatilgan." });
      return;
    }
    const passcode = String(req.body?.passcode || '').trim();
    if (passcode.length < 4 || passcode.length > 64) {
      res.status(400).json({ error: 'Parol kamida 4 ta belgidan iborat bo‘lsin.' });
      return;
    }
    const hash = hashPasscode(passcode);
    setSetting('admin_password_hash', hash);
    res.status(201).json({ token: signAdminToken() });
  });

  app.post('/api/admin/login', (req, res) => {
    const passcode = String(req.body?.passcode || '').trim();
    if (!verifySubmittedAdminPasscode(passcode)) {
      res.status(401).json({ error: "Admin paroli noto'g'ri." });
      return;
    }
    res.json({ token: signAdminToken() });
  });

  // ==================== ADMIN ROUTES ====================
  app.get('/api/admin/overview', requireAuth, requireAdmin, (_req, res) => {
    const db = getDb();
    const userCount = Number((db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c);
    const pendingWithdrawals = Number(
      (db.prepare("SELECT COUNT(*) as c FROM withdrawals WHERE status = 'pending'").get() as { c: number }).c
    );
    const totalBalance = Number(
      (db.prepare('SELECT COALESCE(SUM(balance), 0) as s FROM users').get() as { s: number }).s
    );
    res.json({
      stats: {
        userCount,
        pendingWithdrawals,
        totalBalance,
        botConfigured: !config.standaloneWebMode && Boolean(config.botToken),
        botUsername: config.botUsername,
        mode: config.standaloneWebMode ? 'web' : 'live',
      },
      settings: {
        minWithdrawalSom: Number(getSetting('min_withdrawal_som', String(config.minWithdrawalSom))),
        requiredReferrals: Number(getSetting('required_referrals', String(config.requiredReferralsForWithdrawal))),
      },
      channels: getAllChannels(),
      segments: getWheelSegments(),
      questions: db.prepare('SELECT * FROM quiz_questions ORDER BY id DESC').all(),
      withdrawals: db.prepare('SELECT * FROM withdrawals ORDER BY id DESC LIMIT 100').all(),
      testimonials: db.prepare('SELECT * FROM testimonials ORDER BY id DESC LIMIT 50').all(),
    });
  });

  app.post('/api/admin/channels', requireAuth, requireAdmin, (req, res) => {
    const rawUser = String(req.body?.username || '').trim();
    const handle = rawUser.replace(/^https?:\/\/t\.me\//i, '').replace(/\/.*$/, '').replace(/^@/, '');
    const title = String(req.body?.title || handle).trim().slice(0, 80);
    if (!/^[a-zA-Z0-9_]{4,64}$/.test(handle)) {
      res.status(400).json({ error: "Noto'g'ri kanal username." });
      return;
    }
    const username = `@${handle}`;
    const url = `https://t.me/${handle}`;
    if (!isValidTelegramChannelUrl(url)) {
      res.status(400).json({ error: "Noto'g'ri kanal havolasi." });
      return;
    }
    try {
      const result = getDb()
        .prepare('INSERT INTO channels (username, title, url, is_active, sort_order) VALUES (?, ?, ?, 1, 99)')
        .run(username, title, url);
      res.status(201).json({ id: Number(result.lastInsertRowid), username, title, url, is_active: 1 });
    } catch {
      res.status(409).json({ error: "Bu kanal allaqachon qo'shilgan." });
    }
  });

  app.patch('/api/admin/channels/:id', requireAuth, requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const isActive = req.body?.isActive ? 1 : 0;
    getDb().prepare('UPDATE channels SET is_active = ? WHERE id = ?').run(isActive, id);
    res.json({ ok: true });
  });

  app.delete('/api/admin/channels/:id', requireAuth, requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    getDb().prepare('DELETE FROM channels WHERE id = ?').run(id);
    res.json({ ok: true });
  });

  app.patch('/api/admin/segments/:id', requireAuth, requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const label = String(req.body?.label || '').trim().slice(0, 40);
    const amount = Math.max(0, Math.floor(Number(req.body?.amount) || 0));
    const weight = Math.max(1, Math.min(1000, Math.floor(Number(req.body?.weight) || 1)));
    const isLoss = req.body?.isLoss ? 1 : 0;
    if (!label) {
      res.status(400).json({ error: 'Segment nomi kiritilishi shart.' });
      return;
    }
    getDb()
      .prepare('UPDATE wheel_segments SET label = ?, amount = ?, weight = ?, is_loss = ? WHERE id = ?')
      .run(label, isLoss ? 0 : amount, weight, isLoss, id);
    res.json({ ok: true });
  });

  app.post('/api/admin/questions', requireAuth, requireAdmin, (req, res) => {
    const question = String(req.body?.question || '').trim().slice(0, 220);
    const options = Array.isArray(req.body?.options)
      ? req.body.options.map((o: unknown) => String(o || '').trim().slice(0, 80)).filter(Boolean)
      : [];
    const correctIndex = Number(req.body?.correctIndex);
    if (!question || options.length < 2 || !Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= options.length) {
      res.status(400).json({ error: "Savol, kamida 2 ta variant va to'g'ri javob indeksini kiriting." });
      return;
    }
    const result = getDb()
      .prepare('INSERT INTO quiz_questions (question, options_json, correct_index, is_active) VALUES (?, ?, ?, 1)')
      .run(question, JSON.stringify(options), correctIndex);
    res.status(201).json({ id: Number(result.lastInsertRowid) });
  });

  app.delete('/api/admin/questions/:id', requireAuth, requireAdmin, (req, res) => {
    getDb().prepare('DELETE FROM quiz_questions WHERE id = ?').run(Number(req.params.id));
    res.json({ ok: true });
  });

  app.post('/api/admin/withdrawals/:id/action', requireAuth, requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const action = String(req.body?.action || '');
    const note = String(req.body?.note || '').trim().slice(0, 180);
    if (!['approve', 'reject', 'refund'].includes(action)) {
      res.status(400).json({ error: "Noto'g'ri amal." });
      return;
    }
    try {
      withTransaction((db) => {
        const w = db.prepare('SELECT * FROM withdrawals WHERE id = ?').get(id) as DbWithdrawal | undefined;
        if (!w) throw new Error('NOT_FOUND');
        if (w.status !== 'pending' && !(action === 'refund' && w.status === 'rejected')) {
          throw new Error('INVALID_STATE');
        }
        const nextStatus = action === 'approve' ? 'approved' : action === 'reject' ? 'rejected' : 'refunded';
        db.prepare("UPDATE withdrawals SET status = ?, admin_note = ?, updated_at = datetime('now') WHERE id = ?").run(
          nextStatus,
          note || null,
          id
        );

        if (action === 'refund') {
          db.prepare("UPDATE users SET balance = balance + ?, updated_at = datetime('now') WHERE telegram_id = ?").run(
            w.amount,
            w.telegram_id
          );
          addTransaction(w.telegram_id, 'refund', `Qaytarildi (#${w.id})`, w.amount, 0);
          addNotification(
            w.telegram_id,
            "Mablag' qaytarildi",
            `#${w.id} so'rov bo'yicha ${w.amount.toLocaleString('uz-UZ')} so'm balansingizga qaytarildi.`
          );
        } else if (action === 'approve') {
          addNotification(
            w.telegram_id,
            "To'lov tasdiqlandi!",
            `${w.amount.toLocaleString('uz-UZ')} so'm (${w.method}) to'lovingiz muvaffaqiyatli amalga oshirildi.`
          );
        } else {
          addNotification(
            w.telegram_id,
            "So'rov rad etildi",
            `#${w.id} so'rov rad etildi. ${note || "Qo'shimcha ma'lumot uchun admin bilan bog'laning."}`
          );
        }
      });
      res.json({ ok: true });
    } catch (err) {
      if (err instanceof Error && err.message === 'NOT_FOUND') {
        res.status(404).json({ error: "So'rov topilmadi." });
        return;
      }
      res.status(400).json({ error: "Bu so'rov holatini o'zgartirib bo'lmaydi." });
    }
  });

  app.post('/api/admin/testimonials', requireAuth, requireAdmin, (req, res) => {
    const winnerName = String(req.body?.winnerName || '').trim().slice(0, 80);
    const city = String(req.body?.city || 'Toshkent').trim().slice(0, 60);
    const method = String(req.body?.method || 'Uzcard').trim().slice(0, 30);
    const amount = Math.max(1000, Math.floor(Number(req.body?.amount) || 0));
    const quote = String(req.body?.quote || '').trim().slice(0, 260);
    const paidDate = String(req.body?.paidDate || new Date().toLocaleDateString('ru-RU')).trim().slice(0, 20);
    const cardMask = String(req.body?.cardMask || '8600 •••• 0000').trim().slice(0, 30);

    if (!winnerName || !quote) {
      res.status(400).json({ error: "G'olib ismi va fikrini kiriting." });
      return;
    }
    const result = getDb()
      .prepare(
        'INSERT INTO testimonials (winner_name, city, method, amount, quote, paid_date, is_verified, card_mask) VALUES (?, ?, ?, ?, ?, ?, 1, ?)'
      )
      .run(winnerName, city, method, amount, quote, paidDate, cardMask);
    res.status(201).json({ id: Number(result.lastInsertRowid) });
  });

  app.delete('/api/admin/testimonials/:id', requireAuth, requireAdmin, (req, res) => {
    getDb().prepare('DELETE FROM testimonials WHERE id = ?').run(Number(req.params.id));
    res.json({ ok: true });
  });

  app.patch('/api/admin/settings', requireAuth, requireAdmin, (req, res) => {
    if (req.body?.minWithdrawalSom !== undefined) {
      const val = Math.max(1000, Math.floor(Number(req.body.minWithdrawalSom) || 10000));
      setSetting('min_withdrawal_som', String(val));
    }
    if (req.body?.requiredReferrals !== undefined) {
      const val = Math.max(0, Math.min(100, Math.floor(Number(req.body.requiredReferrals) || 0)));
      setSetting('required_referrals', String(val));
    }
    res.json({ ok: true });
  });

  // Frontend serving: Vite middleware in dev, dist/ in production
  if (!config.isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api/')) {
          next();
          return;
        }
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  // Clean JSON error handler for unexpected server errors
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[Omadli Baraban] Unhandled error:', err.message);
    res.status(500).json({ error: 'Server xatosi yuz berdi.' });
  });

  app.listen(config.port, '0.0.0.0', () => {
    console.log(
      `[Omadli Baraban] Server listening on port ${config.port} (${
        config.standaloneWebMode ? 'STANDALONE WEB MODE' : 'TELEGRAM BOT MODE'
      })`
    );
    if (!config.standaloneWebMode) {
      void configureBotOnBoot();
      void startBotPollingIfEnabled();
    }
  });
}

void createServer();
