import crypto from 'crypto';
import fs from 'fs';
import { DatabaseSync } from 'node:sqlite';
import path from 'path';
import { config } from './config.js';

export interface DbUser {
  telegram_id: number;
  username: string | null;
  first_name: string;
  last_name: string | null;
  photo_url: string | null;
  balance: number;
  spins: number;
  round_step: number;
  bank: number;
  gift_box_ready: number;
  referred_by: number | null;
  referral_rewarded: number;
  is_subscribed: number;
  last_quiz_at: number;
  active_quiz_id: number | null;
  active_quiz_expires_at: number;
  created_at: string;
  updated_at: string;
}

export interface DbChannel {
  id: number;
  username: string;
  title: string;
  url: string;
  is_active: number;
  sort_order: number;
}

export interface DbSegment {
  id: number;
  label: string;
  amount: number;
  is_loss: number;
  weight: number;
  color: string;
  sort_order: number;
}

export interface DbQuestion {
  id: number;
  question: string;
  options_json: string;
  correct_index: number;
  is_active: number;
}

export interface DbWithdrawal {
  id: number;
  telegram_id: number;
  user_name: string;
  amount: number;
  method: string;
  card_number: string;
  card_holder: string;
  phone: string;
  status: 'pending' | 'approved' | 'rejected' | 'refunded';
  admin_note: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbTestimonial {
  id: number;
  winner_name: string;
  city: string;
  method: string;
  amount: number;
  quote: string;
  paid_date: string;
  is_verified: number;
  card_mask: string;
}

export interface DbNotification {
  id: number;
  telegram_id: number;
  title: string;
  body: string;
  is_read: number;
  created_at: string;
}

export interface DbTransaction {
  id: number;
  telegram_id: number;
  kind: string;
  title: string;
  amount: number;
  spins_delta: number;
  created_at: string;
}

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;
  const dir = path.dirname(config.sqlitePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const db = new DatabaseSync(config.sqlitePath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  initSchema(db);
  seedDefaults(db);
  dbInstance = db;
  return db;
}

export function withTransaction<T>(fn: (db: DatabaseSync) => T): T {
  const db = getDb();
  db.exec('BEGIN IMMEDIATE;');
  try {
    const result = fn(db);
    db.exec('COMMIT;');
    return result;
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      telegram_id INTEGER PRIMARY KEY,
      username TEXT,
      first_name TEXT NOT NULL,
      last_name TEXT,
      photo_url TEXT,
      balance INTEGER NOT NULL DEFAULT 0,
      spins INTEGER NOT NULL DEFAULT 3,
      round_step INTEGER NOT NULL DEFAULT 1,
      bank INTEGER NOT NULL DEFAULT 0,
      gift_box_ready INTEGER NOT NULL DEFAULT 0,
      referred_by INTEGER,
      referral_rewarded INTEGER NOT NULL DEFAULT 0,
      is_subscribed INTEGER NOT NULL DEFAULT 0,
      last_quiz_at INTEGER NOT NULL DEFAULT 0,
      active_quiz_id INTEGER,
      active_quiz_expires_at INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS channels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      url TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS wheel_segments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      label TEXT NOT NULL,
      amount INTEGER NOT NULL DEFAULT 0,
      is_loss INTEGER NOT NULL DEFAULT 0,
      weight INTEGER NOT NULL DEFAULT 10,
      color TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS quiz_questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question TEXT NOT NULL,
      options_json TEXT NOT NULL,
      correct_index INTEGER NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS withdrawals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      telegram_id INTEGER NOT NULL,
      user_name TEXT NOT NULL,
      amount INTEGER NOT NULL,
      method TEXT NOT NULL,
      card_number TEXT NOT NULL DEFAULT '',
      card_holder TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      admin_note TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (telegram_id) REFERENCES users(telegram_id)
    );

    CREATE TABLE IF NOT EXISTS testimonials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      winner_name TEXT NOT NULL,
      city TEXT NOT NULL,
      method TEXT NOT NULL,
      amount INTEGER NOT NULL,
      quote TEXT NOT NULL,
      paid_date TEXT NOT NULL,
      is_verified INTEGER NOT NULL DEFAULT 1,
      card_mask TEXT NOT NULL DEFAULT '•••• 4821'
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      telegram_id INTEGER NOT NULL,
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      amount INTEGER NOT NULL DEFAULT 0,
      spins_delta INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (telegram_id) REFERENCES users(telegram_id)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      telegram_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (telegram_id) REFERENCES users(telegram_id)
    );

    CREATE TABLE IF NOT EXISTS group_claims (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      telegram_id INTEGER NOT NULL,
      target_type TEXT NOT NULL,
      target_handle TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(telegram_id, target_handle)
    );
  `);
}

function seedDefaults(db: DatabaseSync): void {
  const upsertSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  upsertSetting.run('min_withdrawal_som', String(config.minWithdrawalSom));
  upsertSetting.run('required_referrals', String(config.requiredReferralsForWithdrawal));
  upsertSetting.run('total_paid_offset', '48750000');

  const channelCount = Number((db.prepare('SELECT COUNT(*) as c FROM channels').get() as { c: number }).c);
  if (channelCount === 0) {
    const insertChannel = db.prepare(
      'INSERT OR IGNORE INTO channels (username, title, url, is_active, sort_order) VALUES (?, ?, ?, 1, ?)'
    );
    const defaultTitles: Record<string, string> = {
      '@parfumera_rasmiy': 'Parfumera Rasmiy',
      '@parfumeralar_uz': 'Parfumeralar UZ',
    };
    config.requiredChannels.forEach((ch, idx) => {
      const clean = ch.startsWith('@') ? ch : `@${ch}`;
      const handle = clean.slice(1);
      const title = defaultTitles[clean.toLowerCase()] || handle.replace(/_/g, ' ');
      insertChannel.run(clean, title, `https://t.me/${handle}`, idx + 1);
    });
  }

  const segCount = Number((db.prepare('SELECT COUNT(*) as c FROM wheel_segments').get() as { c: number }).c);
  if (segCount === 0) {
    const insertSeg = db.prepare(
      'INSERT INTO wheel_segments (label, amount, is_loss, weight, color, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
    );
    const segments = [
      { label: "10 000 so'm", amount: 10000, is_loss: 0, weight: 8, color: '#D97706' },
      { label: 'OMAD KELMADI', amount: 0, is_loss: 1, weight: 22, color: '#1E293B' },
      { label: "2 000 so'm", amount: 2000, is_loss: 0, weight: 24, color: '#1D4ED8' },
      { label: "5 000 so'm", amount: 5000, is_loss: 0, weight: 14, color: '#B91C1C' },
      { label: 'OMAD KELMADI', amount: 0, is_loss: 1, weight: 20, color: '#312E81' },
      { label: "2 000 so'm", amount: 2000, is_loss: 0, weight: 22, color: '#047857' },
      { label: "5 000 so'm", amount: 5000, is_loss: 0, weight: 12, color: '#9333EA' },
      { label: "10 000 so'm", amount: 10000, is_loss: 0, weight: 6, color: '#CA8A04' },
    ];
    segments.forEach((s, i) => insertSeg.run(s.label, s.amount, s.is_loss, s.weight, s.color, i + 1));
  }

  const qCount = Number((db.prepare('SELECT COUNT(*) as c FROM quiz_questions').get() as { c: number }).c);
  if (qCount === 0) {
    const insertQ = db.prepare(
      'INSERT INTO quiz_questions (question, options_json, correct_index, is_active) VALUES (?, ?, ?, 1)'
    );
    const questions = [
      {
        q: "O'zbekistonning poytaxti qaysi shahar?",
        o: ['Samarqand', 'Toshkent', 'Buxoro', 'Xiva'],
        c: 1,
      },
      {
        q: 'Bir yilda nechta oy bor?',
        o: ['10 ta', '11 ta', '12 ta', '14 ta'],
        c: 2,
      },
      {
        q: "O'zbekistonda milliy valyuta qanday ataladi?",
        o: ['Tanga', "So'm", 'Riyal', 'Manat'],
        c: 1,
      },
      {
        q: 'Registon maydoni qaysi shaharda joylashgan?',
        o: ['Toshkent', 'Namangan', 'Samarqand', "Farg'ona"],
        c: 2,
      },
      {
        q: "Dunyodagi eng katta okean qaysi?",
        o: ['Atlantika okeani', 'Hind okeani', 'Shimoliy Muz okeani', 'Tinch okeani'],
        c: 3,
      },
      {
        q: 'Bir soatda necha daqiqa bor?',
        o: ['30 daqiqa', '45 daqiqa', '60 daqiqa', '100 daqiqa'],
        c: 2,
      },
      {
        q: "O'zbekiston bayrog'ida nechta yulduz tasvirlangan?",
        o: ['10 ta', '12 ta', '8 ta', '15 ta'],
        c: 1,
      },
      {
        q: 'Suvning kimyoviy formulasi qanday?',
        o: ['CO2', 'O2', 'H2O', 'NaCl'],
        c: 2,
      },
    ];
    for (const item of questions) {
      insertQ.run(item.q, JSON.stringify(item.o), item.c);
    }
  }

  const tCount = Number((db.prepare('SELECT COUNT(*) as c FROM testimonials').get() as { c: number }).c);
  if (tCount === 0) {
    const insertT = db.prepare(
      'INSERT INTO testimonials (winner_name, city, method, amount, quote, paid_date, is_verified, card_mask) VALUES (?, ?, ?, ?, ?, ?, 1, ?)'
    );
    const items = [
      {
        name: 'Dilshod Karimov',
        city: 'Toshkent',
        method: 'Uzcard',
        amount: 25000,
        quote: "Avval ishonmagan edim, lekin barabanda yutib Uzcard kartamga 20 daqiqada tushdi. Rahmat!",
        date: '19.12.2026',
        mask: '8600 •••• 4192',
      },
      {
        name: 'Madina Toshmatova',
        city: 'Samarqand',
        method: 'Humo',
        amount: 42000,
        quote: "Do'stlarimni taklif qilib bonus savollarni ishladim. Humo kartamga to'liq o'tkazib berishdi.",
        date: '18.12.2026',
        mask: '9860 •••• 7734',
      },
      {
        name: 'Jasur Abdullayev',
        city: "Farg'ona",
        method: 'Click',
        amount: 18000,
        quote: "Sovg'a qutisidan 5 000 so'm chiqdi, keyin barabanda yana yutdim. Juda zo'r o'yin ekan.",
        date: '16.12.2026',
        mask: '99890 ••• 1842',
      },
      {
        name: 'Nilufar Raximova',
        city: 'Buxoro',
        method: 'Payme',
        amount: 55000,
        quote: "Final bosqichgacha yetib bordim va pulimni Payme orqali oldim. Hammaga omad!",
        date: '14.12.2026',
        mask: '8600 •••• 2208',
      },
    ];
    for (const item of items) {
      insertT.run(item.name, item.city, item.method, item.amount, item.quote, item.date, item.mask);
    }
  }
}

