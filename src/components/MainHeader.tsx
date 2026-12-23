import { useEffect, useState } from 'react';
import { Bell, User } from 'lucide-react';
import type { Language } from '../types.ts';
import { t } from '../data/i18n.ts';

interface MainHeaderProps {
  lang: Language;
  unreadCount: number;
  isAuthenticated: boolean;
  authLoading: boolean;
  studentName: string | null;
  avatarUrl?: string | null;
  onOpenNotifications: () => void;
  onOpenProfile: () => void;
  onOpenLogin?: () => void;
  onGoHome: () => void;
}

export function MainHeader({
  lang,
  unreadCount,
  isAuthenticated,
  authLoading,
  studentName,
  avatarUrl,
  onOpenNotifications,
  onOpenProfile,
  onOpenLogin,
  onGoHome,
}: MainHeaderProps) {
  const strings = t(lang);
  const initial = studentName?.trim().charAt(0).toUpperCase() || 'T';
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [avatarUrl]);

  return (
    <header className="no-print fixed top-0 inset-x-0 z-40 h-14 bg-white/95 dark:bg-[#1A1730]/95 backdrop-blur-md shadow-[0_2px_14px_rgba(23,21,43,0.06)] dark:shadow-[0_2px_14px_rgba(0,0,0,0.35)] border-b border-[#ECE9F6] dark:border-[#2C2748] pt-safe">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-4 sm:px-6" dir="ltr">
        {/* Left: Brand Name */}
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7655D9] rounded-lg py-1"
          aria-label={strings.brandName}
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#7655D9] text-white shadow-sm">
            <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none" aria-hidden="true">
              <path
                d="M16 4L18.6 6.6H22V10L24.6 12.6L22 15.2V18.6H18.6L16 21.2L13.4 18.6H10V15.2L7.4 12.6L10 10V6.6H13.4L16 4Z"
                stroke="#BDA7FF"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path
                d="M6 16C10 16 13.5 17.5 16 20.5C18.5 17.5 22 16 26 16V26.5C22 26.5 18.5 28 16 30C13.5 28 10 26.5 6 26.5V16Z"
                stroke="#FFFFFF"
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="text-lg font-extrabold tracking-tight text-[#17152B] dark:text-white">
            {lang === 'ar' ? 'طلاب برو' : 'TULLAB PRO'}
          </span>
        </button>

        {/* Right: Notifications & User Profile icons */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label={strings.notifications}
            className="relative flex h-11 w-11 items-center justify-center rounded-full text-[#20202A] dark:text-[#EAE7F5] hover:bg-[#F7F6FA] dark:hover:bg-[#272245] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7655D9]"
          >
            <Bell className="h-[22px] w-[22px]" strokeWidth={1.9} />
            {unreadCount > 0 && (
              <span className="absolute top-2 end-2 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#7655D9] px-1 text-[10px] font-bold text-white ring-2 ring-white dark:ring-[#1A1730] font-mono-num">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {!authLoading && !isAuthenticated && onOpenLogin && (
            <button
              type="button"
              onClick={onOpenLogin}
              className="h-9 px-3 rounded-xl bg-[#7655D9] text-white text-xs font-bold hover:bg-[#6342CA] transition-colors whitespace-nowrap shrink-0"
            >
              {strings.guest.headerLogin}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenProfile}
            aria-label={strings.nav.profile}
            className="flex h-11 w-11 items-center justify-center rounded-full text-[#20202A] dark:text-[#EAE7F5] hover:bg-[#F7F6FA] dark:hover:bg-[#272245] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7655D9]"
          >
            {authLoading ? (
              <span className="h-8 w-8 rounded-full bg-[#ECE9F6] dark:bg-[#2C2748] animate-pulse" />
            ) : isAuthenticated ? (
              avatarUrl && !imgFailed ? (
                <img
                  src={avatarUrl}
                  alt={studentName || strings.nav.profile}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="h-8 w-8 rounded-full object-cover ring-2 ring-[#7655D9]/35"
                />
              ) : (
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#7655D9] text-xs font-bold text-white">
                  {initial}
                </span>
              )
            ) : (
              <User className="h-[22px] w-[22px]" strokeWidth={1.9} />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
