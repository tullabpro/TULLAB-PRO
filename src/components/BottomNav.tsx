import { Tag, Newspaper, User, MessageSquareWarning } from 'lucide-react';
import type { Language, NavTab } from '../types.ts';
import { t } from '../data/i18n.ts';
import { RobotMascot } from './RobotMascot.tsx';

interface BottomNavProps {
  activeTab: NavTab;
  onChangeTab: (tab: NavTab) => void;
  lang: Language;
}

export function BottomNav({ activeTab, onChangeTab, lang }: BottomNavProps) {
  const strings = t(lang);

  const items: Array<{ id: NavTab; label: string; icon?: typeof Tag; isCenter?: boolean }> = [
    { id: 'offers', label: strings.nav.offers, icon: Tag },
    { id: 'news', label: strings.nav.news, icon: Newspaper },
    { id: 'ai', label: strings.nav.ai, isCenter: true },
    { id: 'profile', label: strings.nav.profile, icon: User },
    { id: 'complaints', label: strings.nav.complaints, icon: MessageSquareWarning },
  ];

  return (
    <nav
      aria-label="Primary navigation"
      className="no-print fixed bottom-0 inset-x-0 z-40 pointer-events-none"
    >
      <div className="mx-auto max-w-2xl pointer-events-auto">
        <div className="relative pt-[41px] -mt-[41px]">
          {/* Sculpted navigation bar surface with exact circular curved cutout */}
          <div
            aria-hidden="true"
            dir="ltr"
            className="pointer-events-none absolute inset-x-0 bottom-0 top-[41px] flex flex-col drop-shadow-[0_-6px_22px_rgba(23,21,43,0.10)] dark:drop-shadow-[0_-6px_26px_rgba(0,0,0,0.48)]"
          >
            <div className="flex h-16 w-full items-stretch">
              {/* Left wing */}
              <div className="flex-1 -me-[1px] rounded-tl-[26px] bg-white dark:bg-[#1A1730] border-t border-[#ECE9F6] dark:border-[#2C2748]" />

              {/* Center circular cradle notch — fixed width prevents distortion on any screen */}
              <svg
                width="144"
                height="64"
                viewBox="0 0 144 64"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="w-[144px] h-[64px] shrink-0 block"
              >
                <path
                  d="M 0,0 L 12.97,0 A 18,18 0 0 1 29.84,11.71 A 45,45 0 0 0 114.16,11.71 A 18,18 0 0 1 131.03,0 L 144,0 L 144,64 L 0,64 Z"
                  className="fill-white dark:fill-[#1A1730]"
                />
                <path
                  d="M 0,0.5 L 12.97,0.5 A 18,18 0 0 1 29.84,11.71 A 45,45 0 0 0 114.16,11.71 A 18,18 0 0 1 131.03,0.5 L 144,0.5"
                  className="stroke-[#ECE9F6] dark:stroke-[#2C2748]"
                  strokeWidth="1"
                />
              </svg>

              {/* Right wing */}
              <div className="flex-1 -ms-[1px] rounded-tr-[26px] bg-white dark:bg-[#1A1730] border-t border-[#ECE9F6] dark:border-[#2C2748]" />
            </div>

            {/* Solid safe-area extension for notched mobile devices */}
            <div className="flex-1 bg-white dark:bg-[#1A1730]" />
          </div>

          {/* Navigation items row — balanced 2 on each side of the prominent centerpiece */}
          <div className="relative z-10 grid grid-cols-[1fr_1fr_96px_1fr_1fr] items-center h-16 px-1">
            {items.map((item) => {
              const active = activeTab === item.id;

              if (item.isCenter) {
                return (
                  <div key={item.id} className="relative flex h-full items-start justify-center">
                    {/* Soft ambient purple glow halo under elevated circle */}
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute -top-[39px] h-[76px] w-[76px] rounded-full bg-[#7655D9]/38 blur-xl transition-opacity duration-300 ${
                        active ? 'opacity-95 animate-ai-glow' : 'opacity-75 animate-ai-glow'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => onChangeTab('ai')}
                      aria-label={item.label}
                      title={item.label}
                      aria-current={active ? 'page' : undefined}
                      className={`group absolute -top-[41px] flex h-[74px] w-[74px] items-center justify-center overflow-hidden rounded-full text-white ring-[3px] ring-white/95 dark:ring-[#1A1730] border-[1.5px] border-[#D8CBFF]/80 bg-[radial-gradient(circle_at_30%_22%,#9A7FF0_0%,#7655D9_56%,#5B3AC2_100%)] transition-[transform,box-shadow,filter] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.04] hover:brightness-105 active:scale-[0.92] active:translate-y-0.5 active:brightness-95 focus:outline-none focus-visible:ring-[#BDA7FF] ${
                        active
                          ? 'shadow-[0_14px_30px_rgba(118,85,217,0.52),0_6px_14px_rgba(23,21,43,0.22),0_0_0_2px_rgba(189,167,255,0.45),inset_0_2px_4px_rgba(255,255,255,0.42)]'
                          : 'shadow-[0_12px_26px_rgba(118,85,217,0.44),0_5px_12px_rgba(23,21,43,0.18),0_0_0_1px_rgba(189,167,255,0.32),inset_0_2px_4px_rgba(255,255,255,0.36)]'
                      }`}
                    >
                      {/* Subtle top dome glass highlight */}
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-3 top-1.5 h-5 rounded-full bg-gradient-to-b from-white/35 to-transparent"
                      />
                      <span className="relative z-10 flex items-center justify-center transition-transform duration-150 group-active:scale-95">
                        <RobotMascot className="h-[54px] w-[54px]" />
                      </span>
                    </button>
                  </div>
                );
              }

              const Icon = item.icon!;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex flex-col items-center justify-center min-h-[56px] gap-1 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#7655D9] rounded-xl ${
                    active
                      ? 'text-[#7655D9] dark:text-[#BDA7FF]'
                      : 'text-[#6E6C80] dark:text-[#9D98B6] hover:text-[#20202A] dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.3 : 1.8} />
                  <span className="text-[10.5px] font-semibold leading-none whitespace-nowrap">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="relative z-10 h-[env(safe-area-inset-bottom)]" />
        </div>
      </div>
    </nav>
  );
}
