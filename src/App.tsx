import { Bell, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { TopHeader } from './components/TopHeader';
import { AdminPanelModal } from './components/screens/AdminPanelModal';
import { BalanceScreen } from './components/screens/BalanceScreen';
import { BonusScreen } from './components/screens/BonusScreen';
import { EntryScreen } from './components/screens/EntryScreen';
import { FriendsScreen } from './components/screens/FriendsScreen';
import { GiftBoxScreen } from './components/screens/GiftBoxScreen';
import { SplashScreen } from './components/screens/SplashScreen';
import { SubscriptionGateScreen } from './components/screens/SubscriptionGateScreen';
import { WheelScreen } from './components/screens/WheelScreen';
import { WinnersScreen } from './components/screens/WinnersScreen';
import { ApiError, apiFetch, getDemoJoinedChannels, toggleDemoJoinedChannel } from './lib/api';
import { soundEngine } from './lib/audio';
import { formatDateTime } from './lib/format';
import { initTelegramWebApp, triggerHaptic } from './lib/telegram';
import { AppStatePayload, ChannelInfo, GameTab, GiftBoxOutcome, SpinOutcome, StageView } from './types';

export default function App() {
  const [view, setView] = useState<StageView>('splash');
  const [activeTab, setActiveTab] = useState<GameTab>('wheel');
  const [showGiftBox, setShowGiftBox] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);

  const [soundOn, setSoundOn] = useState(true);
  const [appState, setAppState] = useState<AppStatePayload | null>(null);
  const [gateChecking, setGateChecking] = useState(false);
  const [gateError, setGateError] = useState<string | null>(null);
  const [missingChannels, setMissingChannels] = useState<ChannelInfo[]>([]);
  const [demoJoined, setDemoJoined] = useState<string[]>(getDemoJoinedChannels());
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3000);
  }, []);

  const refreshState = useCallback(async () => {
    try {
      const data = await apiFetch<AppStatePayload>('/api/me');
      setAppState(data);
      setMissingChannels(data.subscription.missing || []);
    } catch (err) {
      if (err instanceof ApiError) {
        showToast(err.message);
      }
    }
  }, [showToast]);

  useEffect(() => {
    initTelegramWebApp();
    void (async () => {
      try {
        const session = await apiFetch<AppStatePayload>('/api/auth/session', { method: 'POST' });
        setAppState(session);
        setMissingChannels(session.subscription.missing || []);
      } catch (err) {
        if (err instanceof ApiError) {
          setGateError(err.message);
        }
      }
    })();
    return () => {
      soundEngine.stopMusic();
    };
  }, []);

  const handleToggleSound = () => {
    const next = soundEngine.toggle();
    setSoundOn(next);
    if (next && view !== 'splash') {
      soundEngine.startMusic();
    }
  };

  const handleEnterGame = async () => {
    soundEngine.playClick();
    if (soundOn) soundEngine.startMusic();
    await refreshState();
    setView('main');
  };

  const handleToggleDemoChannel = (username: string) => {
    const next = toggleDemoJoinedChannel(username);
    setDemoJoined(next);
    setGateError(null);
  };

  const handleVerifySubscription = async (skipWebGate = false) => {
    setGateChecking(true);
    setGateError(null);
    soundEngine.playClick();
    try {
      const res = await apiFetch<{
        subscribed: boolean;
        missingChannels: ChannelInfo[];
        state: AppStatePayload;
      }>('/api/subscription/check', {
        method: 'POST',
        body: JSON.stringify({ skipWebGate }),
      });
      setAppState(res.state);
      setMissingChannels(res.missingChannels);
      if (res.subscribed) {
        soundEngine.playWin();
        triggerHaptic('success');
        setView('main');
      } else {
        soundEngine.playLoss();
        triggerHaptic('error');
        setGateError("Kanallarga qo'shiling yoki pastdagi tugma orqali o'tkazib yuboring.");
      }
    } catch (err) {
      setGateError(err instanceof ApiError ? err.message : 'Tekshirishda server xatosi yuz berdi.');
    } finally {
      setGateChecking(false);
    }
  };

  const handleSpin = async (): Promise<SpinOutcome | null> => {
    try {
      const outcome = await apiFetch<SpinOutcome>('/api/wheel/spin', { method: 'POST' });
      setAppState((prev) =>
        prev
          ? {
              ...prev,
              user: {
                ...prev.user,
                spins: outcome.spins,
                balance: outcome.balance,
                bank: outcome.bank,
                roundStep: outcome.roundStep,
                giftBoxReady: outcome.giftBoxReady,
              },
            }
          : prev
      );
      window.setTimeout(() => void refreshState(), 4800);
      return outcome;
    } catch (err) {
      if (err instanceof ApiError && err.code === 'SUBSCRIPTION_REQUIRED') {
        const missing = (err.data?.missingChannels as ChannelInfo[]) || [];
        setMissingChannels(missing);
        setGateError(err.message);
        setView('gate');
        return null;
      }
      showToast(err instanceof ApiError ? err.message : 'Server xatosi');
      return null;
    }
  };

  const handleOpenGiftBox = async (boxIndex: number): Promise<GiftBoxOutcome | null> => {
    try {
      const outcome = await apiFetch<GiftBoxOutcome>('/api/giftbox/open', {
        method: 'POST',
        body: JSON.stringify({ boxIndex }),
      });
      await refreshState();
      return outcome;
    } catch (err) {
      if (err instanceof ApiError && err.code === 'SUBSCRIPTION_REQUIRED') {
        setView('gate');
        return null;
      }
      showToast(err instanceof ApiError ? err.message : 'Server xatosi');
      return null;
    }
  };

  const handleOpenNotifications = async () => {
    soundEngine.playClick();
    setShowNotifications(true);
    if (appState && appState.unreadCount > 0) {
      try {
        await apiFetch('/api/notifications/read', { method: 'POST' });
        setAppState((prev) =>
          prev
            ? {
                ...prev,
                unreadCount: 0,
                notifications: prev.notifications.map((n) => ({ ...n, is_read: 1 })),
              }
            : prev
        );
      } catch {
        // Ignore silent read error
      }
    }
  };

  const handleTabChange = (tab: GameTab) => {
    soundEngine.playClick();
    setShowGiftBox(false);
    setActiveTab(tab);
  };

  return (
    <div className="relative flex min-h-dvh w-full items-stretch justify-center overflow-hidden bg-[#04091e]">
      {/* Wide desktop ambient backdrop */}
      <div
        className="pointer-events-none fixed inset-0 bg-cover bg-center opacity-35 blur-2xl"
        style={{ backgroundImage: 'url(/src/assets/images/stage_backdrop_1798010034672.jpg)' }}
      />

      {/* Mobile-first 9:16 Telegram Mini App Stage Frame */}
      <div className="relative z-10 flex min-h-dvh w-full max-w-[430px] flex-col overflow-hidden bg-[#071033] shadow-[0_0_80px_rgba(0,0,0,0.85)] lg:border-x lg:border-amber-400/20">
        {/* Stage lighting backdrop inside app frame */}
        <div
          className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-60"
          style={{ backgroundImage: 'url(/src/assets/images/stage_backdrop_1798010034672.jpg)' }}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#07123c]/70 via-[#0b1b58]/55 to-[#050b24]/92" />

        {/* Screen Router */}
        <div className="relative z-10 flex flex-1 flex-col">
          {view === 'splash' && (
            <SplashScreen
              soundOn={soundOn}
              onToggleSound={handleToggleSound}
              onDone={() => setView('entry')}
            />
          )}

          {view === 'entry' && (
            <EntryScreen
              soundOn={soundOn}
              onToggleSound={handleToggleSound}
              onEnter={handleEnterGame}
            />
          )}

          {view === 'gate' && (
            <SubscriptionGateScreen
              channels={appState?.channels || []}
              results={appState?.subscription.results || []}
              missingChannels={missingChannels}
              errorText={gateError}
              checking={gateChecking}
              mode={appState?.mode || 'web'}
              demoJoined={demoJoined}
              onToggleDemoChannel={handleToggleDemoChannel}
              onVerify={handleVerifySubscription}
            />
          )}

          {view === 'main' && !appState && (
            <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
              <div className="stage-panel w-full max-w-[320px] rounded-3xl p-6">
                <div className="font-display text-[26px] font-extrabold text-amber-300">
                  Yuklanmoqda...
                </div>
                <p className="mt-2 text-[13px] text-blue-100/85">
                  {gateError || "O'yin ma'lumotlari yuklanmoqda, biroz kuting."}
                </p>
                <button
                  type="button"
                  onClick={() => void refreshState()}
                  className="btn-gold mt-4 h-11 w-full rounded-xl text-[14px] font-extrabold"
                >
                  Qayta urinish
                </button>
              </div>
            </div>
          )}

          {view === 'main' && appState && (
            <>
              <TopHeader
                user={appState.user}
                unreadCount={appState.unreadCount}
                soundOn={soundOn}
                onToggleSound={handleToggleSound}
                onOpenNotifications={handleOpenNotifications}
                onOpenAdmin={() => setShowAdmin(true)}
              />

              <main className="stage-scroll flex flex-1 flex-col overflow-y-auto">
                {showGiftBox ? (
                  <GiftBoxScreen
                    ready={appState.user.giftBoxReady}
                    onOpenBox={handleOpenGiftBox}
                    onBack={() => setShowGiftBox(false)}
                  />
                ) : activeTab === 'wheel' ? (
                  <WheelScreen
                    user={appState.user}
                    segments={appState.wheelSegments}
                    onSpin={handleSpin}
                    onOpenGiftBox={() => setShowGiftBox(true)}
                    onGoFriends={() => handleTabChange('friends')}
                    onGoBonus={() => handleTabChange('bonus')}
                  />
                ) : activeTab === 'bonus' ? (
                  <BonusScreen
                    botUsername={appState.botUsername}
                    giftBoxReady={appState.user.giftBoxReady}
                    quizCooldownRemaining={appState.quizCooldownRemaining}
                    groupClaims={appState.groupClaims}
                    onRefreshState={refreshState}
                    onOpenGiftBox={() => setShowGiftBox(true)}
                  />
                ) : activeTab === 'friends' ? (
                  <FriendsScreen
                    user={appState.user}
                    referrals={appState.referrals}
                    requiredForWithdrawal={appState.requiredReferralsForWithdrawal}
                  />
                ) : activeTab === 'winners' ? (
                  <WinnersScreen />
                ) : (
                  <BalanceScreen
                    user={appState.user}
                    referralCount={appState.referralCount}
                    requiredReferrals={appState.requiredReferralsForWithdrawal}
                    minWithdrawalSom={appState.minWithdrawalSom}
                    transactions={appState.transactions}
                    withdrawals={appState.withdrawals}
                    onGoFriends={() => handleTabChange('friends')}
                    onRefreshState={refreshState}
                  />
                )}
              </main>

              <BottomNav
                activeTab={activeTab}
                onSelect={handleTabChange}
                hasGiftReady={appState.user.giftBoxReady}
              />
            </>
          )}
        </div>

        {/* Toast */}
        {toast && (
          <div className="pointer-events-none fixed left-1/2 top-16 z-50 w-[90%] max-w-[360px] -translate-x-1/2 rounded-xl border border-amber-300/50 bg-[#0b194d]/95 px-4 py-2.5 text-center text-[13px] font-semibold text-amber-100 shadow-2xl">
            {toast}
          </div>
        )}

        {/* Notifications Sheet */}
        {showNotifications && appState && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm">
            <div className="stage-panel animate-modal-rise flex max-h-[75dvh] w-full max-w-[430px] flex-col rounded-t-3xl border-b-0">
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
                <div className="flex items-center gap-2 font-display text-[22px] font-extrabold text-amber-300">
                  <Bell className="h-5 w-5" />
                  Bildirishnomalar
                </div>
                <button
                  type="button"
                  onClick={() => setShowNotifications(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="stage-scroll flex-1 divide-y divide-white/10 overflow-y-auto px-5 py-2 pb-8">
                {appState.notifications.length === 0 ? (
                  <p className="py-8 text-center text-[13px] text-blue-200/80">
                    Hozircha bildirishnomalar yo&apos;q.
                  </p>
                ) : (
                  appState.notifications.map((n) => (
                    <div key={n.id} className="py-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-bold text-white">{n.title}</span>
                        <span className="text-[10px] text-blue-200/65">{formatDateTime(n.created_at)}</span>
                      </div>
                      <p className="mt-0.5 text-[12px] text-blue-100/85">{n.body}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* Admin Panel Modal */}
        {showAdmin && (
          <AdminPanelModal
            onClose={() => setShowAdmin(false)}
            onUpdated={refreshState}
          />
        )}
      </div>
    </div>
  );
}
