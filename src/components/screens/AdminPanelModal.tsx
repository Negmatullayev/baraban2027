import { Check, Loader2, Plus, RotateCcw, ShieldCheck, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ApiError, apiFetch } from '../../lib/api';
import { formatSom } from '../../lib/format';
import { ChannelInfo, TestimonialItem, WheelSegment, WithdrawalItem } from '../../types';

interface AdminOverview {
  stats: {
    userCount: number;
    pendingWithdrawals: number;
    totalBalance: number;
    botConfigured: boolean;
    botUsername: string;
    mode: 'live' | 'demo';
  };
  settings: {
    minWithdrawalSom: number;
    requiredReferrals: number;
  };
  channels: ChannelInfo[];
  segments: WheelSegment[];
  questions: Array<{ id: number; question: string; options_json: string; correct_index: number }>;
  withdrawals: WithdrawalItem[];
  testimonials: TestimonialItem[];
}

interface AdminPanelModalProps {
  onClose: () => void;
  onUpdated: () => Promise<void>;
}

type AdminTab = 'channels' | 'wheel' | 'withdrawals' | 'quiz' | 'winners';

export function AdminPanelModal({ onClose, onUpdated }: AdminPanelModalProps) {
  const [tab, setTab] = useState<AdminTab>('channels');
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  // Forms
  const [newChUser, setNewChUser] = useState('');
  const [newChTitle, setNewChTitle] = useState('');
  const [newQ, setNewQ] = useState('');
  const [newOpts, setNewOpts] = useState(['', '', '', '']);
  const [newCorrect, setNewCorrect] = useState(0);
  const [newWName, setNewWName] = useState('');
  const [newWAmount, setNewWAmount] = useState('25000');
  const [newWQuote, setNewWQuote] = useState('');
  const [minW, setMinW] = useState('10000');
  const [reqRefs, setReqRefs] = useState('9');

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<AdminOverview>('/api/admin/overview');
      setData(res);
      setMinW(String(res.settings.minWithdrawalSom));
      setReqRefs(String(res.settings.requiredReferrals));
    } catch (err) {
      setMsg(err instanceof ApiError ? err.message : 'Admin ma’lumotlarini yuklab bo‘lmadi');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const flash = (text: string) => {
    setMsg(text);
    window.setTimeout(() => setMsg(null), 2600);
  };

  const addChannel = async () => {
    try {
      await apiFetch('/api/admin/channels', {
        method: 'POST',
        body: JSON.stringify({ username: newChUser, title: newChTitle }),
      });
      setNewChUser('');
      setNewChTitle('');
      await load();
      await onUpdated();
      flash("Kanal qo'shildi");
    } catch (err) {
      flash(err instanceof ApiError ? err.message : 'Xatolik');
    }
  };

  const toggleChannel = async (ch: ChannelInfo) => {
    await apiFetch(`/api/admin/channels/${ch.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: ch.is_active !== 1 }),
    });
    await load();
    await onUpdated();
  };

  const deleteChannel = async (id: number) => {
    await apiFetch(`/api/admin/channels/${id}`, { method: 'DELETE' });
    await load();
    await onUpdated();
  };

  const updateWeight = async (seg: WheelSegment, weight: number) => {
    await apiFetch(`/api/admin/segments/${seg.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ label: seg.label, amount: seg.amount, weight, isLoss: seg.is_loss === 1 }),
    });
    await load();
    await onUpdated();
    flash('Baraban vazni yangilandi');
  };

  const handleWithdrawalAction = async (id: number, action: 'approve' | 'reject' | 'refund') => {
    await apiFetch(`/api/admin/withdrawals/${id}/action`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    });
    await load();
    await onUpdated();
    flash('So‘rov holati yangilandi');
  };

  const addQuestion = async () => {
    const cleanOpts = newOpts.map((o) => o.trim()).filter(Boolean);
    try {
      await apiFetch('/api/admin/questions', {
        method: 'POST',
        body: JSON.stringify({ question: newQ, options: cleanOpts, correctIndex: newCorrect }),
      });
      setNewQ('');
      setNewOpts(['', '', '', '']);
      await load();
      flash("Savol qo'shildi");
    } catch (err) {
      flash(err instanceof ApiError ? err.message : 'Xatolik');
    }
  };

  const addTestimonial = async () => {
    try {
      await apiFetch('/api/admin/testimonials', {
        method: 'POST',
        body: JSON.stringify({
          winnerName: newWName,
          amount: Number(newWAmount),
          quote: newWQuote,
          method: 'Uzcard',
          city: 'Toshkent',
        }),
      });
      setNewWName('');
      setNewWQuote('');
      await load();
      flash("G'olib fikri qo'shildi");
    } catch (err) {
      flash(err instanceof ApiError ? err.message : 'Xatolik');
    }
  };

  const saveSettings = async () => {
    await apiFetch('/api/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify({ minWithdrawalSom: Number(minW), requiredReferrals: Number(reqRefs) }),
    });
    await load();
    await onUpdated();
    flash('Sozlamalar saqlandi');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm">
      <div className="stage-panel flex max-h-[92dvh] w-full max-w-[420px] flex-col overflow-hidden rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-amber-300/25 px-4 py-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-amber-300" />
            <h2 className="font-display text-[22px] font-extrabold text-amber-300">Admin Panel</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 overflow-x-auto border-b border-white/10 px-3 py-2">
          {(
            [
              ['channels', 'Kanallar'],
              ['wheel', 'Baraban'],
              ['withdrawals', "To'lovlar"],
              ['quiz', 'Savollar'],
              ['winners', "G'oliblar"],
            ] as Array<[AdminTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-[12px] font-bold ${
                tab === id ? 'bg-amber-400 text-[#1c1002]' : 'bg-white/5 text-blue-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {msg && (
          <div className="bg-amber-400/20 px-4 py-2 text-center text-[12px] font-bold text-amber-200">
            {msg}
          </div>
        )}

        <div className="stage-scroll flex-1 overflow-y-auto p-4 text-[13px]">
          {loading || !data ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-amber-300" />
            </div>
          ) : (
            <>
              {/* Mini stats */}
              <div className="mb-4 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-[#071033] p-2">
                  <div className="text-[10px] text-blue-200/75">O&apos;yinchilar</div>
                  <div className="font-bold text-white tabular-nums">{data.stats.userCount}</div>
                </div>
                <div className="rounded-xl bg-[#071033] p-2">
                  <div className="text-[10px] text-blue-200/75">Kutilmoqda</div>
                  <div className="font-bold text-amber-300 tabular-nums">{data.stats.pendingWithdrawals}</div>
                </div>
                <div className="rounded-xl bg-[#071033] p-2">
                  <div className="text-[10px] text-blue-200/75">Bot holati</div>
                  <div className={`font-bold ${data.stats.botConfigured ? 'text-emerald-300' : 'text-amber-200'}`}>
                    {data.stats.botConfigured ? 'Jonli' : 'Demo'}
                  </div>
                </div>
              </div>

              {tab === 'channels' && (
                <div className="space-y-3">
                  <div className="rounded-xl border border-amber-300/20 bg-[#071033]/80 p-3 text-[11px] text-blue-100/90">
                    <strong>Muhim:</strong> @{data.stats.botUsername} botini barcha kanallarga <strong>Admin</strong> qilib qo&apos;shing.
                  </div>
                  {data.channels.map((ch) => (
                    <div key={ch.id} className="flex items-center justify-between gap-2 rounded-xl bg-[#071033] px-3 py-2.5">
                      <div className="min-w-0">
                        <div className="truncate font-bold text-white">{ch.title}</div>
                        <div className="truncate text-[11px] text-blue-200/75">{ch.username}</div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleChannel(ch)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                            ch.is_active ? 'bg-emerald-500/25 text-emerald-300' : 'bg-white/10 text-slate-300'
                          }`}
                        >
                          {ch.is_active ? 'Faol' : "O'chiq"}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteChannel(ch.id)}
                          className="rounded-lg bg-rose-500/20 p-1.5 text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  <div className="space-y-2 border-t border-white/10 pt-3">
                    <input
                      value={newChUser}
                      onChange={(e) => setNewChUser(e.target.value)}
                      placeholder="@yangi_kanal"
                      className="h-10 w-full rounded-xl border border-amber-300/30 bg-[#071033] px-3 text-white"
                    />
                    <input
                      value={newChTitle}
                      onChange={(e) => setNewChTitle(e.target.value)}
                      placeholder="Kanal nomi"
                      className="h-10 w-full rounded-xl border border-amber-300/30 bg-[#071033] px-3 text-white"
                    />
                    <button onClick={addChannel} className="btn-gold flex h-10 w-full items-center justify-center gap-1.5 rounded-xl font-bold">
                      <Plus className="h-4 w-4" /> Kanal qo&apos;shish
                    </button>
                  </div>
                </div>
              )}

              {tab === 'wheel' && (
                <div className="space-y-2.5">
                  {data.segments.map((seg) => (
                    <div key={seg.id} className="flex items-center justify-between gap-2 rounded-xl bg-[#071033] px-3 py-2">
                      <div>
                        <div className="font-bold text-white">{seg.label}</div>
                        <div className="text-[11px] text-blue-200/70">Vazn (ehtimollik ulushi)</div>
                      </div>
                      <input
                        type="number"
                        defaultValue={seg.weight}
                        onBlur={(e) => updateWeight(seg, Number(e.target.value))}
                        className="h-9 w-20 rounded-lg border border-amber-300/30 bg-[#0b194d] px-2 text-center font-bold text-amber-300 tabular-nums"
                      />
                    </div>
                  ))}

                  <div className="mt-4 space-y-2 border-t border-white/10 pt-3">
                    <div className="font-bold text-amber-300">Pul yechish sozlamalari</div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        value={minW}
                        onChange={(e) => setMinW(e.target.value)}
                        placeholder="Min so'm"
                        className="h-10 rounded-xl border border-amber-300/30 bg-[#071033] px-3 text-white"
                      />
                      <input
                        type="number"
                        value={reqRefs}
                        onChange={(e) => setReqRefs(e.target.value)}
                        placeholder="Do'stlar soni"
                        className="h-10 rounded-xl border border-amber-300/30 bg-[#071033] px-3 text-white"
                      />
                    </div>
                    <button onClick={saveSettings} className="btn-gold h-10 w-full rounded-xl font-bold">
                      Saqlash
                    </button>
                  </div>
                </div>
              )}

              {tab === 'withdrawals' && (
                <div className="space-y-2.5">
                  {data.withdrawals.length === 0 ? (
                    <div className="py-6 text-center text-blue-200/80">Hali so&apos;rovlar yo&apos;q</div>
                  ) : (
                    data.withdrawals.map((w) => (
                      <div key={w.id} className="rounded-xl bg-[#071033] p-3">
                        <div className="flex justify-between font-bold text-white">
                          <span>{w.user_name}</span>
                          <span className="text-amber-300 tabular-nums">{formatSom(w.amount)}</span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-blue-200/80">
                          {w.method} · {w.card_number} · {w.phone}
                        </div>
                        <div className="mt-2 flex items-center gap-1.5">
                          {w.status === 'pending' ? (
                            <>
                              <button
                                onClick={() => handleWithdrawalAction(w.id, 'approve')}
                                className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-500/25 py-1.5 text-[11px] font-bold text-emerald-300"
                              >
                                <Check className="h-3.5 w-3.5" /> Tasdiqlash
                              </button>
                              <button
                                onClick={() => handleWithdrawalAction(w.id, 'reject')}
                                className="flex-1 rounded-lg bg-rose-500/25 py-1.5 text-[11px] font-bold text-rose-300"
                              >
                                Rad
                              </button>
                              <button
                                onClick={() => handleWithdrawalAction(w.id, 'refund')}
                                className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-sky-500/25 py-1.5 text-[11px] font-bold text-sky-300"
                              >
                                <RotateCcw className="h-3.5 w-3.5" /> Qaytarish
                              </button>
                            </>
                          ) : (
                            <span className="text-[11px] font-bold uppercase text-blue-200">{w.status}</span>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {tab === 'quiz' && (
                <div className="space-y-2.5">
                  {data.questions.map((q) => (
                    <div key={q.id} className="flex items-start justify-between gap-2 rounded-xl bg-[#071033] p-2.5">
                      <div className="text-[12px] text-white">{q.question}</div>
                      <button
                        onClick={async () => {
                          await apiFetch(`/api/admin/questions/${q.id}`, { method: 'DELETE' });
                          await load();
                        }}
                        className="shrink-0 rounded-lg bg-rose-500/20 p-1.5 text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  <div className="space-y-2 border-t border-white/10 pt-3">
                    <input
                      value={newQ}
                      onChange={(e) => setNewQ(e.target.value)}
                      placeholder="Yangi savol matni"
                      className="h-10 w-full rounded-xl border border-amber-300/30 bg-[#071033] px-3 text-white"
                    />
                    {newOpts.map((o, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <input
                          type="radio"
                          checked={newCorrect === i}
                          onChange={() => setNewCorrect(i)}
                        />
                        <input
                          value={o}
                          onChange={(e) => {
                            const copy = [...newOpts];
                            copy[i] = e.target.value;
                            setNewOpts(copy);
                          }}
                          placeholder={`Variant ${i + 1}`}
                          className="h-9 flex-1 rounded-xl border border-white/15 bg-[#071033] px-3 text-white"
                        />
                      </div>
                    ))}
                    <button onClick={addQuestion} className="btn-gold h-10 w-full rounded-xl font-bold">
                      Savol qo&apos;shish
                    </button>
                  </div>
                </div>
              )}

              {tab === 'winners' && (
                <div className="space-y-2.5">
                  {data.testimonials.map((t) => (
                    <div key={t.id} className="flex items-start justify-between gap-2 rounded-xl bg-[#071033] p-2.5">
                      <div>
                        <div className="font-bold text-white">
                          {t.winner_name} · <span className="text-amber-300">{formatSom(t.amount)}</span>
                        </div>
                        <div className="text-[11px] text-blue-200/80">{t.quote}</div>
                      </div>
                      <button
                        onClick={async () => {
                          await apiFetch(`/api/admin/testimonials/${t.id}`, { method: 'DELETE' });
                          await load();
                        }}
                        className="shrink-0 rounded-lg bg-rose-500/20 p-1.5 text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  <div className="space-y-2 border-t border-white/10 pt-3">
                    <input
                      value={newWName}
                      onChange={(e) => setNewWName(e.target.value)}
                      placeholder="G'olib ismi"
                      className="h-10 w-full rounded-xl border border-amber-300/30 bg-[#071033] px-3 text-white"
                    />
                    <input
                      type="number"
                      value={newWAmount}
                      onChange={(e) => setNewWAmount(e.target.value)}
                      placeholder="Summa"
                      className="h-10 w-full rounded-xl border border-amber-300/30 bg-[#071033] px-3 text-white"
                    />
                    <textarea
                      value={newWQuote}
                      onChange={(e) => setNewWQuote(e.target.value)}
                      placeholder="G'olib fikri"
                      className="w-full rounded-xl border border-amber-300/30 bg-[#071033] p-3 text-white"
                      rows={2}
                    />
                    <button onClick={addTestimonial} className="btn-gold h-10 w-full rounded-xl font-bold">
                      Fikr qo&apos;shish
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
