-- Omadli Baraban (Omad Shou) — Production PostgreSQL Schema
-- Bot: @baraban_2027_bot

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  telegram_id BIGINT PRIMARY KEY,
  username TEXT,
  first_name TEXT NOT NULL,
  last_name TEXT,
  photo_url TEXT,
  balance BIGINT NOT NULL DEFAULT 0 CHECK (balance >= 0),
  spins INTEGER NOT NULL DEFAULT 3 CHECK (spins >= 0),
  round_step INTEGER NOT NULL DEFAULT 1,
  bank BIGINT NOT NULL DEFAULT 0,
  gift_box_ready BOOLEAN NOT NULL DEFAULT FALSE,
  referred_by BIGINT REFERENCES users(telegram_id),
  referral_rewarded BOOLEAN NOT NULL DEFAULT FALSE,
  is_subscribed BOOLEAN NOT NULL DEFAULT FALSE,
  last_quiz_at BIGINT NOT NULL DEFAULT 0,
  active_quiz_id INTEGER,
  active_quiz_expires_at BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_referred_by ON users(referred_by);

CREATE TABLE IF NOT EXISTS channels (
  id SERIAL PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS wheel_segments (
  id SERIAL PRIMARY KEY,
  label TEXT NOT NULL,
  amount INTEGER NOT NULL DEFAULT 0,
  is_loss BOOLEAN NOT NULL DEFAULT FALSE,
  weight INTEGER NOT NULL DEFAULT 10 CHECK (weight >= 0),
  color TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS quiz_questions (
  id SERIAL PRIMARY KEY,
  question TEXT NOT NULL,
  options_json JSONB NOT NULL,
  correct_index INTEGER NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS withdrawals (
  id SERIAL PRIMARY KEY,
  telegram_id BIGINT NOT NULL REFERENCES users(telegram_id),
  user_name TEXT NOT NULL,
  amount BIGINT NOT NULL CHECK (amount > 0),
  method TEXT NOT NULL,
  card_number TEXT NOT NULL DEFAULT '',
  card_holder TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'refunded')),
  admin_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_withdrawals_status ON withdrawals(status);

CREATE TABLE IF NOT EXISTS testimonials (
  id SERIAL PRIMARY KEY,
  winner_name TEXT NOT NULL,
  city TEXT NOT NULL,
  method TEXT NOT NULL,
  amount BIGINT NOT NULL,
  quote TEXT NOT NULL,
  paid_date TEXT NOT NULL,
  is_verified BOOLEAN NOT NULL DEFAULT TRUE,
  card_mask TEXT NOT NULL DEFAULT '•••• 0000'
);

CREATE TABLE IF NOT EXISTS transactions (
  id SERIAL PRIMARY KEY,
  telegram_id BIGINT NOT NULL REFERENCES users(telegram_id),
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  amount BIGINT NOT NULL DEFAULT 0,
  spins_delta INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  telegram_id BIGINT NOT NULL REFERENCES users(telegram_id),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS group_claims (
  id SERIAL PRIMARY KEY,
  telegram_id BIGINT NOT NULL REFERENCES users(telegram_id),
  target_type TEXT NOT NULL CHECK (target_type IN ('group', 'channel')),
  target_handle TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(telegram_id, target_handle)
);

-- Default mandatory channels
INSERT INTO channels (username, title, url, is_active, sort_order) VALUES
  ('@Parfumera_Rasmiy', 'Parfumera Rasmiy', 'https://t.me/Parfumera_Rasmiy', TRUE, 1),
  ('@Parfumeralar_uz', 'Parfumeralar UZ', 'https://t.me/Parfumeralar_uz', TRUE, 2)
ON CONFLICT (username) DO NOTHING;
