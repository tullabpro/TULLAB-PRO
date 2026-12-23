import { useMemo, useState } from 'react';
import { Search, Newspaper, ExternalLink, X } from 'lucide-react';
import type { Language, NewsCategory, NewsRecord } from '../types.ts';
import { NEWS_CATEGORIES } from '../data/syria.ts';
import { t } from '../data/i18n.ts';

interface NewsViewProps {
  lang: Language;
  articles: NewsRecord[];
  loading: boolean;
}

const NEWS_BANNER = '/src/assets/images/news_university_banner_1797999106121.jpg';

export function NewsView({ lang, articles, loading }: NewsViewProps) {
  const strings = t(lang);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<NewsCategory>('all');
  const [activeArticle, setActiveArticle] = useState<NewsRecord | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return articles.filter((a) => {
      if (category !== 'all' && a.category !== category) return false;
      if (q) {
        const hay = `${a.title_ar} ${a.title_en} ${a.content_ar} ${a.content_en}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [articles, category, search]);

  const featured = filtered.find((a) => a.is_featured) ?? filtered[0] ?? null;
  const rest = featured ? filtered.filter((a) => a.id !== featured.id) : [];

  return (
    <div className="space-y-6">
      {/* Editorial Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-[#17152B] shadow-[0_12px_36px_rgba(23,21,43,0.14)]">
        <img
          src={NEWS_BANNER}
          alt={strings.news.title}
          referrerPolicy="no-referrer"
          className="h-44 sm:h-56 w-full object-cover opacity-80"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#17152B]/92 via-[#17152B]/45 to-transparent"
        />
        <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8">
          <p className="text-xs font-semibold text-[#BDA7FF] mb-1.5">{strings.brandEn}</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight text-balance">
            {strings.news.title}
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-white/85 leading-relaxed">
            {strings.news.subtitle}
          </p>
        </div>
      </section>

      {/* Search & Categories */}
      <section className="space-y-4">
        <div className="relative max-w-xl">
          <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3.5 h-4 w-4 text-[#7B7890]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={strings.news.searchPlaceholder}
            className="w-full h-11 rounded-xl bg-white dark:bg-[#1A1730] ps-10 pe-4 text-sm text-[#20202A] dark:text-white placeholder:text-[#8E8BA3] border border-[#E6E2F2] dark:border-[#2C2748] focus:outline-none focus:ring-2 focus:ring-[#7655D9]"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {NEWS_CATEGORIES.map((cat) => {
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

      {/* Content */}
      {loading ? (
        <div className="h-56 rounded-3xl bg-white dark:bg-[#1A1730] animate-pulse border border-[#ECE9F6] dark:border-[#2C2748]" />
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#1A1730] border border-[#ECE9F6] dark:border-[#2C2748] p-8 sm:p-12 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F3EFFC] dark:bg-[#272245] text-[#7655D9] dark:text-[#BDA7FF]">
            <Newspaper className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-bold text-[#17152B] dark:text-white">
            {articles.length === 0 ? strings.news.emptyTitle : strings.news.noMatches}
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[#626074] dark:text-[#B5B0CC]">
            {strings.news.emptyBody}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {featured && (
            <article className="overflow-hidden rounded-3xl bg-white dark:bg-[#1A1730] border border-[#ECE9F6] dark:border-[#2C2748] grid grid-cols-1 lg:grid-cols-12 items-stretch">
              {featured.image_url && (
                <div className="lg:col-span-5 bg-[#EFEBF9] dark:bg-[#241F3F]">
                  <img
                    src={featured.image_url}
                    alt={lang === 'ar' ? featured.title_ar : featured.title_en}
                    referrerPolicy="no-referrer"
                    className="h-56 lg:h-full w-full object-cover"
                  />
                </div>
              )}
              <div className={`p-6 sm:p-8 flex flex-col justify-center ${featured.image_url ? 'lg:col-span-7' : 'lg:col-span-12'}`}>
                <div className="flex items-center gap-2 text-xs text-[#6B6880] dark:text-[#A6A2BE]">
                  <span className="font-semibold text-[#7655D9] dark:text-[#BDA7FF]">
                    {strings.news.featured}
                  </span>
                  {featured.published_at && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">
                        {new Date(featured.published_at).toLocaleDateString(
                          lang === 'ar' ? 'ar-SY' : 'en-US'
                        )}
                      </span>
                    </>
                  )}
                </div>
                <h2 className="mt-2 text-xl sm:text-2xl font-extrabold text-[#17152B] dark:text-white leading-snug">
                  {lang === 'ar' ? featured.title_ar : featured.title_en}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#5D5B6E] dark:text-[#B9B4D0] line-clamp-3">
                  {lang === 'ar'
                    ? featured.excerpt_ar || featured.content_ar
                    : featured.excerpt_en || featured.content_en}
                </p>
                <div className="mt-5">
                  <button
                    type="button"
                    onClick={() => setActiveArticle(featured)}
                    className="h-10 px-5 rounded-xl bg-[#7655D9] text-xs font-semibold text-white hover:bg-[#6342CA] transition-colors"
                  >
                    {strings.news.readArticle}
                  </button>
                </div>
              </div>
            </article>
          )}

          {rest.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {rest.map((article) => (
                <article
                  key={article.id}
                  onClick={() => setActiveArticle(article)}
                  className="cursor-pointer overflow-hidden rounded-2xl bg-white dark:bg-[#1A1730] border border-[#ECE9F6] dark:border-[#2C2748] hover:border-[#BDA7FF] transition-colors flex flex-col"
                >
                  {article.image_url && (
                    <img
                      src={article.image_url}
                      alt={lang === 'ar' ? article.title_ar : article.title_en}
                      referrerPolicy="no-referrer"
                      className="h-40 w-full object-cover"
                    />
                  )}
                  <div className="p-4 flex flex-1 flex-col">
                    <p className="text-[11px] text-[#6B6880] dark:text-[#A6A2BE] font-mono-num">
                      {article.published_at
                        ? new Date(article.published_at).toLocaleDateString(
                            lang === 'ar' ? 'ar-SY' : 'en-US'
                          )
                        : '—'}
                    </p>
                    <h3 className="mt-1.5 text-base font-bold text-[#17152B] dark:text-white line-clamp-2">
                      {lang === 'ar' ? article.title_ar : article.title_en}
                    </h3>
                    <p className="mt-1.5 text-xs text-[#626074] dark:text-[#B5B0CC] line-clamp-2 flex-1">
                      {lang === 'ar'
                        ? article.excerpt_ar || article.content_ar
                        : article.excerpt_en || article.content_en}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Full Article Modal */}
      {activeArticle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#17152B]/60 backdrop-blur-sm p-4">
          <article className="relative w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#1A1730] p-6 sm:p-8 shadow-2xl border border-[#ECE9F6] dark:border-[#2C2748]">
            <button
              type="button"
              onClick={() => setActiveArticle(null)}
              aria-label="Close"
              className="absolute top-4 end-4 flex h-10 w-10 items-center justify-center rounded-full bg-[#F7F6FA] dark:bg-[#272245] text-[#20202A] dark:text-white"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2 text-xs text-[#6B6880] dark:text-[#A6A2BE] font-mono-num">
              {activeArticle.published_at &&
                new Date(activeArticle.published_at).toLocaleDateString(
                  lang === 'ar' ? 'ar-SY' : 'en-US'
                )}
              {activeArticle.source_name && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {strings.news.source}: {activeArticle.source_name}
                  </span>
                </>
              )}
            </div>

            <h2 className="mt-2 text-xl sm:text-2xl font-extrabold text-[#17152B] dark:text-white pe-10 leading-snug">
              {lang === 'ar' ? activeArticle.title_ar : activeArticle.title_en}
            </h2>

            {activeArticle.image_url && (
              <img
                src={activeArticle.image_url}
                alt={lang === 'ar' ? activeArticle.title_ar : activeArticle.title_en}
                referrerPolicy="no-referrer"
                className="mt-5 h-56 w-full rounded-2xl object-cover"
              />
            )}

            <div className="mt-5 whitespace-pre-line text-sm leading-7 text-[#2E2C3B] dark:text-[#DDD9EE]">
              {lang === 'ar' ? activeArticle.content_ar : activeArticle.content_en}
            </div>

            {activeArticle.source_url && /^https?:\/\//i.test(activeArticle.source_url) && (
              <a
                href={activeArticle.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-[#7655D9] dark:text-[#BDA7FF] hover:underline"
              >
                <ExternalLink className="h-4 w-4" />
                {activeArticle.source_name || strings.news.source}
              </a>
            )}
          </article>
        </div>
      )}
    </div>
  );
}