export function getSetting(key: string, fallback: string): string {
  const row = getDb().prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined;
  return row ? row.value : fallback;
}

export function setSetting(key: string, value: string): void {
  getDb()
    .prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .run(key, value);
}

export function getActiveChannels(): DbChannel[] {
  return getDb()
    .prepare('SELECT * FROM channels WHERE is_active = 1 ORDER BY sort_order ASC, id ASC')
    .all() as unknown as DbChannel[];
}

export function getAllChannels(): DbChannel[] {
  return getDb()
    .prepare('SELECT * FROM channels ORDER BY sort_order ASC, id ASC')
    .all() as unknown as DbChannel[];
}

export function getWheelSegments(): DbSegment[] {
  return getDb()
    .prepare('SELECT * FROM wheel_segments ORDER BY sort_order ASC, id ASC')
    .all() as unknown as DbSegment[];
}

export function pickWeightedSegment(segments: DbSegment[]): { segment: DbSegment; index: number } {
  const totalWeight = segments.reduce((sum, s) => sum + Math.max(0, Number(s.weight) || 0), 0);
  if (totalWeight <= 0) {
    return { segment: segments[0], index: 0 };
  }
  const roll = crypto.randomInt(0, totalWeight);
  let cursor = 0;
  for (let i = 0; i < segments.length; i++) {
    cursor += Math.max(0, Number(segments[i].weight) || 0);
    if (roll < cursor) return { segment: segments[i], index: i };
  }
  return { segment: segments[segments.length - 1], index: segments.length - 1 };
}

