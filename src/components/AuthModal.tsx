import { useEffect, useRef, useState, type FormEvent } from 'react';
import { X, Loader2, ShieldCheck, MailCheck, RefreshCw } from 'lucide-react';
import type { Language } from '../types.ts';
import { SYRIAN_GOVERNORATES, SYRIAN_UNIVERSITIES } from '../data/syria.ts';
import { isSupabaseConfigured, supabase, supabaseProjectOrigin } from '../lib/supabase.ts';
import { t } from '../data/i18n.ts';

export type AuthMode = 'login' | 'register' | 'forgot' | 'reset';

type CooldownBucket = 'signup' | 'resend' | 'forgot';

const COOLDOWN_KEYS: Record<CooldownBucket, string> = {
  signup: 'tullab_auth_cd_signup',
  resend: 'tullab_auth_cd_resend',
  forgot: 'tullab_auth_cd_forgot',
};

const SEND_COOLDOWN_SECONDS = 60;
const RATE_LIMIT_COOLDOWN_SECONDS = 120;

function readCooldownRemaining(bucket: CooldownBucket): number {
  try {
    const raw = sessionStorage.getItem(COOLDOWN_KEYS[bucket]);
    if (!raw) return 0;
    const expiresAt = Number(raw);
    if (!Number.isFinite(expiresAt)) return 0;
    const diff = Math.ceil((expiresAt - Date.now()) / 1000);
    return diff > 0 ? diff : 0;
  } catch {
    return 0;
  }
}

function writeCooldown(bucket: CooldownBucket, seconds: number): void {
  try {
    sessionStorage.setItem(COOLDOWN_KEYS[bucket], String(Date.now() + seconds * 1000));
  } catch {
    // ignore storage failures
  }
}

interface AuthModalProps {
  open: boolean;
  initialMode: AuthMode;
  lang: Language;
  onClose: () => void;
  onSuccessWelcome: (studentName?: string) => void;
}

