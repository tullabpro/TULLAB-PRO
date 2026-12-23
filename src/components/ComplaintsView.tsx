import { useState, type FormEvent } from 'react';
import { MessageSquareWarning, Send, Loader2, Paperclip, LogIn } from 'lucide-react';
import type { ComplaintRecord, Language } from '../types.ts';
import { isSupabaseConfigured, supabase } from '../lib/supabase.ts';
import { t } from '../data/i18n.ts';

interface ComplaintsViewProps {
  lang: Language;
  userId: string | null;
  complaints: ComplaintRecord[];
  onRefresh: () => void;
  onOpenLogin: () => void;
  onNotify: (msg: string) => void;
}

export function ComplaintsView({
  lang,
  userId,
  complaints,
  onRefresh,
  onOpenLogin,
  onNotify,
}: ComplaintsViewProps) {
  const strings = t(lang);
  const [tab, setTab] = useState<'new' | 'history'>('new');
  const [category, setCategory] = useState<ComplaintRecord['category']>('offer');
  const [subject, setSubject] = useState('');
  const [details, setDetails] = useState('');
  const [attachmentName, setAttachmentName] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!isSupabaseConfigured || !supabase || !userId) {
      setErrorMsg(strings.complaints.loginRequired);
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.from('complaints').insert({
        user_id: userId,
        category,
        subject: subject.trim(),
        details: details.trim(),
        status: 'submitted',
      });
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      setSubject('');
      setDetails('');
      setAttachmentName(null);
      onNotify(strings.complaints.submittedNotice);
      onRefresh();
      setTab('history');
    } catch {
      setErrorMsg(
        lang === 'ar' ? 'تعذر إرسال الشكوى حالياً.' : 'Unable to submit complaint right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <section className="rounded-3xl bg-white dark:bg-[#1A1730] border border-[#ECE9F6] dark:border-[#2C2748] p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F3EFFC] dark:bg-[#272245] text-[#7655D9] dark:text-[#BDA7FF]">
            <MessageSquareWarning className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-[#17152B] dark:text-white">
              {strings.complaints.title}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#626074] dark:text-[#B5B0CC]">
              {strings.complaints.subtitle}
            </p>
          </div>
        </div>
      </section>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-white dark:bg-[#1A1730] border border-[#ECE9F6] dark:border-[#2C2748]">
        <button
          type="button"
          onClick={() => setTab('new')}
          className={`flex-1 h-10 rounded-xl text-xs font-semibold transition-colors ${
            tab === 'new'
              ? 'bg-[#7655D9] text-white'
              : 'text-[#5D5B6E] dark:text-[#B9B4D0] hover:bg-[#F7F6FA] dark:hover:bg-[#241F3F]'
          }`}
        >
          {strings.complaints.newTab}
        </button>
        <button
          type="button"
          onClick={() => setTab('history')}
          className={`flex-1 h-10 rounded-xl text-xs font-semibold transition-colors ${
            tab === 'history'
              ? 'bg-[#7655D9] text-white'
              : 'text-[#5D5B6E] dark:text-[#B9B4D0] hover:bg-[#F7F6FA] dark:hover:bg-[#241F3F]'
          }`}
        >
          {strings.complaints.historyTab} ({complaints.length})
        </button>
      </div>

      {!userId ? (
        <div className="rounded-3xl bg-white dark:bg-[#1A1730] border border-[#ECE9F6] dark:border-[#2C2748] p-8 text-center space-y-4">
          <p className="text-sm font-medium text-[#5D5B6E] dark:text-[#B9B4D0]">
            {strings.complaints.loginRequired}
          </p>
          <button
            type="button"
            onClick={onOpenLogin}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#7655D9] px-5 text-xs font-bold text-white hover:bg-[#6342CA]"
          >
            <LogIn className="h-4 w-4" />
            {strings.profile.login}
          </button>
        </div>
      ) : tab === 'new' ? (
        <form
          onSubmit={handleSubmit}
          className="rounded-3xl bg-white dark:bg-[#1A1730] border border-[#ECE9F6] dark:border-[#2C2748] p-6 space-y-4"
        >
          {errorMsg && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-200">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#4E4C60] dark:text-[#C5C0DC] mb-1.5">
              {strings.complaints.category}
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ComplaintRecord['category'])}
              className="w-full h-11 rounded-xl bg-[#F7F6FA] dark:bg-[#241F3F] px-3 text-sm border border-[#E6E2F2] dark:border-[#342E54] text-[#20202A] dark:text-white"
            >
              {(
                Object.keys(strings.complaints.categories) as Array<ComplaintRecord['category']>
              ).map((k) => (
                <option key={k} value={k}>
                  {strings.complaints.categories[k]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4E4C60] dark:text-[#C5C0DC] mb-1.5">
              {strings.complaints.subject}
            </label>
            <input
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full h-11 rounded-xl bg-[#F7F6FA] dark:bg-[#241F3F] px-3.5 text-sm border border-[#E6E2F2] dark:border-[#342E54] text-[#20202A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7655D9]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4E4C60] dark:text-[#C5C0DC] mb-1.5">
              {strings.complaints.details}
            </label>
            <textarea
              required
              rows={4}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              className="w-full rounded-2xl bg-[#F7F6FA] dark:bg-[#241F3F] p-3.5 text-sm border border-[#E6E2F2] dark:border-[#342E54] text-[#20202A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7655D9]"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-[#7655D9] dark:text-[#BDA7FF] cursor-pointer w-fit">
            <Paperclip className="h-4 w-4" />
            <span>{attachmentName || strings.complaints.attachment}</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => setAttachmentName(e.target.files?.[0]?.name || null)}
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-12 rounded-xl bg-[#7655D9] text-sm font-bold text-white hover:bg-[#6342CA] disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            {strings.complaints.submit}
          </button>
        </form>
      ) : complaints.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#1A1730] border border-[#ECE9F6] dark:border-[#2C2748] p-10 text-center">
          <p className="text-sm text-[#626074] dark:text-[#B5B0CC]">
            {strings.complaints.emptyHistory}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {complaints.map((c) => (
            <article
              key={c.id}
              className="rounded-2xl bg-white dark:bg-[#1A1730] border border-[#ECE9F6] dark:border-[#2C2748] p-5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#7655D9] dark:text-[#BDA7FF] font-mono-num">
                  {c.reference_number}
                </span>
                <span className="text-[#6B6880] dark:text-[#A6A2BE]">
                  {strings.complaints.statuses[c.status]}
                </span>
              </div>
              <h3 className="text-sm font-bold text-[#17152B] dark:text-white">{c.subject}</h3>
              <p className="text-xs leading-relaxed text-[#5D5B6E] dark:text-[#B9B4D0]">
                {c.details}
              </p>
              {c.admin_response && (
                <div className="mt-2 rounded-xl bg-[#F7F6FA] dark:bg-[#241F3F] p-3 text-xs text-[#20202A] dark:text-white">
                  {c.admin_response}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
