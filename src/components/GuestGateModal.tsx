import { Lock, LogIn, UserPlus, X } from 'lucide-react';
import type { Language } from '../types.ts';
import { t } from '../data/i18n.ts';

interface GuestGateModalProps {
  open: boolean;
  lang: Language;
  onClose: () => void;
  onLogin: () => void;
  onRegister: () => void;
}

export function GuestGateModal({
  open,
  lang,
  onClose,
  onLogin,
  onRegister,
}: GuestGateModalProps) {
  if (!open) return null;
  const strings = t(lang);

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#17152B]/65 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guest-gate-title"
    >
      <div className="relative w-full max-w-md rounded-3xl bg-white dark:bg-[#1A1730] p-6 sm:p-7 shadow-2xl border border-[#ECE9F6] dark:border-[#2C2748] text-center space-y-5">
        <button
          type="button"
          onClick={onClose}
          aria-label={strings.offers.close}
          className="absolute top-4 end-4 flex h-9 w-9 items-center justify-center rounded-full bg-[#F7F6FA] dark:bg-[#272245] text-[#4E4C60] dark:text-[#C5C0DC] hover:bg-[#ECE9F6] dark:hover:bg-[#312A56] transition-colors"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#7655D9] to-[#5E3FC2] text-white shadow-lg ring-4 ring-[#BDA7FF]/25">
          <Lock className="h-7 w-7" />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold text-[#7655D9] dark:text-[#BDA7FF]">
            {strings.brandName} · {strings.brandEn}
          </p>
          <h2
            id="guest-gate-title"
            className="text-lg sm:text-xl font-extrabold text-[#17152B] dark:text-white leading-snug"
          >
            {strings.guest.gateTitle}
          </h2>
          <p className="text-sm leading-relaxed text-[#5D5B6E] dark:text-[#C5C0DC]">
            {strings.guest.gateMessage}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch gap-2.5 pt-1">
          <button
            type="button"
            onClick={onLogin}
            className="flex-1 h-11 rounded-xl bg-[#7655D9] px-4 text-sm font-bold text-white shadow-sm hover:bg-[#6342CA] flex items-center justify-center gap-2 transition-colors"
          >
            <LogIn className="h-4 w-4" />
            {strings.profile.login}
          </button>
          <button
            type="button"
            onClick={onRegister}
            className="flex-1 h-11 rounded-xl bg-[#F3EFFC] dark:bg-[#272245] px-4 text-sm font-bold text-[#7655D9] dark:text-[#BDA7FF] border border-[#DDD4F7] dark:border-[#3A325F] hover:bg-[#EAE3FA] dark:hover:bg-[#312A56] flex items-center justify-center gap-2 transition-colors"
          >
            <UserPlus className="h-4 w-4" />
            {strings.profile.register}
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="text-xs font-semibold text-[#7B7890] dark:text-[#A6A2BE] hover:text-[#17152B] dark:hover:text-white transition-colors"
        >
          {strings.guest.continueBrowsing}
        </button>
      </div>
    </div>
  );
}
