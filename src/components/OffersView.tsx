import { useMemo, useState } from 'react';
import {
  Search,
  MapPin,
  Heart,
  Navigation,
  Tag,
  Copy,
  Check,
  X,
  Store,
} from 'lucide-react';
import type { Language, OfferCategory, OfferRecord } from '../types.ts';
import { OFFER_CATEGORIES, SYRIAN_GOVERNORATES } from '../data/syria.ts';
import { t } from '../data/i18n.ts';

interface OffersViewProps {
  lang: Language;
  offers: OfferRecord[];
  loading: boolean;
  favoriteIds: string[];
  onToggleFavorite: (offerId: string) => void;
}

const OFFERS_BANNER = '/src/assets/images/offers_campus_banner_1797999106529.jpg';

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (v: number) => (v * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function OffersView({
  lang,
  offers,
  loading,
  favoriteIds,
  onToggleFavorite,
}: OffersViewProps) {
  const strings = t(lang);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<OfferCategory>('all');
  const [governorate, setGovernorate] = useState<string>('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [geoMessage, setGeoMessage] = useState<string | null>(null);
  const [selectedOffer, setSelectedOffer] = useState<OfferRecord | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const handleNearby = () => {
    if (!navigator.geolocation) {
      setGeoMessage(strings.offers.nearbyDenied);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        setGeoMessage(strings.offers.nearbyReady);
      },
      () => {
        setGeoMessage(strings.offers.nearbyDenied);
      },
      { timeout: 8000 }
    );
  };

  const filteredOffers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = offers.filter((o) => {
      if (category !== 'all' && o.category !== category) return false;
      if (governorate !== 'all' && o.governorate_id !== governorate) return false;
      if (favoritesOnly && !favoriteIds.includes(o.id)) return false;
      if (q) {
        const hay = [
          o.title_ar,
          o.title_en,
          o.description_ar,
          o.description_en,
          o.business?.name_ar,
          o.business?.name_en,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (coords) {
      return [...list].sort((a, b) => {
        const da =
          a.business?.latitude != null && a.business?.longitude != null
            ? haversineKm(coords.lat, coords.lon, a.business.latitude, a.business.longitude)
            : Number.MAX_SAFE_INTEGER;
        const db =
          b.business?.latitude != null && b.business?.longitude != null
            ? haversineKm(coords.lat, coords.lon, b.business.latitude, b.business.longitude)
            : Number.MAX_SAFE_INTEGER;
        return da - db;
      });
    }
    return list;
  }, [offers, category, governorate, favoritesOnly, favoriteIds, search, coords]);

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
    <div className="space-y-6">
      {/* Editorial Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-[#17152B] shadow-[0_12px_36px_rgba(23,21,43,0.14)]">
        <img
          src={OFFERS_BANNER}
          alt={strings.offers.title}
          referrerPolicy="no-referrer"
          className="h-44 sm:h-56 w-full object-cover opacity-75"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#17152B]/92 via-[#17152B]/55 to-transparent"
        />
        <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8">
          <p className="text-xs font-semibold text-[#BDA7FF] mb-1.5">
            {strings.slogan} · {strings.brandEn}
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight text-balance">
            {strings.offers.title}
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-white/85 leading-relaxed">
            {strings.offers.subtitle}
          </p>
        </div>
      </section>

      {/* Search & Controls */}
      <section className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="relative md:col-span-6">
            <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3.5 h-4 w-4 text-[#7B7890]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={strings.offers.searchPlaceholder}
              className="w-full h-11 rounded-xl bg-white dark:bg-[#1A1730] ps-10 pe-4 text-sm text-[#20202A] dark:text-white placeholder:text-[#8E8BA3] border border-[#E6E2F2] dark:border-[#2C2748] focus:outline-none focus:ring-2 focus:ring-[#7655D9]"
            />
          </div>

          <div className="relative md:col-span-3">
            <MapPin className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3.5 h-4 w-4 text-[#7655D9] dark:text-[#BDA7FF]" />
            <select
              value={governorate}
              onChange={(e) => setGovernorate(e.target.value)}
              aria-label={strings.offers.allGovernorates}
              className="w-full h-11 rounded-xl bg-white dark:bg-[#1A1730] ps-10 pe-3 text-sm text-[#20202A] dark:text-white border border-[#E6E2F2] dark:border-[#2C2748] focus:outline-none focus:ring-2 focus:ring-[#7655D9]"
            >
              <option value="all">{strings.offers.allGovernorates}</option>
              {SYRIAN_GOVERNORATES.map((g) => (
                <option key={g.code} value={g.id}>
                  {lang === 'ar' ? g.name_ar : g.name_en}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 md:col-span-3">
            <button
              type="button"
              onClick={() => setFavoritesOnly((prev) => !prev)}
              className={`flex-1 h-11 rounded-xl px-3 text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap ${
                favoritesOnly
                  ? 'bg-[#7655D9] text-white border-[#7655D9]'
                  : 'bg-white dark:bg-[#1A1730] text-[#20202A] dark:text-[#EAE7F5] border-[#E6E2F2] dark:border-[#2C2748] hover:border-[#BDA7FF]'
              }`}
            >
              <Heart className={`h-4 w-4 ${favoritesOnly ? 'fill-white' : ''}`} />
              {strings.offers.favoritesOnly}
            </button>
            <button
              type="button"
              onClick={handleNearby}
              className={`flex-1 h-11 rounded-xl px-3 text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap ${
                coords
                  ? 'bg-[#17152B] text-white border-[#17152B] dark:bg-[#BDA7FF] dark:text-[#17152B]'
                  : 'bg-white dark:bg-[#1A1730] text-[#20202A] dark:text-[#EAE7F5] border-[#E6E2F2] dark:border-[#2C2748] hover:border-[#BDA7FF]'
              }`}
            >
              <Navigation className="h-4 w-4" />
              {strings.offers.nearby}
            </button>
          </div>
        </div>

        {geoMessage && (
          <p className="text-xs font-medium text-[#7655D9] dark:text-[#BDA7FF]">{geoMessage}</p>
        )}

        {/* Interactive Category Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {OFFER_CATEGORIES.map((cat) => {
            const active = category === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setCategory(cat.key)}
                className={`h-10 px-4 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#7655D9] text-white shadow-sm'
                    : 'bg-white dark:bg-[#1A1730] text-[#4E4C60] dark:text-[#C5C0DC] border border-[#E6E2F2] dark:border-[#2C2748] hover:bg-[#EFEBF9] dark:hover:bg-[#241F3F]'
                }`}
              >
                {lang === 'ar' ? cat.label_ar : cat.label_en}
              </button>
            );
          })}
        </div>
      </section>

      {/* Offers Grid or Honest Empty State */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-64 rounded-2xl bg-white dark:bg-[#1A1730] animate-pulse border border-[#ECE9F6] dark:border-[#2C2748]"
            />
          ))}
        </div>
      ) : filteredOffers.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#1A1730] border border-[#ECE9F6] dark:border-[#2C2748] p-8 sm:p-12 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F3EFFC] dark:bg-[#272245] text-[#7655D9] dark:text-[#BDA7FF]">
            <Store className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-bold text-[#17152B] dark:text-white">
            {offers.length === 0 ? strings.offers.emptyTitle : strings.offers.noFilterMatches}
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[#626074] dark:text-[#B5B0CC]">
            {strings.offers.emptyBody}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredOffers.map((offer) => {
            const isFav = favoriteIds.includes(offer.id);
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
                className="group overflow-hidden rounded-2xl bg-white dark:bg-[#1A1730] border border-[#ECE9F6] dark:border-[#2C2748] transition-transform duration-200 hover:-translate-y-0.5 flex flex-col"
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
                    onClick={() => onToggleFavorite(offer.id)}
                    aria-label={isFav ? strings.offers.removeFavorite : strings.offers.saveFavorite}
                    className="absolute top-3 end-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 dark:bg-[#17152B]/85 text-[#7655D9] shadow-sm"
                  >
                    <Heart className={`h-4 w-4 ${isFav ? 'fill-[#7655D9]' : ''}`} />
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
                  <h3 className="mt-1.5 text-base font-bold text-[#17152B] dark:text-white line-clamp-1">
                    {title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#626074] dark:text-[#B5B0CC] line-clamp-2 flex-1">
                    {lang === 'ar' ? offer.description_ar : offer.description_en}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSelectedOffer(offer)}
                    className="mt-4 h-10 w-full rounded-xl bg-[#7655D9] text-xs font-semibold text-white hover:bg-[#6342CA] transition-colors"
                  >
                    {strings.offers.viewDetails}
                  </button>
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