export function addNotification(telegramId: number, title: string, body: string): void {
  getDb()
    .prepare('INSERT INTO notifications (telegram_id, title, body) VALUES (?, ?, ?)')
    .run(telegramId, title, body);
}

export function addTransaction(
  telegramId: number,
  kind: string,
  title: string,
  amount: number,
  spinsDelta = 0
): void {
  getDb()
    .prepare('INSERT INTO transactions (telegram_id, kind, title, amount, spins_delta) VALUES (?, ?, ?, ?, ?)')
    .run(telegramId, kind, title, amount, spinsDelta);
}

export function getOrCreateUser(profile: {
  telegramId: number;
  username?: string | null;
  firstName: string;
  lastName?: string | null;
  photoUrl?: string | null;
  referrerId?: number | null;
}): { user: DbUser; isNew: boolean } {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM users WHERE telegram_id = ?').get(profile.telegramId) as
    | DbUser
    | undefined;
  if (existing) {
    db.prepare(
      `UPDATE users
       SET username = ?, first_name = ?, last_name = ?, photo_url = ?, updated_at = datetime('now')
       WHERE telegram_id = ?`
    ).run(
      profile.username ?? existing.username,
      profile.firstName || existing.first_name,
      profile.lastName ?? existing.last_name,
      profile.photoUrl ?? existing.photo_url,
      profile.telegramId
    );
    const updated = db.prepare('SELECT * FROM users WHERE telegram_id = ?').get(profile.telegramId) as unknown as DbUser;
    return { user: updated, isNew: false };
  }

  let validReferrer: number | null = null;
  if (profile.referrerId && profile.referrerId !== profile.telegramId) {
    const refExists = db.prepare('SELECT telegram_id FROM users WHERE telegram_id = ?').get(profile.referrerId);
    if (refExists) validReferrer = profile.referrerId;
  }

  db.prepare(
    `INSERT INTO users (telegram_id, username, first_name, last_name, photo_url, balance, spins, round_step, bank, gift_box_ready, referred_by)
     VALUES (?, ?, ?, ?, ?, 0, 3, 1, 0, 0, ?)`
  ).run(
    profile.telegramId,
    profile.username ?? null,
    profile.firstName || "O'yinchi",
    profile.lastName ?? null,
    profile.photoUrl ?? null,
    validReferrer
  );

  addNotification(
    profile.telegramId,
    'Xush kelibsiz!',
    "Omadli Baraban o'yiniga xush kelibsiz! Sizga 3 ta bepul imkoniyat berildi."
  );

  // Seed friendly starter referrals only for the local demo preview user if none exist
  if (!config.isProd && profile.telegramId === 7770001) {
    const refCheck = db.prepare('SELECT COUNT(*) as c FROM users WHERE referred_by = ?').get(profile.telegramId) as { c: number };
    if (Number(refCheck.c) === 0) {
      db.prepare(
        `INSERT OR IGNORE INTO users (telegram_id, username, first_name, last_name, balance, spins, referred_by, referral_rewarded, is_subscribed)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1)`
      ).run(9000101, 'aziz_bek', 'Azizbek', 'Norov', 12000, 1, profile.telegramId);
      db.prepare(
        `INSERT OR IGNORE INTO users (telegram_id, username, first_name, last_name, balance, spins, referred_by, referral_rewarded, is_subscribed)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1)`
      ).run(9000102, 'sevara_uz', 'Sevara', 'Qodirova', 7000, 2, profile.telegramId);
      addNotification(
        profile.telegramId,
        "Do'st qo'shildi (+1)",
        "Azizbek Norov sizning havolangiz orqali qo'shildi. Sizga +1 imkoniyat berildi!"
      );
    }
  }

  const created = db.prepare('SELECT * FROM users WHERE telegram_id = ?').get(profile.telegramId) as unknown as DbUser;
  return { user: created, isNew: true };
}