export function AuthModal({
  open,
  initialMode,
  lang,
  onClose,
  onSuccessWelcome,
}: AuthModalProps) {
  const strings = t(lang);
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [showAccountExistsActions, setShowAccountExistsActions] = useState(false);
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null);

  const [cooldowns, setCooldowns] = useState<Record<CooldownBucket, number>>({
    signup: 0,
    resend: 0,
    forgot: 0,
  });

  // Synchronous request guard prevents rapid double-clicks within the same frame
  const inFlightRef = useRef(false);

  // Registration & Login fields (never stored in localStorage/sessionStorage)
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [governorateId, setGovernorateId] = useState(SYRIAN_GOVERNORATES[0].code);
  const [universityName, setUniversityName] = useState(SYRIAN_UNIVERSITIES[0].name_ar);
  const [specialization, setSpecialization] = useState('');

  const syncCooldownsFromStorage = () => {
    setCooldowns({
      signup: readCooldownRemaining('signup'),
      resend: readCooldownRemaining('resend'),
      forgot: readCooldownRemaining('forgot'),
    });
  };

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setErrorMsg(null);
      setInfoMsg(null);
      setShowAccountExistsActions(false);
      syncCooldownsFromStorage();
    }
  }, [open, initialMode]);

  useEffect(() => {
    if (!open) return;
    const hasActive = cooldowns.signup > 0 || cooldowns.resend > 0 || cooldowns.forgot > 0;
    if (!hasActive) return;
    const timer = window.setInterval(syncCooldownsFromStorage, 1000);
    return () => window.clearInterval(timer);
  }, [open, cooldowns.signup, cooldowns.resend, cooldowns.forgot]);

  if (!open) return null;

  const startCooldown = (bucket: CooldownBucket, seconds: number) => {
    writeCooldown(bucket, seconds);
    setCooldowns((prev) => ({ ...prev, [bucket]: seconds }));
  };

  const getRedirectUrl = (): string => new URL('/', window.location.origin).toString();

  const logAuthEvent = (
    level: 'warn' | 'error' | 'info',
    action: string,
    payload: Record<string, unknown>
  ) => {
    if (!import.meta.env.DEV) return;
    const logPayload = {
      origin: supabaseProjectOrigin,
      endpoint: `/auth/v1/${action}`,
      ...payload,
    };
    if (level === 'error') {
      console.error(`[TULLAB PRO Auth] ${action} failed`, logPayload);
    } else if (level === 'warn') {
      console.warn(`[TULLAB PRO Auth] ${action} rejected`, logPayload);
    } else {
      console.info(`[TULLAB PRO Auth] ${action}`, logPayload);
    }
  };

  const mapAuthErrorToUserMessage = (
    action: 'token' | 'signup' | 'recover' | 'user' | 'resend',
    error: { message: string; status?: number; code?: string; name?: string }
  ): string => {
    const lower = (error.message || '').toLowerCase();
    const isRateLimit =
      error.status === 429 ||
      error.code === 'over_email_send_rate_limit' ||
      error.code === 'over_request_rate_limit' ||
      lower.includes('rate limit') ||
      lower.includes('too many requests');

    const isInvalidCreds =
      error.code === 'invalid_credentials' || lower.includes('invalid login credentials');
    const isAlreadyExists =
      error.code === 'user_already_exists' ||
      error.code === 'email_exists' ||
      lower.includes('user already registered') ||
      lower.includes('already been registered');
    const isUnconfirmed =
      error.code === 'email_not_confirmed' || lower.includes('email not confirmed');
    const isWeakPassword =
      error.code === 'weak_password' || lower.includes('password should be at least');
    const isSamePassword =
      error.code === 'same_password' || lower.includes('different from the old password');
    const isInvalidEmail =
      error.code === 'email_address_invalid' ||
      error.code === 'validation_failed' ||
      lower.includes('invalid email');

    const isExpected =
      isRateLimit ||
      isInvalidCreds ||
      isAlreadyExists ||
      isUnconfirmed ||
      isWeakPassword ||
      isSamePassword ||
      isInvalidEmail;

    logAuthEvent(isExpected ? 'warn' : 'error', action, {
      status: error.status,
      code: error.code,
      name: error.name,
      message: error.message,
    });

    if (isRateLimit) {
      if (action === 'signup') startCooldown('signup', RATE_LIMIT_COOLDOWN_SECONDS);
      if (action === 'resend') startCooldown('resend', RATE_LIMIT_COOLDOWN_SECONDS);
      if (action === 'recover') startCooldown('forgot', RATE_LIMIT_COOLDOWN_SECONDS);

      if (action === 'recover') {
        return lang === 'ar'
          ? 'تعذر إرسال رابط استعادة كلمة المرور حاليًا. يرجى المحاولة لاحقًا.'
          : 'Unable to send the password reset email right now. Please try again later.';
      }
      return lang === 'ar'
        ? 'تعذر إرسال رسالة التفعيل حاليًا. يرجى المحاولة لاحقًا.'
        : 'Unable to send the activation email right now. Please try again later.';
    }

    if (isAlreadyExists) {
      setShowAccountExistsActions(true);
      return lang === 'ar'
        ? 'هذا البريد الإلكتروني مسجل لدينا بالفعل. يمكنك تسجيل الدخول مباشرة أو استعادة كلمة المرور.'
        : 'This email is already registered. You can sign in directly or reset your password.';
    }

    if (isInvalidCreds) {
      return lang === 'ar'
        ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة. يرجى التحقق والمحاولة مجدداً.'
        : 'The email or password is incorrect. Please check your details and try again.';
    }

    if (isUnconfirmed) {
      setPendingVerificationEmail(email.trim());
      return lang === 'ar'
        ? 'حسابك بانتظار التفعيل. يرجى تأكيد بريدك الإلكتروني عبر الرسالة المرسلة إليك قبل تسجيل الدخول.'
        : 'Your account is waiting for activation. Please confirm your email before signing in.';
    }

    if (isWeakPassword) {
      return strings.auth.passwordShort;
    }

    if (isSamePassword) {
      return lang === 'ar'
        ? 'يرجى اختيار كلمة مرور جديدة مختلفة عن كلمة المرور الحالية.'
        : 'Please choose a new password different from your current one.';
    }

    if (isInvalidEmail) {
      return lang === 'ar'
        ? 'يرجى إدخال عنوان بريد إلكتروني صحيح.'
        : 'Please enter a valid email address.';
    }

    if (lower.includes('network') || lower.includes('failed to fetch')) {
      return lang === 'ar'
        ? 'تعذر الاتصال حالياً. يرجى التحقق من اتصالك بالإنترنت والمحاولة مجدداً.'
        : 'Unable to connect right now. Please check your internet connection and try again.';
    }

    if (action === 'signup' || action === 'resend') {
      return lang === 'ar'
        ? 'تعذر إرسال رسالة التفعيل حاليًا. يرجى المحاولة لاحقًا.'
        : 'Unable to send the activation email right now. Please try again later.';
    }

    return lang === 'ar'
      ? 'تعذر إتمام الطلب حاليًا. يرجى المحاولة مرة أخرى بعد قليل.'
      : 'Unable to complete your request right now. Please try again shortly.';
  };

  const switchMode = (nextMode: AuthMode) => {
    if (loading || resending) return;
    setMode(nextMode);
    setErrorMsg(null);
    setInfoMsg(null);
    setShowAccountExistsActions(false);
    if (nextMode !== 'login' && nextMode !== 'register') {
      setPendingVerificationEmail(null);
    }
  };

  const handleResendVerification = async () => {
    const targetEmail = (pendingVerificationEmail || email).trim();
    if (!targetEmail || inFlightRef.current || resending || loading || cooldowns.resend > 0) {
      return;
    }
    if (!isSupabaseConfigured || !supabase) {
      setErrorMsg(strings.auth.notConfigured);
      return;
    }

    inFlightRef.current = true;
    setResending(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: targetEmail,
        options: {
          emailRedirectTo: getRedirectUrl(),
        },
      });
      if (error) {
        setErrorMsg(mapAuthErrorToUserMessage('resend', error));
        return;
      }
      startCooldown('resend', SEND_COOLDOWN_SECONDS);
      setInfoMsg(
        lang === 'ar'
          ? 'تمت إعادة إرسال رسالة التفعيل. يرجى التحقق من صندوق الوارد ومجلد الرسائل غير المرغوب فيها.'
          : 'Activation email sent again. Please check your inbox and spam folder.'
      );
    } catch (err) {
      logAuthEvent('error', 'resend', {
        message: err instanceof Error ? err.message : String(err),
      });
      setErrorMsg(
        lang === 'ar'
          ? 'تعذر إرسال رسالة التفعيل حاليًا. يرجى المحاولة لاحقًا.'
          : 'Unable to send the activation email right now. Please try again later.'
      );
    } finally {
      inFlightRef.current = false;
      setResending(false);
    }
  };

  const isBusy = loading || resending;
  const activeCooldown =
    mode === 'register'
      ? cooldowns.signup
      : mode === 'forgot'
      ? cooldowns.forgot
      : 0;
  const isSubmitDisabled = isBusy || activeCooldown > 0 || !isSupabaseConfigured;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (inFlightRef.current || isBusy || activeCooldown > 0) return;

    setErrorMsg(null);
    setInfoMsg(null);
    setShowAccountExistsActions(false);

    if (!isSupabaseConfigured || !supabase) {
      setErrorMsg(strings.auth.notConfigured);
      return;
    }

    const trimmedEmail = email.trim();

    if (mode !== 'reset' && (!trimmedEmail || !trimmedEmail.includes('@'))) {
      setErrorMsg(
        lang === 'ar'
          ? 'يرجى إدخال عنوان بريد إلكتروني صحيح.'
          : 'Please enter a valid email address.'
      );
      return;
    }

    inFlightRef.current = true;
    setLoading(true);
    try {
      if (mode === 'login') {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (error) {
          setErrorMsg(mapAuthErrorToUserMessage('token', error));
          return;
        }
        if (!data.session?.user) {
          setPendingVerificationEmail(trimmedEmail);
          setErrorMsg(
            lang === 'ar'
              ? 'يرجى تفعيل حسابك عبر رسالة التأكيد المرسلة إلى بريدك الإلكتروني أولاً.'
              : 'Please activate your account via the confirmation email first.'
          );
          return;
        }
        const name =
          (data.session.user.user_metadata?.full_name as string | undefined)?.trim() || undefined;
        setPassword('');
        setPendingVerificationEmail(null);
        onSuccessWelcome(name);
        onClose();
      } else if (mode === 'register') {
        if (!fullName.trim()) {
          setErrorMsg(lang === 'ar' ? 'يرجى إدخال الاسم الكامل.' : 'Please enter your full name.');
          return;
        }
        if (password.length < 8) {
          setErrorMsg(strings.auth.passwordShort);
          return;
        }
        if (password !== confirmPassword) {
          setErrorMsg(strings.auth.passwordMismatch);
          return;
        }

        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            emailRedirectTo: getRedirectUrl(),
            data: {
              full_name: fullName.trim(),
              phone: phone.trim(),
              governorate_code: governorateId,
              university_name: universityName.trim(),
              specialization: specialization.trim(),
            },
          },
        });
        if (error) {
          setErrorMsg(mapAuthErrorToUserMessage('signup', error));
          return;
        }

        // When email confirmations are enabled, an already-registered email returns identities: []
        const isExistingStealthAccount =
          Boolean(data.user) &&
          !data.session &&
          Array.isArray(data.user?.identities) &&
          data.user.identities.length === 0;

        if (isExistingStealthAccount) {
          logAuthEvent('warn', 'signup', {
            status: 200,
            code: 'user_already_exists_masked',
            message: 'Email already registered (masked by email confirmation setting).',
          });
          setPassword('');
          setConfirmPassword('');
          setShowAccountExistsActions(true);
          setErrorMsg(
            lang === 'ar'
              ? 'هذا البريد الإلكتروني مسجل لدينا بالفعل. يمكنك تسجيل الدخول مباشرة أو استعادة كلمة المرور.'
              : 'This email is already registered. You can sign in directly or reset your password.'
          );
          return;
        }

        logAuthEvent('info', 'signup', {
          userCreated: Boolean(data.user?.id),
          hasSession: Boolean(data.session),
          emailConfirmationSent: Boolean(data.user?.confirmation_sent_at),
        });

        setPassword('');
        setConfirmPassword('');

        if (data.session?.user) {
          setPendingVerificationEmail(null);
          onSuccessWelcome(fullName.trim());
          onClose();
        } else {
          setPendingVerificationEmail(trimmedEmail);
          startCooldown('signup', SEND_COOLDOWN_SECONDS);
          startCooldown('resend', SEND_COOLDOWN_SECONDS);
          setInfoMsg(strings.auth.verifyEmailNotice);
        }
      } else if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
          redirectTo: getRedirectUrl(),
        });
        if (error) {
          setErrorMsg(mapAuthErrorToUserMessage('recover', error));
          return;
        }
        startCooldown('forgot', SEND_COOLDOWN_SECONDS);
        setInfoMsg(strings.auth.resetSentNotice);
      } else if (mode === 'reset') {
        if (password.length < 8) {
          setErrorMsg(strings.auth.passwordShort);
          return;
        }
        if (password !== confirmPassword) {
          setErrorMsg(strings.auth.passwordMismatch);
          return;
        }
        const { error } = await supabase.auth.updateUser({ password });
        if (error) {
          setErrorMsg(mapAuthErrorToUserMessage('user', error));
          return;
        }
        setPassword('');
        setConfirmPassword('');
        setInfoMsg(strings.auth.resetDoneNotice);
      }
    } catch (err) {
      logAuthEvent('error', 'unexpected', {
        message: err instanceof Error ? err.message : String(err),
        stack: err instanceof Error ? err.stack : undefined,
      });
      setErrorMsg(
        lang === 'ar'
          ? 'حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى.'
          : 'An unexpected error occurred. Please try again.'
      );
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  };

  const title =
    mode === 'login'
      ? strings.auth.loginTitle
      : mode === 'register'
      ? strings.auth.registerTitle
      : mode === 'forgot'
      ? strings.auth.forgotTitle
      : strings.auth.resetTitle;

  const submitLabel = (() => {
    if (loading) {
      if (mode === 'login') return lang === 'ar' ? 'جاري تسجيل الدخول...' : 'Signing in...';
      if (mode === 'register') return lang === 'ar' ? 'جاري إنشاء الحساب...' : 'Creating account...';
      if (mode === 'forgot') return lang === 'ar' ? 'جاري إرسال الرابط...' : 'Sending link...';
      return lang === 'ar' ? 'جاري حفظ كلمة المرور...' : 'Updating password...';
    }
    if (activeCooldown > 0) {
      return lang === 'ar'
        ? `يرجى الانتظار ${activeCooldown} ثانية`
        : `Please wait ${activeCooldown}s`;
    }
    if (mode === 'login') return strings.auth.submitLogin;
    if (mode === 'register') return strings.auth.submitRegister;
    if (mode === 'forgot') return strings.auth.submitForgot;
    return strings.auth.submitReset;
  })();

  const inputClass =
    'w-full h-11 rounded-xl bg-[#F7F6FA] dark:bg-[#241F3F] px-3.5 text-sm border border-[#E6E2F2] dark:border-[#342E54] text-[#20202A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7655D9] disabled:opacity-60';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#17152B]/65 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#1A1730] p-6 sm:p-7 shadow-2xl border border-[#ECE9F6] dark:border-[#2C2748]">
        <button
          type="button"
          onClick={onClose}
          disabled={isBusy}
          aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
          className="absolute top-4 end-4 flex h-10 w-10 items-center justify-center rounded-full bg-[#F7F6FA] dark:bg-[#272245] text-[#20202A] dark:text-white disabled:opacity-60"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-5">
          <p className="text-xs font-semibold text-[#7655D9] dark:text-[#BDA7FF]">
            {strings.brandName} · {strings.brandEn}
          </p>
          <h2 className="mt-1 text-xl font-extrabold text-[#17152B] dark:text-white">
            {title}
          </h2>
        </div>

        {!isSupabaseConfigured && (
          <div className="mb-4 flex items-start gap-2.5 rounded-2xl bg-[#F3EFFC] dark:bg-[#272245] p-3.5 text-xs leading-relaxed text-[#4E3B91] dark:text-[#DCD2FF]">
            <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-[#7655D9] dark:text-[#BDA7FF]" />
            <span>{strings.auth.notConfigured}</span>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mb-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-200 leading-relaxed"
          >
            <p>{errorMsg}</p>
            {showAccountExistsActions && (
              <div className="mt-2.5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="h-8 rounded-lg bg-[#7655D9] px-3 text-[11px] font-bold text-white hover:bg-[#6342CA] transition-colors"
                >
                  {strings.profile.login}
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('forgot')}
                  className="h-8 rounded-lg bg-white dark:bg-[#272245] border border-[#DDD4F7] dark:border-[#3A325F] px-3 text-[11px] font-bold text-[#7655D9] dark:text-[#BDA7FF] hover:bg-[#F3EFFC] dark:hover:bg-[#312A56] transition-colors"
                >
                  {strings.auth.forgotTitle}
                </button>
              </div>
            )}
          </div>
        )}

        {infoMsg && (
          <div
            role="status"
            className="mb-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-200 leading-relaxed flex items-start gap-2"
          >
            <MailCheck className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-300" />
            <span>{infoMsg}</span>
          </div>
        )}

        {/* Resend verification email panel when confirmation is pending */}
        {pendingVerificationEmail && (mode === 'login' || mode === 'register') && (
          <div className="mb-4 rounded-2xl bg-[#F3EFFC] dark:bg-[#241F3F] border border-[#DDD4F7] dark:border-[#342E54] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <p className="text-[11px] font-medium text-[#4E3B91] dark:text-[#DCD2FF] leading-relaxed">
              {lang === 'ar'
                ? 'لم تصلك رسالة التفعيل؟ تحقق من مجلد الرسائل غير المرغوب فيها أو أعد الإرسال.'
                : "Didn't receive the activation email? Check your spam folder or resend it."}
            </p>
            <button
              type="button"
              onClick={handleResendVerification}
              disabled={isBusy || cooldowns.resend > 0 || !isSupabaseConfigured}
              className="shrink-0 h-9 px-3 rounded-xl bg-white dark:bg-[#1A1730] border border-[#DDD4F7] dark:border-[#3A325F] text-[11px] font-bold text-[#7655D9] dark:text-[#BDA7FF] hover:bg-[#EAE3FA] dark:hover:bg-[#312A56] disabled:opacity-60 inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              {resending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              {resending
                ? lang === 'ar'
                  ? 'جاري الإرسال...'
                  : 'Sending...'
                : cooldowns.resend > 0
                ? lang === 'ar'
                  ? `إعادة الإرسال (${cooldowns.resend}ث)`
                  : `Resend (${cooldowns.resend}s)`
                : lang === 'ar'
                ? 'إعادة إرسال رسالة التفعيل'
                : 'Resend activation email'}
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-[#4E4C60] dark:text-[#C5C0DC] mb-1">
                  {strings.auth.fullName}
                </label>
                <input
                  required
                  disabled={isBusy}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#4E4C60] dark:text-[#C5C0DC] mb-1">
                    {strings.auth.phone}
                  </label>
                  <input
                    type="tel"
                    required
                    disabled={isBusy}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    dir="ltr"
                    placeholder="+963..."
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4E4C60] dark:text-[#C5C0DC] mb-1">
                    {strings.auth.governorate}
                  </label>
                  <select
                    disabled={isBusy}
                    value={governorateId}
                    onChange={(e) => setGovernorateId(e.target.value)}
                    className={inputClass}
                  >
                    {SYRIAN_GOVERNORATES.map((g) => (
                      <option key={g.code} value={g.code}>
                        {lang === 'ar' ? g.name_ar : g.name_en}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#4E4C60] dark:text-[#C5C0DC] mb-1">
                    {strings.auth.university}
                  </label>
                  <input
                    required
                    disabled={isBusy}
                    list="tullab-universities"
                    value={universityName}
                    onChange={(e) => setUniversityName(e.target.value)}
                    className={inputClass}
                  />
                  <datalist id="tullab-universities">
                    {SYRIAN_UNIVERSITIES.map((u) => (
                      <option key={u.id} value={lang === 'ar' ? u.name_ar : u.name_en} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4E4C60] dark:text-[#C5C0DC] mb-1">
                    {strings.auth.specialization}
                  </label>
                  <input
                    required
                    disabled={isBusy}
                    value={specialization}
                    onChange={(e) => setSpecialization(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
            </>
          )}

          {mode !== 'reset' && (
            <div>
              <label className="block text-xs font-semibold text-[#4E4C60] dark:text-[#C5C0DC] mb-1">
                {strings.auth.email}
              </label>
              <input
                type="email"
                required
                disabled={isBusy}
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                className={inputClass}
              />
            </div>
          )}

          {mode !== 'forgot' && (
            <div>
              <label className="block text-xs font-semibold text-[#4E4C60] dark:text-[#C5C0DC] mb-1">
                {strings.auth.password}
              </label>
              <input
                type="password"
                required
                disabled={isBusy}
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                className={inputClass}
              />
            </div>
          )}

          {(mode === 'register' || mode === 'reset') && (
            <div>
              <label className="block text-xs font-semibold text-[#4E4C60] dark:text-[#C5C0DC] mb-1">
                {strings.auth.confirmPassword}
              </label>
              <input
                type="password"
                required
                disabled={isBusy}
                dir="ltr"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                className={inputClass}
              />
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitDisabled}
            className="w-full h-12 mt-2 rounded-xl bg-[#7655D9] text-sm font-bold text-white shadow-sm hover:bg-[#6342CA] disabled:opacity-60 flex items-center justify-center gap-2 transition-colors"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {submitLabel}
          </button>
        </form>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#7655D9] dark:text-[#BDA7FF]">
          {mode === 'login' && (
            <>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => switchMode('forgot')}
                className="hover:underline disabled:opacity-60"
              >
                {strings.profile.forgotPassword}
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => switchMode('register')}
                className="hover:underline disabled:opacity-60"
              >
                {strings.auth.needAccount}
              </button>
            </>
          )}
          {mode === 'register' && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => switchMode('login')}
              className="hover:underline disabled:opacity-60"
            >
              {strings.auth.haveAccount}
            </button>
          )}
          {(mode === 'forgot' || mode === 'reset') && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => switchMode('login')}
              className="hover:underline disabled:opacity-60"
            >
              {strings.auth.backToLogin}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
