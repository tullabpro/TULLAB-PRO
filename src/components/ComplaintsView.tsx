import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  MessageSquareWarning,
  Send,
  Loader2,
  Paperclip,
  LogIn,
  UserPlus,
  Lock,
  User,
  MapPin,
  Phone,
  CheckCircle2,
} from 'lucide-react';
import type { ComplaintRecord, Language } from '../types.ts';
import { isSupabaseConfigured, supabase } from '../lib/supabase.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { t } from '../data/i18n.ts';

interface ComplaintsViewProps {
  lang: Language;
  userId: string | null;
  complaints: ComplaintRecord[];
  onRefresh: () => void;
  onOpenLogin: () => void;
  onOpenRegister: () => void;
  onNotify: (msg: string) => void;
}

export function ComplaintsView({
  lang,
  userId,
  complaints,
  onRefresh,
  onOpenLogin,
  onOpenRegister,
  onNotify,
}: ComplaintsViewProps) {
  const strings = t(lang);
  const { studentInfo, profile, governorates, resolveGovernorateLabel } = useAuth();

  const [tab, setTab] = useState<'new' | 'history'>('new');
  const [category, setCategory] = useState<ComplaintRecord['category']>('offer');
  const [fullName, setFullName] = useState('');
  const [governorateId, setGovernorateId] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [details, setDetails] = useState('');
  const [attachmentName, setAttachmentName] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Track whether the user manually edited auto-filled fields so profile sync never clobbers typing
  const touchedRef = useRef<{ name: boolean; gov: boolean; phone: boolean }>({
    name: false,
    gov: false,
    phone: false,
  });
  const lastUserIdRef = useRef<string | null>(null);

  // Reset touched flags whenever active user changes
  useEffect(() => {
    if (lastUserIdRef.current !== userId) {
      lastUserIdRef.current = userId;
      touchedRef.current = { name: false, gov: false, phone: false };
      setErrorMsg(null);
      setSuccessMsg(null);
      if (!userId) {
        setFullName('');
        setGovernorateId('');
        setContactPhone('');
      }
    }
  }, [userId]);

  // Auto-fill from student profile & live governorates table (editable before submitting)
  useEffect(() => {
    if (!userId || !studentInfo) return;

    if (!touchedRef.current.name && !fullName && studentInfo.fullName) {
      setFullName(studentInfo.fullName);
    }

    if (!touchedRef.current.phone && !contactPhone && studentInfo.phone) {
      setContactPhone(studentInfo.phone);
    }

    if (!touchedRef.current.gov && !governorateId && governorates.length > 0) {
      if (profile?.governorate_id && governorates.some((g) => g.id === profile.governorate_id)) {
        setGovernorateId(profile.governorate_id);
      } else if (studentInfo.governorateCode) {
        const matched = governorates.find((g) => g.code === studentInfo.governorateCode);
        if (matched) {
          setGovernorateId(matched.id);
        }
      }
    }
  }, [userId, studentInfo, profile?.governorate_id, governorates, fullName, contactPhone, governorateId]);

  const validatePhone = (value: string): boolean => {
    const trimmed = value.trim();
    if (!/^[0-9+\-\s()]{6,25}$/.test(trimmed)) return false;
    const digits = trimmed.replace(/\D/g, '');
    return digits.length >= 6 && digits.length <= 15;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!isSupabaseConfigured || !supabase || !userId) {
      setErrorMsg(strings.guest.gateMessage);
      return;
    }

    const cleanName = fullName.trim().slice(0, 120);
    const cleanPhone = contactPhone.trim().slice(0, 30);
    const cleanSubject = subject.trim().slice(0, 160);
    const cleanDetails = details.trim().slice(0, 3000);

    if (cleanName.length < 2) {
      setErrorMsg(strings.complaints.validationName);
      return;
    }
    if (!governorateId || !governorates.some((g) => g.id === governorateId)) {
      setErrorMsg(strings.complaints.validationGovernorate);
      return;
    }
    if (!validatePhone(cleanPhone)) {
      setErrorMsg(strings.complaints.validationPhone);
      return;
    }
    if (cleanSubject.length < 2) {
      setErrorMsg(strings.complaints.validationSubject);
      return;
    }
    if (cleanDetails.length < 5) {
      setErrorMsg(strings.complaints.validationDetails);
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.from('complaints').insert({
        user_id: userId,
        full_name: cleanName,
        governorate_id: governorateId,
        contact_phone: cleanPhone,
        category,
        subject: cleanSubject,
        details: cleanDetails,
        status: 'submitted',
      });

      if (error) {
        if (import.meta.env.DEV) {
          console.warn('[TULLAB PRO Complaints] insert failed', {
            code: error.code,
            message: error.message,
          });
        }
        setErrorMsg(strings.complaints.submitError);
        return;
      }

      setSubject('');
      setDetails('');
      setAttachmentName(null);
      setSuccessMsg(strings.complaints.submittedNotice);
      onNotify(strings.complaints.submittedNotice);
      onRefresh();
      setTab('history');
    } catch (err) {
      if (import.meta.env.DEV) {
        console.error('[TULLAB PRO Complaints] unexpected error', {
          message: err instanceof Error ? err.message : String(err),
        });
      }
      setErrorMsg(strings.complaints.submitError);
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
          onClick={() => {
            setTab('new');
            setErrorMsg(null);
          }}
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
          onClick={() => {
            setTab('history');
            setErrorMsg(null);
          }}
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
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F3EFFC] dark:bg-[#272245] text-[#7655D9] dark:text-[#BDA7FF]">
            <Lock className="h-6 w-6" />
          </div>
          <h2 className="text-base font-extrabold text-[#17152B] dark:text-white">
            {strings.guest.gateTitle}
          </h2>
          <p className="mx-auto max-w-md text-sm leading-relaxed text-[#5D5B6E] dark:text-[#B9B4D0]">
            {strings.guest.gateMessage}
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onOpenLogin}
              className="w-full sm:w-auto inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#7655D9] px-5 text-xs font-bold text-white hover:bg-[#6342CA]"
            >
              <LogIn className="h-4 w-4" />
              {strings.profile.login}
            </button>
            <button
              type="button"
              onClick={onOpenRegister}
              className="w-full sm:w-auto inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#F3EFFC] dark:bg-[#272245] px-5 text-xs font-bold text-[#7655D9] dark:text-[#BDA7FF] border border-[#DDD4F7] dark:border-[#3A325F] hover:bg-[#EAE3FA] dark:hover:bg-[#312A56]"
            >
              <UserPlus className="h-4 w-4" />
              {strings.profile.register}
            </button>
          </div>
        </div>
      ) : tab === 'new' ? (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-3xl bg-white dark:bg-[#1A1730] border border-[#ECE9F6] dark:border-[#2C2748] p-6 space-y-4"
        >
          {errorMsg && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-200">
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Complainant Details (auto-filled from profile, editable) */}
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-[#4E4C60] dark:text-[#C5C0DC] mb-1.5">
              <User className="h-3.5 w-3.5 text-[#7655D9] dark:text-[#BDA7FF]" />
              {strings.complaints.fullName}
            </label>
            <input
              required
              maxLength={120}
              disabled={submitting}
              value={fullName}
              onChange={(e) => {
                touchedRef.current.name = true;
                setFullName(e.target.value);
              }}
              placeholder={strings.complaints.fullNamePlaceholder}
              className="w-full h-11 rounded-xl bg-[#F7F6FA] dark:bg-[#241F3F] px-3.5 text-sm border border-[#E6E2F2] dark:border-[#342E54] text-[#20202A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7655D9] disabled:opacity-60"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-[#4E4C60] dark:text-[#C5C0DC] mb-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#7655D9] dark:text-[#BDA7FF]" />
                {strings.complaints.governorate}
              </label>
              <select
                required
                disabled={submitting || governorates.length === 0}
                value={governorateId}
                onChange={(e) => {
                  touchedRef.current.gov = true;
                  setGovernorateId(e.target.value);
                }}
                className="w-full h-11 rounded-xl bg-[#F7F6FA] dark:bg-[#241F3F] px-3 text-sm border border-[#E6E2F2] dark:border-[#342E54] text-[#20202A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7655D9] disabled:opacity-60"
              >
                <option value="">{strings.complaints.selectGovernorate}</option>
                {governorates.map((g) => (
                  <option key={g.id} value={g.id}>
                    {lang === 'ar' ? g.name_ar : g.name_en}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-[#4E4C60] dark:text-[#C5C0DC] mb-1.5">
                <Phone className="h-3.5 w-3.5 text-[#7655D9] dark:text-[#BDA7FF]" />
                {strings.complaints.contactPhone}
              </label>
              <input
                required
                type="tel"
                dir="ltr"
                maxLength={30}
                disabled={submitting}
                value={contactPhone}
                onChange={(e) => {
                  touchedRef.current.phone = true;
                  setContactPhone(e.target.value);
                }}
                placeholder={strings.complaints.contactPhonePlaceholder}
                className="w-full h-11 rounded-xl bg-[#F7F6FA] dark:bg-[#241F3F] px-3.5 text-sm border border-[#E6E2F2] dark:border-[#342E54] text-[#20202A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7655D9] disabled:opacity-60"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4E4C60] dark:text-[#C5C0DC] mb-1.5">
              {strings.complaints.category}
            </label>
            <select
              disabled={submitting}
              value={category}
              onChange={(e) => setCategory(e.target.value as ComplaintRecord['category'])}
              className="w-full h-11 rounded-xl bg-[#F7F6FA] dark:bg-[#241F3F] px-3 text-sm border border-[#E6E2F2] dark:border-[#342E54] text-[#20202A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7655D9] disabled:opacity-60"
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
              maxLength={160}
              disabled={submitting}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full h-11 rounded-xl bg-[#F7F6FA] dark:bg-[#241F3F] px-3.5 text-sm border border-[#E6E2F2] dark:border-[#342E54] text-[#20202A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7655D9] disabled:opacity-60"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4E4C60] dark:text-[#C5C0DC] mb-1.5">
              {strings.complaints.details}
            </label>
            <textarea
              required
              rows={4}
              maxLength={3000}
              disabled={submitting}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              className="w-full rounded-2xl bg-[#F7F6FA] dark:bg-[#241F3F] p-3.5 text-sm border border-[#E6E2F2] dark:border-[#342E54] text-[#20202A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7655D9] disabled:opacity-60"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-[#7655D9] dark:text-[#BDA7FF] cursor-pointer w-fit">
            <Paperclip className="h-4 w-4" />
            <span>{attachmentName || strings.complaints.attachment}</span>
            <input
              type="file"
              accept="image/*"
              disabled={submitting}
              className="hidden"
              onChange={(e) => setAttachmentName(e.target.files?.[0]?.name || null)}
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-12 rounded-xl bg-[#7655D9] text-sm font-bold text-white hover:bg-[#6342CA] disabled:opacity-60 flex items-center justify-center gap-2 transition-colors"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            {submitting ? strings.complaints.submitting : strings.complaints.submit}
          </button>
        </form>
      ) : (
        <div className="space-y-3">
          {successMsg && (
            <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-4 py-3 text-xs font-semibold text-emerald-700 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {complaints.length === 0 ? (
            <div className="rounded-3xl bg-white dark:bg-[#1A1730] border border-[#ECE9F6] dark:border-[#2C2748] p-10 text-center">
              <p className="text-sm text-[#626074] dark:text-[#B5B0CC]">
                {strings.complaints.emptyHistory}
              </p>
            </div>
          ) : (
            complaints.map((c) => {
              const govName = c.governorate_id
                ? resolveGovernorateLabel(c.governorate_id, lang)
                : '';
              const hasContactMeta = Boolean(c.full_name || govName || c.contact_phone);

              return (
                <article
                  key={c.id}
                  className="rounded-2xl bg-white dark:bg-[#1A1730] border border-[#ECE9F6] dark:border-[#2C2748] p-5 space-y-2.5"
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

                  {hasContactMeta && (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium text-[#6B6880] dark:text-[#A6A2BE]">
                      {c.full_name && (
                        <span className="inline-flex items-center gap-1">
                          <User className="h-3.5 w-3.5 text-[#7655D9] dark:text-[#BDA7FF]" />
                          {c.full_name}
                        </span>
                      )}
                      {govName && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-[#7655D9] dark:text-[#BDA7FF]" />
                          {govName}
                        </span>
                      )}
                      {c.contact_phone && (
                        <span dir="ltr" className="inline-flex items-center gap-1">
                          <Phone className="h-3.5 w-3.5 text-[#7655D9] dark:text-[#BDA7FF]" />
                          {c.contact_phone}
                        </span>
                      )}
                    </div>
                  )}

                  <p className="text-xs leading-relaxed text-[#5D5B6E] dark:text-[#B9B4D0]">
                    {c.details}
                  </p>

                  {c.admin_response && (
                    <div className="mt-2 rounded-xl bg-[#F7F6FA] dark:bg-[#241F3F] p-3 text-xs text-[#20202A] dark:text-white">
                      {c.admin_response}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
