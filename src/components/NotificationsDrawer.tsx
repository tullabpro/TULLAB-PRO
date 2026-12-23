import { BellOff, CheckCheck, Lock, LogIn, UserPlus, X } from 'lucide-react';
import type { Language, NavTab, NotificationRecord } from '../types.ts';
import { t } from '../data/i18n.ts';

interface NotificationsDrawerProps {
  open: boolean;
  onClose: () => void;
  lang: Language;
  isAuthenticated: boolean;
  notifications: NotificationRecord[];
  onMarkAllRead: () => void;
  onNavigateTab: (tab: NavTab) => void;
  onOpenLogin: () => void;
  onOpenRegister: () => void;
}

export function NotificationsDrawer({
  open,
  onClose,
  lang,
  isAuthenticated,
  notifications,
  onMarkAllRead,
  onNavigateTab,
  onOpenLogin,
  onOpenRegister,
}: NotificationsDrawerProps) {
  if (!open) return null;
  const strings = t(lang);
  const hasUnread = isAuthenticated && notifications.some((n) => !n.is_read);

  return (
    <div className="no-print fixed inset-0 z-50 flex justify-end bg-[#17152B]/45 backdrop-blur-sm">
      <button type="button" aria-label="Close overlay" onClick={onClose} className="flex-1 cursor-default" />
      <aside className="relative flex h-full w-full max-w-md flex-col bg-white dark:bg-[#1A1730] shadow-2xl border-s border-[#ECE9F6] dark:border-[#2C2748]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#ECE9F6] dark:border-[#2C2748]">
          <h2 className="text-lg font-bold text-[#17152B] dark:text-white">{strings.notifications}</h2>
          <div className="flex items-center gap-2">
            {hasUnread && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="flex items-center gap-1 text-xs font-semibold text-[#7655D9] dark:text-[#BDA7FF] hover:underline whitespace-nowrap"
              >
                <CheckCheck className="h-4 w-4" />
                {strings.markAllRead}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-10 w-10 items-center justify-center rounded-full text-[#666478] hover:bg-[#F7F6FA] dark:hover:bg-[#272245]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {!isAuthenticated ? (
            <div className="flex flex-col items-center justify-center py-16 text-center px-5 space-y-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F3EFFC] dark:bg-[#272245] text-[#7655D9] dark:text-[#BDA7FF]">
                <Lock className="h-6 w-6" />
              </div>
              <h3 className="text-base font-extrabold text-[#17152B] dark:text-white">
                {strings.guest.gateTitle}
              </h3>
              <p className="text-xs sm:text-sm leading-relaxed text-[#626074] dark:text-[#B5B0CC]">
                {strings.guest.notificationsBody}
              </p>
              <div className="flex w-full flex-col sm:flex-row gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLogin();
                  }}
                  className="flex-1 h-11 rounded-xl bg-[#7655D9] px-4 text-xs font-bold text-white hover:bg-[#6342CA] flex items-center justify-center gap-1.5"
                >
                  <LogIn className="h-4 w-4" />
                  {strings.profile.login}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenRegister();
                  }}
                  className="flex-1 h-11 rounded-xl bg-[#F3EFFC] dark:bg-[#272245] px-4 text-xs font-bold text-[#7655D9] dark:text-[#BDA7FF] border border-[#DDD4F7] dark:border-[#3A325F] flex items-center justify-center gap-1.5"
                >
                  <UserPlus className="h-4 w-4" />
                  {strings.profile.register}
                </button>
              </div>
            </div>
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center px-6">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F7F6FA] dark:bg-[#272245] text-[#7655D9] dark:text-[#BDA7FF]">
                <BellOff className="h-7 w-7" />
              </div>
              <p className="text-sm font-medium text-[#666478] dark:text-[#A6A2BE]">
                {strings.noNotifications}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#ECE9F6] dark:divide-[#2C2748]">
              {notifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (
                      item.action_tab &&
                      ['offers', 'news', 'ai', 'profile', 'complaints'].includes(item.action_tab)
                    ) {
                      onNavigateTab(item.action_tab as NavTab);
                      onClose();
                    }
                  }}
                  className={`w-full text-start py-4 px-3 rounded-xl transition-colors hover:bg-[#F7F6FA] dark:hover:bg-[#241F3F] ${
                    item.is_read ? 'opacity-80' : 'bg-[#7655D9]/[0.04]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold text-[#17152B] dark:text-white">
                      {lang === 'ar' ? item.title_ar : item.title_en}
                    </p>
                    <span className="text-[11px] text-[#7B7890] dark:text-[#9D98B6] shrink-0 font-mono-num">
                      {new Date(item.created_at).toLocaleDateString(lang === 'ar' ? 'ar-SY' : 'en-US')}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#5D5B6E] dark:text-[#B9B4D0]">
                    {lang === 'ar' ? item.body_ar : item.body_en}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
