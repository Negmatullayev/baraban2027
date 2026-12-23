import { Gift, Trophy, Users, Wallet } from 'lucide-react';
import { GameTab } from '../types';

interface BottomNavProps {
  activeTab: GameTab;
  onSelect: (tab: GameTab) => void;
  hasGiftReady: boolean;
}

export function BottomNav({ activeTab, onSelect, hasGiftReady }: BottomNavProps) {
  const items: Array<{ id: GameTab; label: string; icon: typeof Trophy }> = [
    { id: 'winners', label: 'Natijalar', icon: Trophy },
    { id: 'friends', label: "Do'stlar", icon: Users },
    { id: 'bonus', label: 'Bonus', icon: Gift },
    { id: 'balance', label: 'Balans', icon: Wallet },
  ];

  const renderSideTab = (item: { id: GameTab; label: string; icon: typeof Trophy }) => {
    const Icon = item.icon;
    const active = activeTab === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => onSelect(item.id)}
        className={`relative flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl transition-colors active:scale-95 ${
          active ? 'text-amber-300' : 'text-blue-200/75 hover:text-white'
        }`}
      >
        <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.9} />
        <span className="whitespace-nowrap text-[10px] font-semibold tracking-tight">{item.label}</span>
        {item.id === 'bonus' && hasGiftReady && (
          <span className="absolute right-3 top-1.5 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-[#08133a]" />
        )}
      </button>
    );
  };

  return (
    <nav className="sticky bottom-0 z-30 pb-safe border-t border-amber-400/25 bg-[#08133a]/95 backdrop-blur-md">
      <div className="grid grid-cols-5 items-end px-1 pb-1.5 pt-1">
        {renderSideTab(items[0])}
        {renderSideTab(items[1])}

        {/* Center Elevated Baraban Tab */}
        <div className="flex flex-col items-center justify-end">
          <button
            type="button"
            onClick={() => onSelect('wheel')}
            className={`group -mt-6 flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 transition-transform active:scale-95 ${
              activeTab === 'wheel'
                ? 'border-amber-200 bg-gradient-to-b from-amber-300 via-amber-500 to-orange-600 text-[#1e1002] shadow-[0_6px_22px_rgba(245,185,53,0.55)]'
                : 'border-amber-400/80 bg-gradient-to-b from-[#1d3e9f] to-[#0d1f59] text-amber-200 shadow-[0_6px_18px_rgba(2,6,23,0.7)]'
            }`}
            aria-label="Baraban"
          >
            <img
              src="/src/assets/images/omad_wheel_emblem_1798010036447.jpg"
              alt="Baraban"
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-full object-cover ring-1 ring-amber-200/70"
            />
          </button>
          <span
            className={`mt-0.5 whitespace-nowrap text-[10px] font-bold tracking-tight ${
              activeTab === 'wheel' ? 'text-amber-300' : 'text-blue-200/85'
            }`}
          >
            Baraban
          </span>
        </div>

        {renderSideTab(items[2])}
        {renderSideTab(items[3])}
      </div>
    </nav>
  );
}
