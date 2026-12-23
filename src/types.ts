export interface ChannelInfo {
  id: number;
  username: string;
  title: string;
  url: string;
  is_active: number;
  sort_order: number;
}

export interface ChannelCheckResult {
  channel: ChannelInfo;
  joined: boolean;
  status: string;
  error?: string;
}

export interface WheelSegment {
  id: number;
  label: string;
  amount: number;
  is_loss: number;
  weight: number;
  color: string;
  sort_order: number;
}

export interface UserProfile {
  telegramId: number;
  username: string | null;
  firstName: string;
  lastName: string | null;
  photoUrl: string | null;
  balance: number;
  spins: number;
  roundStep: number;
  bank: number;
  giftBoxReady: boolean;
  isSubscribed: boolean;
  isAdmin: boolean;
  referralLink: string;
}

export interface ReferralEntry {
  telegram_id: number;
  first_name: string;
  last_name: string | null;
  username: string | null;
  is_subscribed: number;
  referral_rewarded: number;
  created_at: string;
}

export interface NotificationItem {
  id: number;
  title: string;
  body: string;
  is_read: number;
  created_at: string;
}

export interface TransactionItem {
  id: number;
  kind: string;
  title: string;
  amount: number;
  spins_delta: number;
  created_at: string;
}

export interface WithdrawalItem {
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
}

export interface TestimonialItem {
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

export interface GroupClaimItem {
  target_handle: string;
  target_type: string;
  created_at: string;
}

export interface AppStatePayload {
  mode: 'live' | 'demo' | 'web';
  botUsername: string;
  user: UserProfile;
  channels: ChannelInfo[];
  subscription: {
    subscribed: boolean;
    missing: ChannelInfo[];
    results: ChannelCheckResult[];
    mode: 'live' | 'demo' | 'web';
  };
  wheelSegments: WheelSegment[];
  referrals: ReferralEntry[];
  referralCount: number;
  minWithdrawalSom: number;
  requiredReferralsForWithdrawal: number;
  quizCooldownRemaining: number;
  notifications: NotificationItem[];
  unreadCount: number;
  transactions: TransactionItem[];
  withdrawals: WithdrawalItem[];
  groupClaims: GroupClaimItem[];
}

export interface QuizQuestion {
  id: number;
  question: string;
  options: string[];
  durationSeconds: number;
}

export interface SpinOutcome {
  segmentIndex: number;
  segment: WheelSegment;
  prize: number;
  spins: number;
  balance: number;
  bank: number;
  roundStep: number;
  giftBoxReady: boolean;
}

export interface GiftBoxReward {
  type: 'cash' | 'spin';
  amount: number;
  spins: number;
  label: string;
}

export interface GiftBoxOutcome {
  chosenIndex: number;
  reward: GiftBoxReward;
  boxes: GiftBoxReward[];
  balance: number;
  spins: number;
}

export type GameTab = 'winners' | 'friends' | 'wheel' | 'bonus' | 'balance';
export type StageView = 'splash' | 'entry' | 'gate' | 'main';
