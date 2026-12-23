import { getTelegramInitData, getTelegramStartParam } from './telegram';

let demoJoinedChannels: string[] = [];

export function getDemoJoinedChannels(): string[] {
  return [...demoJoinedChannels];
}

export function setDemoJoinedChannels(handles: string[]): void {
  demoJoinedChannels = Array.from(new Set(handles));
}

export function toggleDemoJoinedChannel(handle: string): string[] {
  const lower = handle.toLowerCase();
  if (demoJoinedChannels.some((h) => h.toLowerCase() === lower)) {
    demoJoinedChannels = demoJoinedChannels.filter((h) => h.toLowerCase() !== lower);
  } else {
    demoJoinedChannels = [...demoJoinedChannels, handle];
  }
  return [...demoJoinedChannels];
}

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
  const initData = getTelegramInitData();
  if (initData) {
    headers.set('X-Telegram-Init-Data', initData);
  } else {
    const startParam = getTelegramStartParam();
    if (startParam) headers.set('X-Demo-Start-Param', startParam);
    if (demoJoinedChannels.length > 0) {
      headers.set('X-Demo-Joined-Channels', demoJoinedChannels.join(','));
    }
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
