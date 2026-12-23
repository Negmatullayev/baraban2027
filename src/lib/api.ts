import { getReferralQueryParam } from './telegram';

const VISITOR_KEY = 'omadli_baraban_visitor_id';
const JOINED_KEY = 'omadli_baraban_joined_channels';

let adminBearerToken: string | null = null;

export function setAdminToken(token: string | null): void {
  adminBearerToken = token;
}

export function getAdminToken(): string | null {
  return adminBearerToken;
}

function getOrCreateVisitorId(): string {
  if (typeof window === 'undefined') return 'ssr_guest_0001';
  try {
    const existing = window.localStorage.getItem(VISITOR_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) return existing;
    const randomPart =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '')
        : `${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
    const nextId = `web_${randomPart.slice(0, 32)}`;
    window.localStorage.setItem(VISITOR_KEY, nextId);
    return nextId;
  } catch {
    return 'web_guest_fallback_01';
  }
}

export function getWebJoinedChannels(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(JOINED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function toggleWebJoinedChannel(handle: string): string[] {
  const current = getWebJoinedChannels();
  const lower = handle.toLowerCase();
  const exists = current.some((h) => h.toLowerCase() === lower);
  const next = exists ? current.filter((h) => h.toLowerCase() !== lower) : [...current, handle];
  try {
    window.localStorage.setItem(JOINED_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

// Keep backward-compatible aliases
export const getDemoJoinedChannels = getWebJoinedChannels;
export const toggleDemoJoinedChannel = toggleWebJoinedChannel;

export class ApiError extends Error {
  status: number;
  code?: string;
  data?: Record<string, unknown>;

  constructor(message: string, status: number, data?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.code = typeof data?.code === 'string' ? data.code : undefined;
    this.data = data;
  }
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-Visitor-Id', getOrCreateVisitorId());

  const refParam = getReferralQueryParam();
  if (refParam) headers.set('X-Ref-Param', refParam);

  const joined = getWebJoinedChannels();
  if (joined.length > 0) {
    headers.set('X-Web-Joined-Channels', joined.join(','));
  }

  if (adminBearerToken) {
    headers.set('Authorization', `Bearer ${adminBearerToken}`);
  }

  const res = await fetch(path, { ...options, headers });
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    json = { error: "Server javobini o'qib bo'lmadi." };
  }

  if (!res.ok) {
    throw new ApiError(
      typeof json.error === 'string' ? json.error : 'Server xatosi yuz berdi.',
      res.status,
      json
    );
  }
  return json as T;
}