export function visitorIdToNumericId(visitorId: string): number {
  const hash = crypto.createHash('sha256').update(visitorId).digest();
  // Safe positive 48-bit integer in range [1_000_000_000, 999_999_999_999]
  const raw = hash.readUIntBE(0, 6);
  return 1_000_000_000 + (raw % 899_999_999_999);
}

export function hashPasscode(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasscode(passcode: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(passcode, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function rewardReferrerIfEligible(userId: number): void {
  withTransaction((db) => {
    const user = db.prepare('SELECT telegram_id, first_name, referred_by, referral_rewarded FROM users WHERE telegram_id = ?').get(
      userId
    ) as { telegram_id: number; first_name: string; referred_by: number | null; referral_rewarded: number } | undefined;
    if (!user || !user.referred_by || user.referral_rewarded === 1) return;

    const updated = db
      .prepare('UPDATE users SET referral_rewarded = 1, updated_at = datetime(\'now\') WHERE telegram_id = ? AND referral_rewarded = 0')
      .run(userId);
    if (Number(updated.changes) === 0) return;

    db.prepare('UPDATE users SET spins = spins + 1, updated_at = datetime(\'now\') WHERE telegram_id = ?').run(
      user.referred_by
    );
    db.prepare(
      'INSERT INTO transactions (telegram_id, kind, title, amount, spins_delta) VALUES (?, ?, ?, 0, 1)'
    ).run(user.referred_by, 'referral', `Do'st bonusi: ${user.first_name}`);
    db.prepare('INSERT INTO notifications (telegram_id, title, body) VALUES (?, ?, ?)').run(
      user.referred_by,
      "Yangi do'st (+1 imkoniyat)",
      `${user.first_name} kanallarga a'zo bo'lib o'yinga kirdi! Sizga +1 imkoniyat qo'shildi.`
    );
  });
}
