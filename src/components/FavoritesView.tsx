import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Heart,
  Tag,
  Trash2,
  X,
  Copy,
  Check,
  MapPin,
  LogIn,
} from 'lucide-react';
import type { Language, OfferRecord } from '../types.ts';
import { t } from '../data/i18n.ts';

interface FavoritesViewProps {
  lang: Language;
  isAuthenticated: boolean;
  loading: boolean;
  favoriteOffers: OfferRecord[];
  onBack: () => void;
  onBrowseOffers: () => void;
  onOpenLogin: () => void;
  onRemoveFavorite: (offerId: string) => void;
}

export function FavoritesView({
  lang,
  isAuthenticated,
  loading,
  favoriteOffers,
  onBack,
  onBrowseOffers,
  onOpenLogin,
  onRemoveFavorite,
}: FavoritesViewProps) {
  const strings = t(lang);
  const BackIcon = lang === 'ar' ? ArrowRight : ArrowLeft;
  const [selectedOffer, setSelectedOffer] = useState<OfferRecord | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const copyDiscountCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      setCopiedCode(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <section className="rounded-3xl bg-white dark:bg-[#1A1730] border border-[#ECE9F6] dark:border-[#2C2748] p-5 sm:p-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label={strings.offers.backToAccount}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F3EFFC] dark:bg-[#272245] text-[#7655D9] dark:text-[#BDA7FF] hover:bg-[#EAE3FA] dark:hover:bg-[#312A56] transition-colors"
          >
            <BackIcon className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-extrabold text-[#17152B] dark:text-white truncate">
              {strings.offers.favoritesPageTitle}
            </h1>
            <p className="text-xs text-[#626074] dark:text-[#B5B0CC] truncate">
              {strings.offers.favoritesPageSubtitle}
            </p>
          </div>
        </div>
        {isAuthenticated && (
          <span className="shrink-0 flex h-9 min-w-[36px] items-center justify-center rounded-xl bg-[#7655D9] px-3 text-xs font-bold text-white font-mono-num">
            {favoriteOffers.length}
          </span>
        )}
      </section>

      {!isAuthenticated ? (
        <div className="rounded-3xl bg-white dark:bg-[#1A1730] border border-[#ECE9F6] dark:border-[#2C2748] p-8 sm:p-12 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F3EFFC] dark:bg-[#272245] text-[#7655D9] dark:text-[#BDA7FF]">
            <Heart className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-bold text-[#17152B] dark:text-white">
            {strings.offers.favoritesLoginTitle}
          </h2>
          <p className="mx-auto max-w-md text-xs sm:text-sm text-[#626074] dark:text-[#B5B0CC]">
            {strings.offers.favoritesLoginBody}
          </p>
          <button
            type="button"
            onClick={onOpenLogin}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#7655D9] px-5 text-xs font-bold text-white hover:bg-[#6342CA] transition-colors"
          >
            <LogIn className="h-4 w-4" />
            {strings.profile.login}
          </button>
        </div>
      ) : loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-60 rounded-2xl bg-white dark:bg-[#1A1730] animate-pulse border border-[#ECE9F6] dark:border-[#2C2748]"
            />
          ))}
        </div>
      ) : favoriteOffers.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#1A1730] border border-[#ECE9F6] dark:border-[#2C2748] p-8 sm:p-12 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F3EFFC] dark:bg-[#272245] text-[#7655D9] dark:text-[#BDA7FF]">
            <Heart className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-bold text-[#17152B] dark:text-white">
            {strings.offers.favoritesEmptyTitle}
          </h2>
          <p className="mx-auto max-w-md text-xs sm:text-sm text-[#626074] dark:text-[#B5B0CC]">
            {strings.offers.favoritesEmptyBody}
          </p>
          <button
            type="button"
            onClick={onBrowseOffers}
            className="inline-flex h-11 items-center justify-center rounded-xl bg-[#7655D9] px-5 text-xs font-bold text-white hover:bg-[#6342CA] transition-colors"
          >
            {strings.offers.browseOffers}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {favoriteOffers.map((offer) => {
            const title = lang === 'ar' ? offer.title_ar : offer.title_en;
            const businessName =
              lang === 'ar' ? offer.business?.name_ar : offer.business?.name_en;
            const discountText =
              offer.discount_percentage != null
                ? `${Math.round(offer.discount_percentage)}%`
                : lang === 'ar'
                ? offer.discount_label_ar
                : offer.discount_label_en;

            return (
              <article
                key={offer.id}
                className="overflow-hidden rounded-2xl bg-white dark:bg-[#1A1730] border border-[#ECE9F6] dark:border-[#2C2748] flex flex-col"
              >
                <div className="relative h-40 w-full bg-[#EFEBF9] dark:bg-[#241F3F] overflow-hidden">
                  {offer.image_url ? (
                    <img
                      src={offer.image_url}
                      alt={title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[#7655D9]/50 dark:text-[#BDA7FF]/40">
                      <Tag className="h-10 w-10" />
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => onRemoveFavorite(offer.id)}
                    aria-label={strings.offers.removeFavorite}
                    className="absolute top-3 end-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 dark:bg-[#17152B]/85 text-rose-600 dark:text-rose-400 shadow-sm hover:bg-rose-50 dark:hover:bg-rose-950/60 transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#6B6880] dark:text-[#A6A2BE]">
                    <span className="truncate">{businessName || '—'}</span>
                    {discountText && (
                      <span className="font-bold text-[#7655D9] dark:text-[#BDA7FF] font-mono-num shrink-0">
                        -{discountText}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-1.5 text-base font-bold text-[#17152B] dark:text-white line-clamp-1">
                    {title}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#626074] dark:text-[#B5B0CC] line-clamp-2 flex-1">
                    {lang === 'ar' ? offer.description_ar : offer.description_en}
                  </p>
                  <div className="mt-4 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedOffer(offer)}
                      className="flex-1 h-10 rounded-xl bg-[#7655D9] text-xs font-semibold text-white hover:bg-[#6342CA] transition-colors"
                    >
                      {strings.offers.viewDetails}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveFavorite(offer.id)}
                      className="h-10 px-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-xs font-semibold text-rose-600 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors"
                    >
                      {strings.ai.delete}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Offer Details Modal */}
      {selectedOffer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#17152B]/60 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#1A1730] p-6 shadow-2xl border border-[#ECE9F6] dark:border-[#2C2748]">
            <button
              type="button"
              onClick={() => setSelectedOffer(null)}
              aria-label={strings.offers.close}
              className="absolute top-4 end-4 flex h-10 w-10 items-center justify-center rounded-full bg-[#F7F6FA] dark:bg-[#272245] text-[#20202A] dark:text-white"
            >
              <X className="h-5 w-5" />
            </button>

            <p className="text-xs font-semibold text-[#7655D9] dark:text-[#BDA7FF]">
              {lang === 'ar' ? selectedOffer.business?.name_ar : selectedOffer.business?.name_en}
            </p>
            <h2 className="mt-1 text-xl font-extrabold text-[#17152B] dark:text-white pe-10">
              {lang === 'ar' ? selectedOffer.title_ar : selectedOffer.title_en}
            </h2>

            {selectedOffer.discount_percentage != null && (
              <p className="mt-2 text-2xl font-extrabold text-[#7655D9] dark:text-[#BDA7FF] font-mono-num">
                {Math.round(selectedOffer.discount_percentage)}%
              </p>
            )}

            <p className="mt-3 text-sm leading-relaxed text-[#4F4D62] dark:text-[#C5C0DC]">
              {lang === 'ar' ? selectedOffer.description_ar : selectedOffer.description_en}
            </p>

            {(selectedOffer.business?.address_ar || selectedOffer.business?.address_en) && (
              <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#6B6880] dark:text-[#A6A2BE]">
                <MapPin className="h-4 w-4 text-[#7655D9] dark:text-[#BDA7FF] shrink-0" />
                {lang === 'ar'
                  ? selectedOffer.business.address_ar
                  : selectedOffer.business.address_en}
              </p>
            )}

            {(selectedOffer.redemption_instructions_ar ||
              selectedOffer.redemption_instructions_en) && (
              <div className="mt-5 rounded-2xl bg-[#F7F6FA] dark:bg-[#241F3F] p-4">
                <h3 className="text-xs font-bold text-[#17152B] dark:text-white">
                  {strings.offers.redemption}
                </h3>
                <p className="mt-1.5 text-sm text-[#4F4D62] dark:text-[#C5C0DC]">
                  {lang === 'ar'
                    ? selectedOffer.redemption_instructions_ar
                    : selectedOffer.redemption_instructions_en}
                </p>
              </div>
            )}

            {selectedOffer.discount_code && (
              <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-dashed border-[#BDA7FF] bg-[#7655D9]/[0.05] p-4">
                <div>
                  <p className="text-[11px] font-medium text-[#6B6880] dark:text-[#A6A2BE]">
                    {strings.offers.discountCode}
                  </p>
                  <p className="text-base font-bold text-[#17152B] dark:text-white font-mono-num">
                    {selectedOffer.discount_code}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => copyDiscountCode(selectedOffer.discount_code!)}
                  className="flex h-10 items-center gap-1.5 rounded-xl bg-[#7655D9] px-4 text-xs font-semibold text-white"
                >
                  {copiedCode ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copiedCode ? strings.offers.copied : strings.offers.copyCode}
                </button>
              </div>
            )}

            {selectedOffer.expires_at && (
              <p className="mt-4 text-xs text-[#6B6880] dark:text-[#A6A2BE] font-mono-num">
                {strings.offers.expires}:{' '}
                {new Date(selectedOffer.expires_at).toLocaleDateString(
                  lang === 'ar' ? 'ar-SY' : 'en-US'
                )}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
