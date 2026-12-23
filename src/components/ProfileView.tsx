import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Bell,
  Globe,
  Sun,
  Moon,
  Award,
  Shield,
  FileText,
  Info,
  BookOpen,
  Share2,
  LogIn,
  UserPlus,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Download,
  Copy,
  Check,
  X,
  Database,
  Pencil,
  Mail,
  Phone,
  MapPin,
  GraduationCap,
  BookMarked,
  Calendar,
  User,
  Loader2,
  AlertCircle,
  Camera,
  Heart,
} from 'lucide-react';
import type { Language, PointsTransaction, ThemeMode } from '../types.ts';
import type { AuthMode } from './AuthModal.tsx';
import { isSupabaseConfigured } from '../lib/supabase.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { SYRIAN_GOVERNORATES, SYRIAN_UNIVERSITIES } from '../data/syria.ts';
import { usePWAInstall } from '../hooks/usePWA.ts';
import { t } from '../data/i18n.ts';

interface ProfileViewProps {
  lang: Language;
  theme: ThemeMode;
  notificationsEnabled: boolean;
  transactions: PointsTransaction[];
  favoriteCount: number;
  onOpenFavorites: () => void;
  onToggleLanguage: () => void;
  onToggleTheme: () => void;
  onToggleNotifications: () => void;
  onOpenAuth: (mode: AuthMode) => void;
  onRequireAuth: () => void;
  onLogout: () => Promise<void> | void;
  onNotify: (msg: string) => void;
}

type InfoSheetType = 'privacy' | 'terms' | 'about' | 'guide' | 'rewards' | 'ios' | null;

const ALLOWED_AVATAR_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

export function ProfileView({
  lang,
  theme,
  notificationsEnabled,
  transactions,
  favoriteCount,
  onOpenFavorites,
  onToggleLanguage,
  onToggleTheme,
  onToggleNotifications,
  onOpenAuth,
  onRequireAuth,
  onLogout,
  onNotify,
}: ProfileViewProps) {
  const strings = t(lang);
  const {
    profile,
    studentInfo,
    isAuthenticated,
    authLoading,
    profileLoading,
    profileSyncStatus,
    updateProfile,
    uploadAvatar,
    resolveGovernorateLabel,
  } = useAuth();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [infoSheet, setInfoSheet] = useState<InfoSheetType>(null);
  const [copiedRef, setCopiedRef] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [avatarImgFailed, setAvatarImgFailed] = useState(false);

  // Avatar preview & upload state
  const [selectedAvatarFile, setSelectedAvatarFile] = useState<File | null>(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  // Edit Personal Information modal state
  const [editOpen, setEditOpen] = useState(false);
  const [editFullName, setEditFullName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editGovCode, setEditGovCode] = useState(SYRIAN_GOVERNORATES[0].code);
  const [editUniversity, setEditUniversity] = useState('');
  const [editSpecialization, setEditSpecialization] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const Chevron = lang === 'ar' ? ChevronLeft : ChevronRight;

  useEffect(() => {
    setAvatarImgFailed(false);
  }, [studentInfo?.avatarUrl]);

  // Clean up object preview URLs to prevent memory leaks
  useEffect(() => {
    return () => {
      if (avatarPreviewUrl) {
        URL.revokeObjectURL(avatarPreviewUrl);
      }
    };
  }, [avatarPreviewUrl]);

  const clearAvatarSelection = () => {
    if (avatarPreviewUrl) {
      URL.revokeObjectURL(avatarPreviewUrl);
    }
    setAvatarPreviewUrl(null);
    setSelectedAvatarFile(null);
    setAvatarError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleTriggerAvatarPicker = () => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    if (avatarUploading) return;
    setAvatarError(null);
    fileInputRef.current?.click();
  };

  const handleAvatarFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_AVATAR_TYPES.has(file.type)) {
      setAvatarError(strings.profile.avatarInvalidType);
      onNotify(strings.profile.avatarInvalidType);
      e.target.value = '';
      return;
    }

    if (file.size <= 0 || file.size > MAX_AVATAR_BYTES) {
      setAvatarError(strings.profile.avatarTooLarge);
      onNotify(strings.profile.avatarTooLarge);
      e.target.value = '';
      return;
    }

    if (avatarPreviewUrl) {
      URL.revokeObjectURL(avatarPreviewUrl);
    }
    const nextPreview = URL.createObjectURL(file);
    setSelectedAvatarFile(file);
    setAvatarPreviewUrl(nextPreview);
    setAvatarError(null);
    if (!editOpen) {
      setAvatarModalOpen(true);
    }
  };

  const handleConfirmAvatarUpload = async () => {
    if (!selectedAvatarFile || avatarUploading) return;
    setAvatarUploading(true);
    setAvatarError(null);
    try {
      const result = await uploadAvatar(selectedAvatarFile, lang);
      if (!result.ok) {
        setAvatarError(
          result.error ||
            (lang === 'ar'
              ? 'تعذر رفع الصورة حالياً. يرجى المحاولة لاحقاً.'
              : 'Unable to upload the image right now. Please try again later.')
        );
        return;
      }
      setAvatarModalOpen(false);
      clearAvatarSelection();
      onNotify(strings.profile.avatarUpdated);
    } finally {
      setAvatarUploading(false);
    }
  };

  const openEditModal = () => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    if (!studentInfo) return;
    setEditFullName(studentInfo.fullName);
    setEditPhone(studentInfo.phone);
    setEditGovCode(studentInfo.governorateCode || SYRIAN_GOVERNORATES[0].code);
    setEditUniversity(studentInfo.university);
    setEditSpecialization(studentInfo.specialization);
    setEditError(null);
    setAvatarError(null);
    setEditOpen(true);
  };

  const closeEditModal = () => {
    if (editSaving || avatarUploading) return;
    setEditOpen(false);
    clearAvatarSelection();
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (editSaving || avatarUploading) return;
    setEditError(null);
    setAvatarError(null);
    setEditSaving(true);
    try {
      // Save text details first
      const result = await updateProfile(
        {
          full_name: editFullName,
          phone: editPhone,
          governorate_code: editGovCode,
          university_custom: editUniversity,
          specialization: editSpecialization,
        },
        lang
      );
      if (!result.ok) {
        setEditError(
          result.error ||
            (lang === 'ar' ? 'تعذر حفظ التعديلات.' : 'Could not save changes.')
        );
        return;
      }

      // If user also picked a new avatar inside the Edit modal, upload it now
      const hadSelectedAvatar = Boolean(selectedAvatarFile);
      if (selectedAvatarFile) {
        setAvatarUploading(true);
        const avatarRes = await uploadAvatar(selectedAvatarFile, lang);
        setAvatarUploading(false);
        if (!avatarRes.ok) {
          setAvatarError(
            avatarRes.error ||
              (lang === 'ar'
                ? 'تم حفظ البيانات الشخصية، لكن تعذر رفع الصورة حالياً.'
                : 'Profile details saved, but the photo could not be uploaded right now.')
          );
          onNotify(strings.profile.profileUpdated);
          return;
        }
        clearAvatarSelection();
      }

      setEditOpen(false);
      onNotify(
        hadSelectedAvatar ? strings.profile.avatarUpdated : strings.profile.profileUpdated
      );
    } finally {
      setEditSaving(false);
      setAvatarUploading(false);
    }
  };

  const handleLogoutClick = async () => {
    setLoggingOut(true);
    try {
      await onLogout();
    } finally {
      setLoggingOut(false);
    }
  };

  const handleShareApp = async () => {
    const shareData = {
      title: 'TULLAB PRO | طلاب برو',
      text: `${strings.brandName} — ${strings.slogan}`,
      url: window.location.origin,
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch {
        // Fallback to copy
      }
    }
    try {
      await navigator.clipboard.writeText(`${shareData.title}\n${shareData.text}\n${shareData.url}`);
      onNotify(lang === 'ar' ? 'تم نسخ رابط التطبيق للمشاركة.' : 'App link copied to clipboard.');
    } catch {
      onNotify(shareData.url);
    }
  };

  const handleCopyReferral = async () => {
    if (!profile?.referral_code) return;
    try {
      await navigator.clipboard.writeText(profile.referral_code);
      setCopiedRef(true);
      onNotify(lang === 'ar' ? 'تم نسخ رمز الدعوة.' : 'Referral code copied.');
      setTimeout(() => setCopiedRef(false), 1800);
    } catch {
      setCopiedRef(false);
    }
  };

  const formatCreatedAt = (iso: string | null): string => {
    if (!iso) return strings.profile.notProvided;
    try {
      const date = new Date(iso);
      if (Number.isNaN(date.getTime())) return strings.profile.notProvided;
      return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SY' : 'en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }).format(date);
    } catch {
      return strings.profile.notProvided;
    }
  };

  const renderAvatar = (url: string | null, fallbackName: string, sizeClass: string, failed: boolean, onFail?: () => void) => {
    if (url && !failed) {
      return (
        <img
          src={url}
          alt={fallbackName}
          referrerPolicy="no-referrer"
          onError={onFail}
          className={`${sizeClass} rounded-2xl object-cover ring-2 ring-[#BDA7FF]/50 shadow-sm`}
        />
      );
    }
    return (
      <div
        className={`${sizeClass} flex items-center justify-center rounded-2xl bg-gradient-to-br from-[#8C6CE8] to-[#5E3FC2] text-white font-extrabold ring-2 ring-[#BDA7FF]/40 shadow-sm`}
      >
        {fallbackName.trim() ? fallbackName.trim().charAt(0).toUpperCase() : <User className="h-6 w-6" />}
      </div>
    );
  };

  const rowClass =
    'w-full min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 text-start hover:bg-[#F7F6FA] dark:hover:bg-[#241F3F] transition-colors';

  const govLabel = studentInfo
    ? resolveGovernorateLabel(studentInfo.governorateCode, lang) || strings.profile.notProvided
    : '';

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      {/* Hidden shared file input for avatar selection */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleAvatarFileChange}
        className="hidden"
      />

      {/* Student Profile Header Summary */}
      <section className="rounded-3xl bg-[#17152B] text-white p-5 sm:p-6 shadow-[0_12px_36px_rgba(23,21,43,0.16)] space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="relative shrink-0">
              {authLoading ? (
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#7655D9] ring-2 ring-[#BDA7FF]/40">
                  <Loader2 className="h-5 w-5 animate-spin text-white" />
                </div>
              ) : studentInfo ? (
                <>
                  {renderAvatar(
                    studentInfo.avatarUrl,
                    studentInfo.fullName,
                    'h-16 w-16 text-xl',
                    avatarImgFailed,
                    () => setAvatarImgFailed(true)
                  )}
                  <button
                    type="button"
                    onClick={handleTriggerAvatarPicker}
                    aria-label={strings.profile.changeAvatar}
                    className="absolute -bottom-1.5 -end-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#7655D9] shadow-md ring-2 ring-[#17152B] hover:bg-[#F3EFFC] transition-colors"
                  >
                    <Camera className="h-3.5 w-3.5" />
                  </button>
                </>
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#8C6CE8] to-[#5E3FC2] text-white ring-2 ring-[#BDA7FF]/40">
                  <User className="h-7 w-7" />
                </div>
              )}
            </div>

            <div className="min-w-0">
              {!authLoading && !isAuthenticated && (
                <p className="text-[11px] font-bold text-[#BDA7FF] mb-0.5">
                  {strings.guest.modeBadge}
                </p>
              )}
              <h1 className="text-lg font-extrabold truncate">
                {authLoading
                  ? strings.profile.checkingSession
                  : studentInfo
                  ? studentInfo.fullName
                  : strings.brandName}
              </h1>
              <p className="text-xs text-[#BDA7FF] truncate">
                {authLoading
                  ? `${strings.brandName} · ${strings.brandEn}`
                  : studentInfo
                  ? studentInfo.email || studentInfo.university
                  : `${strings.slogan} · ${strings.brandEn}`}
              </p>
              {!authLoading && isAuthenticated && studentInfo && (
                <button
                  type="button"
                  onClick={handleTriggerAvatarPicker}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/20 px-2.5 py-1 text-[11px] font-semibold text-[#E8DFFF] transition-colors"
                >
                  <Camera className="h-3 w-3" />
                  {strings.profile.changeAvatar}
                </button>
              )}
            </div>
          </div>
          {!authLoading && isAuthenticated && studentInfo?.pointsBalance !== null && studentInfo && (
            <div className="text-end shrink-0">
              <p className="text-[11px] text-[#BDA7FF]">{strings.profile.pointsBalance}</p>
              <p className="text-xl font-extrabold font-mono-num">{studentInfo.pointsBalance}</p>
            </div>
          )}
        </div>

        {!authLoading && !isAuthenticated && (
          <div className="flex flex-col sm:flex-row items-stretch gap-2.5 pt-1 border-t border-white/10">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="flex-1 h-10 rounded-xl bg-[#7655D9] px-4 text-xs font-bold text-white hover:bg-[#8566E2] flex items-center justify-center gap-2 transition-colors"
            >
              <LogIn className="h-4 w-4" />
              {strings.profile.login}
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="flex-1 h-10 rounded-xl bg-white/10 px-4 text-xs font-bold text-white hover:bg-white/20 flex items-center justify-center gap-2 transition-colors"
            >
              <UserPlus className="h-4 w-4" />
              {strings.profile.register}
            </button>
          </div>
        )}
      </section>

      {/* Notice when user IS authenticated but profile row sync is unavailable */}
      {!authLoading && isAuthenticated && profileSyncStatus === 'missing_table' && (
        <section className="rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/70 p-4 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <div>
            <h3 className="text-xs font-bold text-amber-900 dark:text-amber-200">
              {strings.profile.profilesTablePendingTitle}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-amber-800 dark:text-amber-300/90">
              {strings.profile.profilesTablePendingBody}
            </p>
          </div>
        </section>
      )}

      {/* Authenticated Student Account Details Card */}
      {!authLoading && isAuthenticated && studentInfo && (
        <section className="overflow-hidden rounded-3xl bg-white dark:bg-[#1A1730] border border-[#ECE9F6] dark:border-[#2C2748]">
          <div className="px-5 pt-4 pb-3 flex items-center justify-between gap-3 border-b border-[#ECE9F6] dark:border-[#2C2748]">
            <h2 className="text-xs font-bold text-[#7655D9] dark:text-[#BDA7FF]">
              {strings.profile.studentDetailsCard}
            </h2>
            <button
              type="button"
              onClick={openEditModal}
              disabled={profileLoading}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#F3EFFC] dark:bg-[#272245] px-3 text-xs font-bold text-[#7655D9] dark:text-[#BDA7FF] hover:bg-[#EAE3FA] dark:hover:bg-[#312A56] disabled:opacity-60 transition-colors"
            >
              {profileLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Pencil className="h-3.5 w-3.5" />
              )}
              {strings.profile.editProfile}
            </button>
          </div>

          <dl className="divide-y divide-[#ECE9F6] dark:divide-[#2C2748]">
            <div className="px-5 py-3.5 flex items-center justify-between gap-3">
              <dt className="flex items-center gap-2.5 text-xs font-semibold text-[#6B6880] dark:text-[#A6A2BE] shrink-0">
                <User className="h-4 w-4 text-[#7655D9] dark:text-[#BDA7FF]" />
                {strings.auth.fullName}
              </dt>
              <dd className="text-xs sm:text-sm font-semibold text-[#20202A] dark:text-white text-end break-words min-w-0">
                {studentInfo.fullName}
              </dd>
            </div>

            <div className="px-5 py-3.5 flex items-center justify-between gap-3">
              <dt className="flex items-center gap-2.5 text-xs font-semibold text-[#6B6880] dark:text-[#A6A2BE] shrink-0">
                <Mail className="h-4 w-4 text-[#7655D9] dark:text-[#BDA7FF]" />
                {strings.auth.email}
              </dt>
              <dd dir="ltr" className="text-xs sm:text-sm font-semibold text-[#20202A] dark:text-white text-end truncate min-w-0">
                {studentInfo.email || strings.profile.notProvided}
              </dd>
            </div>

            <div className="px-5 py-3.5 flex items-center justify-between gap-3">
              <dt className="flex items-center gap-2.5 text-xs font-semibold text-[#6B6880] dark:text-[#A6A2BE] shrink-0">
                <Phone className="h-4 w-4 text-[#7655D9] dark:text-[#BDA7FF]" />
                {strings.auth.phone}
              </dt>
              <dd dir="ltr" className="text-xs sm:text-sm font-semibold text-[#20202A] dark:text-white text-end">
                {studentInfo.phone || strings.profile.notProvided}
              </dd>
            </div>

            <div className="px-5 py-3.5 flex items-center justify-between gap-3">
              <dt className="flex items-center gap-2.5 text-xs font-semibold text-[#6B6880] dark:text-[#A6A2BE] shrink-0">
                <MapPin className="h-4 w-4 text-[#7655D9] dark:text-[#BDA7FF]" />
                {strings.auth.governorate}
              </dt>
              <dd className="text-xs sm:text-sm font-semibold text-[#20202A] dark:text-white text-end">
                {govLabel}
              </dd>
            </div>

            <div className="px-5 py-3.5 flex items-center justify-between gap-3">
              <dt className="flex items-center gap-2.5 text-xs font-semibold text-[#6B6880] dark:text-[#A6A2BE] shrink-0">
                <GraduationCap className="h-4 w-4 text-[#7655D9] dark:text-[#BDA7FF]" />
                {strings.auth.university}
              </dt>
              <dd className="text-xs sm:text-sm font-semibold text-[#20202A] dark:text-white text-end break-words min-w-0">
                {studentInfo.university || strings.profile.notProvided}
              </dd>
            </div>

            <div className="px-5 py-3.5 flex items-center justify-between gap-3">
              <dt className="flex items-center gap-2.5 text-xs font-semibold text-[#6B6880] dark:text-[#A6A2BE] shrink-0">
                <BookMarked className="h-4 w-4 text-[#7655D9] dark:text-[#BDA7FF]" />
                {strings.auth.specialization}
              </dt>
              <dd className="text-xs sm:text-sm font-semibold text-[#20202A] dark:text-white text-end break-words min-w-0">
                {studentInfo.specialization || strings.profile.notProvided}
              </dd>
            </div>

            <div className="px-5 py-3.5 flex items-center justify-between gap-3">
              <dt className="flex items-center gap-2.5 text-xs font-semibold text-[#6B6880] dark:text-[#A6A2BE] shrink-0">
                <Calendar className="h-4 w-4 text-[#7655D9] dark:text-[#BDA7FF]" />
                {strings.profile.memberSince}
              </dt>
              <dd className="text-xs sm:text-sm font-semibold text-[#20202A] dark:text-white text-end">
                {formatCreatedAt(studentInfo.createdAt)}
              </dd>
            </div>
          </dl>
        </section>
      )}

      {/* CARD 1 — الإعدادات */}
      <section className="overflow-hidden rounded-3xl bg-white dark:bg-[#1A1730] border border-[#ECE9F6] dark:border-[#2C2748]">
        <h2 className="px-5 pt-4 pb-2 text-xs font-bold text-[#7655D9] dark:text-[#BDA7FF]">
          {strings.profile.settingsCard}
        </h2>
        <div className="divide-y divide-[#ECE9F6] dark:divide-[#2C2748]">
          <button type="button" onClick={onToggleNotifications} className={rowClass}>
            <span className="flex items-center gap-3 text-sm font-semibold text-[#20202A] dark:text-white">
              <Bell className="h-5 w-5 text-[#7655D9] dark:text-[#BDA7FF]" />
              {strings.profile.notificationsSetting}
            </span>
            <span className="text-xs font-semibold text-[#6B6880] dark:text-[#A6A2BE]">
              {notificationsEnabled
                ? strings.profile.notificationsOn
                : strings.profile.notificationsOff}
            </span>
          </button>

          <button type="button" onClick={onToggleLanguage} className={rowClass}>
            <span className="flex items-center gap-3 text-sm font-semibold text-[#20202A] dark:text-white">
              <Globe className="h-5 w-5 text-[#7655D9] dark:text-[#BDA7FF]" />
              {strings.profile.languageSetting}
            </span>
            <span className="text-xs font-bold text-[#7655D9] dark:text-[#BDA7FF]">
              {lang === 'ar' ? 'العربية / EN' : 'English / AR'}
            </span>
          </button>

          <button type="button" onClick={onToggleTheme} className={rowClass}>
            <span className="flex items-center gap-3 text-sm font-semibold text-[#20202A] dark:text-white">
              {theme === 'light' ? (
                <Sun className="h-5 w-5 text-[#7655D9]" />
              ) : (
                <Moon className="h-5 w-5 text-[#BDA7FF]" />
              )}
              {strings.profile.themeSetting}
            </span>
            <span className="text-xs font-semibold text-[#6B6880] dark:text-[#A6A2BE]">
              {theme === 'light' ? strings.profile.light : strings.profile.dark}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!isAuthenticated) {
                onRequireAuth();
                return;
              }
              setInfoSheet('rewards');
            }}
            className={rowClass}
          >
            <span className="flex items-center gap-3 text-sm font-semibold text-[#20202A] dark:text-white">
              <Award className="h-5 w-5 text-[#7655D9] dark:text-[#BDA7FF]" />
              {strings.profile.rewardsCenter}
            </span>
            <Chevron className="h-4 w-4 text-[#9A96AE]" />
          </button>

          {!isInstalled && (isInstallable || isIOS) && (
            <button
              type="button"
              onClick={() => {
                if (isInstallable) {
                  void install();
                } else {
                  setInfoSheet('ios');
                }
              }}
              className={rowClass}
            >
              <span className="flex items-center gap-3 text-sm font-semibold text-[#7655D9] dark:text-[#BDA7FF]">
                <Download className="h-5 w-5" />
                {strings.profile.installApp}
              </span>
              <Chevron className="h-4 w-4 text-[#7655D9] dark:text-[#BDA7FF]" />
            </button>
          )}
        </div>
      </section>

      {/* CARD 2 — المزيد */}
      <section className="overflow-hidden rounded-3xl bg-white dark:bg-[#1A1730] border border-[#ECE9F6] dark:border-[#2C2748]">
        <h2 className="px-5 pt-4 pb-2 text-xs font-bold text-[#7655D9] dark:text-[#BDA7FF]">
          {strings.profile.moreCard}
        </h2>
        <div className="divide-y divide-[#ECE9F6] dark:divide-[#2C2748]">
          <button type="button" onClick={() => setInfoSheet('privacy')} className={rowClass}>
            <span className="flex items-center gap-3 text-sm font-semibold text-[#20202A] dark:text-white">
              <Shield className="h-5 w-5 text-[#7655D9] dark:text-[#BDA7FF]" />
              {strings.profile.privacy}
            </span>
            <Chevron className="h-4 w-4 text-[#9A96AE]" />
          </button>

          <button type="button" onClick={() => setInfoSheet('terms')} className={rowClass}>
            <span className="flex items-center gap-3 text-sm font-semibold text-[#20202A] dark:text-white">
              <FileText className="h-5 w-5 text-[#7655D9] dark:text-[#BDA7FF]" />
              {strings.profile.terms}
            </span>
            <Chevron className="h-4 w-4 text-[#9A96AE]" />
          </button>

          <button type="button" onClick={() => setInfoSheet('about')} className={rowClass}>
            <span className="flex items-center gap-3 text-sm font-semibold text-[#20202A] dark:text-white">
              <Info className="h-5 w-5 text-[#7655D9] dark:text-[#BDA7FF]" />
              {strings.profile.about}
            </span>
            <Chevron className="h-4 w-4 text-[#9A96AE]" />
          </button>

          <button type="button" onClick={() => setInfoSheet('guide')} className={rowClass}>
            <span className="flex items-center gap-3 text-sm font-semibold text-[#20202A] dark:text-white">
              <BookOpen className="h-5 w-5 text-[#7655D9] dark:text-[#BDA7FF]" />
              {strings.profile.guide}
            </span>
            <Chevron className="h-4 w-4 text-[#9A96AE]" />
          </button>

          <button type="button" onClick={handleShareApp} className={rowClass}>
            <span className="flex items-center gap-3 text-sm font-semibold text-[#20202A] dark:text-white">
              <Share2 className="h-5 w-5 text-[#7655D9] dark:text-[#BDA7FF]" />
              {strings.profile.shareApp}
            </span>
            <Chevron className="h-4 w-4 text-[#9A96AE]" />
          </button>
        </div>
      </section>

      {/* CARD 3 — الحساب (includes Favorites moved from OffersView) */}
      <section className="overflow-hidden rounded-3xl bg-white dark:bg-[#1A1730] border border-[#ECE9F6] dark:border-[#2C2748]">
        <h2 className="px-5 pt-4 pb-2 text-xs font-bold text-[#7655D9] dark:text-[#BDA7FF]">
          {strings.profile.accountCard}
        </h2>
        <div className="divide-y divide-[#ECE9F6] dark:divide-[#2C2748]">
          <button
            type="button"
            onClick={() => {
              if (!isAuthenticated) {
                onRequireAuth();
                return;
              }
              onOpenFavorites();
            }}
            className={rowClass}
          >
            <span className="flex items-center gap-3 text-sm font-semibold text-[#20202A] dark:text-white">
              <Heart className="h-5 w-5 text-[#7655D9] dark:text-[#BDA7FF]" />
              {strings.profile.favoritesMenu}
            </span>
            <span className="flex items-center gap-2">
              {isAuthenticated && favoriteCount > 0 && (
                <span className="flex h-6 min-w-[24px] items-center justify-center rounded-lg bg-[#F3EFFC] dark:bg-[#272245] px-2 text-xs font-bold text-[#7655D9] dark:text-[#BDA7FF] font-mono-num">
                  {favoriteCount}
                </span>
              )}
              <Chevron className="h-4 w-4 text-[#9A96AE]" />
            </span>
          </button>

          {authLoading ? (
            <div className="min-h-[56px] px-4 py-3 flex items-center gap-3 text-xs font-semibold text-[#6B6880] dark:text-[#A6A2BE]">
              <Loader2 className="h-4 w-4 animate-spin text-[#7655D9] dark:text-[#BDA7FF]" />
              {strings.profile.checkingSession}
            </div>
          ) : !isAuthenticated ? (
            <>
              <button type="button" onClick={() => onOpenAuth('login')} className={rowClass}>
                <span className="flex items-center gap-3 text-sm font-semibold text-[#20202A] dark:text-white">
                  <LogIn className="h-5 w-5 text-[#7655D9] dark:text-[#BDA7FF]" />
                  {strings.profile.login}
                </span>
                <Chevron className="h-4 w-4 text-[#9A96AE]" />
              </button>
              <button type="button" onClick={() => onOpenAuth('register')} className={rowClass}>
                <span className="flex items-center gap-3 text-sm font-semibold text-[#7655D9] dark:text-[#BDA7FF]">
                  <UserPlus className="h-5 w-5" />
                  {strings.profile.register}
                </span>
                <Chevron className="h-4 w-4 text-[#7655D9] dark:text-[#BDA7FF]" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleLogoutClick}
              disabled={loggingOut}
              className={`${rowClass} disabled:opacity-60`}
            >
              <span className="flex items-center gap-3 text-sm font-semibold text-rose-600 dark:text-rose-400">
                {loggingOut ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <LogOut className="h-5 w-5" />
                )}
                {strings.profile.logout}
              </span>
            </button>
          )}
        </div>
      </section>

      {/* Account readiness notice when not configured */}
      {!isSupabaseConfigured && (
        <section className="rounded-2xl bg-[#EFEBF9] dark:bg-[#241F3F] border border-[#DDD4F7] dark:border-[#342E54] p-4 flex items-start gap-3">
          <Database className="h-5 w-5 shrink-0 mt-0.5 text-[#7655D9] dark:text-[#BDA7FF]" />
          <div>
            <h3 className="text-xs font-bold text-[#17152B] dark:text-white">
              {strings.profile.supabasePendingTitle}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#4E4C60] dark:text-[#C5C0DC]">
              {strings.profile.supabasePendingBody}
            </p>
          </div>
        </section>
      )}

      {/* Standalone Avatar Preview & Upload Modal */}
      {avatarModalOpen && avatarPreviewUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#17152B]/65 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-sm rounded-3xl bg-white dark:bg-[#1A1730] p-6 shadow-2xl border border-[#ECE9F6] dark:border-[#2C2748] text-center space-y-4">
            <button
              type="button"
              disabled={avatarUploading}
              onClick={() => {
                setAvatarModalOpen(false);
                clearAvatarSelection();
              }}
              aria-label={strings.profile.cancel}
              className="absolute top-4 end-4 flex h-9 w-9 items-center justify-center rounded-full bg-[#F7F6FA] dark:bg-[#272245] text-[#20202A] dark:text-white disabled:opacity-60"
            >
              <X className="h-4 w-4" />
            </button>

            <h2 className="text-base font-extrabold text-[#17152B] dark:text-white">
              {strings.profile.avatarPreviewTitle}
            </h2>

            <div className="mx-auto h-36 w-36 overflow-hidden rounded-3xl ring-4 ring-[#7655D9]/25 shadow-lg">
              <img
                src={avatarPreviewUrl}
                alt={strings.profile.avatarPreviewTitle}
                className="h-full w-full object-cover"
              />
            </div>

            <p className="text-xs text-[#6B6880] dark:text-[#A6A2BE] leading-relaxed">
              {strings.profile.avatarPreviewHint}
            </p>

            {avatarError && (
              <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-200">
                {avatarError}
              </div>
            )}

            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                disabled={avatarUploading}
                onClick={() => {
                  setAvatarModalOpen(false);
                  clearAvatarSelection();
                }}
                className="flex-1 h-11 rounded-xl bg-[#F7F6FA] dark:bg-[#241F3F] text-sm font-bold text-[#4E4C60] dark:text-[#C5C0DC] disabled:opacity-60"
              >
                {strings.profile.cancel}
              </button>
              <button
                type="button"
                disabled={avatarUploading}
                onClick={handleConfirmAvatarUpload}
                className="flex-1 h-11 rounded-xl bg-[#7655D9] text-sm font-bold text-white shadow-sm hover:bg-[#6342CA] disabled:opacity-60 inline-flex items-center justify-center gap-2"
              >
                {avatarUploading && <Loader2 className="h-4 w-4 animate-spin" />}
                {avatarUploading ? strings.profile.savingAvatar : strings.profile.saveAvatar}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Personal Information Modal */}
      {editOpen && studentInfo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#17152B]/65 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#1A1730] p-6 sm:p-7 shadow-2xl border border-[#ECE9F6] dark:border-[#2C2748]">
            <button
              type="button"
              disabled={editSaving || avatarUploading}
              onClick={closeEditModal}
              aria-label="Close"
              className="absolute top-4 end-4 flex h-10 w-10 items-center justify-center rounded-full bg-[#F7F6FA] dark:bg-[#272245] text-[#20202A] dark:text-white disabled:opacity-60"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="mb-5">
              <p className="text-xs font-semibold text-[#7655D9] dark:text-[#BDA7FF]">
                {strings.brandName} · {strings.brandEn}
              </p>
              <h2 className="mt-1 text-xl font-extrabold text-[#17152B] dark:text-white">
                {strings.profile.editProfileTitle}
              </h2>
            </div>

            {/* Avatar preview & picker inside Edit modal */}
            <div className="mb-5 flex items-center gap-4 rounded-2xl bg-[#F7F6FA] dark:bg-[#241F3F] p-3.5 border border-[#ECE9F6] dark:border-[#342E54]">
              {renderAvatar(
                avatarPreviewUrl || studentInfo.avatarUrl,
                editFullName || studentInfo.fullName,
                'h-16 w-16 text-lg shrink-0',
                !avatarPreviewUrl && avatarImgFailed,
                () => setAvatarImgFailed(true)
              )}
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-[11px] text-[#6B6880] dark:text-[#A6A2BE] leading-relaxed">
                  {strings.profile.avatarPreviewHint}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={editSaving || avatarUploading}
                    onClick={handleTriggerAvatarPicker}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#7655D9] px-3 text-[11px] font-bold text-white hover:bg-[#6342CA] disabled:opacity-60 transition-colors"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    {strings.profile.changeAvatar}
                  </button>
                  {avatarPreviewUrl && (
                    <button
                      type="button"
                      disabled={editSaving || avatarUploading}
                      onClick={clearAvatarSelection}
                      className="inline-flex h-8 items-center rounded-lg px-2.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      {strings.profile.cancel}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {editError && (
              <div className="mb-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-200">
                {editError}
              </div>
            )}

            {avatarError && (
              <div className="mb-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-3.5 py-2.5 text-xs font-medium text-amber-800 dark:text-amber-200">
                {avatarError}
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#4E4C60] dark:text-[#C5C0DC] mb-1">
                  {strings.auth.fullName}
                </label>
                <input
                  required
                  maxLength={120}
                  disabled={editSaving || avatarUploading}
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="w-full h-11 rounded-xl bg-[#F7F6FA] dark:bg-[#241F3F] px-3.5 text-sm border border-[#E6E2F2] dark:border-[#342E54] text-[#20202A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7655D9] disabled:opacity-60"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#4E4C60] dark:text-[#C5C0DC] mb-1">
                    {strings.auth.phone}
                  </label>
                  <input
                    type="tel"
                    maxLength={30}
                    disabled={editSaving || avatarUploading}
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    dir="ltr"
                    placeholder="+963..."
                    className="w-full h-11 rounded-xl bg-[#F7F6FA] dark:bg-[#241F3F] px-3.5 text-sm border border-[#E6E2F2] dark:border-[#342E54] text-[#20202A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7655D9] disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4E4C60] dark:text-[#C5C0DC] mb-1">
                    {strings.auth.governorate}
                  </label>
                  <select
                    disabled={editSaving || avatarUploading}
                    value={editGovCode}
                    onChange={(e) => setEditGovCode(e.target.value)}
                    className="w-full h-11 rounded-xl bg-[#F7F6FA] dark:bg-[#241F3F] px-3 text-sm border border-[#E6E2F2] dark:border-[#342E54] text-[#20202A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7655D9] disabled:opacity-60"
                  >
                    {SYRIAN_GOVERNORATES.map((g) => (
                      <option key={g.code} value={g.code}>
                        {lang === 'ar' ? g.name_ar : g.name_en}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4E4C60] dark:text-[#C5C0DC] mb-1">
                  {strings.auth.university}
                </label>
                <input
                  list="tullab-edit-universities"
                  maxLength={160}
                  disabled={editSaving || avatarUploading}
                  value={editUniversity}
                  onChange={(e) => setEditUniversity(e.target.value)}
                  className="w-full h-11 rounded-xl bg-[#F7F6FA] dark:bg-[#241F3F] px-3.5 text-sm border border-[#E6E2F2] dark:border-[#342E54] text-[#20202A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7655D9] disabled:opacity-60"
                />
                <datalist id="tullab-edit-universities">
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
                  maxLength={160}
                  disabled={editSaving || avatarUploading}
                  value={editSpecialization}
                  onChange={(e) => setEditSpecialization(e.target.value)}
                  className="w-full h-11 rounded-xl bg-[#F7F6FA] dark:bg-[#241F3F] px-3.5 text-sm border border-[#E6E2F2] dark:border-[#342E54] text-[#20202A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7655D9] disabled:opacity-60"
                />
              </div>

              <div className="pt-2 flex items-center gap-3">
                <button
                  type="button"
                  disabled={editSaving || avatarUploading}
                  onClick={closeEditModal}
                  className="flex-1 h-11 rounded-xl bg-[#F7F6FA] dark:bg-[#241F3F] text-sm font-bold text-[#4E4C60] dark:text-[#C5C0DC] hover:bg-[#ECE9F6] dark:hover:bg-[#312A56] disabled:opacity-60 transition-colors"
                >
                  {strings.profile.cancel}
                </button>
                <button
                  type="submit"
                  disabled={editSaving || avatarUploading}
                  className="flex-1 h-11 rounded-xl bg-[#7655D9] text-sm font-bold text-white shadow-sm hover:bg-[#6342CA] disabled:opacity-60 flex items-center justify-center gap-2 transition-colors"
                >
                  {(editSaving || avatarUploading) && <Loader2 className="h-4 w-4 animate-spin" />}
                  {avatarUploading
                    ? strings.profile.savingAvatar
                    : editSaving
                    ? strings.profile.savingChanges
                    : strings.profile.saveChanges}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Info & Rewards Modal Sheets */}
      {infoSheet && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#17152B]/60 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#1A1730] p-6 shadow-2xl border border-[#ECE9F6] dark:border-[#2C2748]">
            <button
              type="button"
              onClick={() => setInfoSheet(null)}
              aria-label="Close"
              className="absolute top-4 end-4 flex h-10 w-10 items-center justify-center rounded-full bg-[#F7F6FA] dark:bg-[#272245] text-[#20202A] dark:text-white"
            >
              <X className="h-5 w-5" />
            </button>

            {infoSheet === 'rewards' && (
              <div className="space-y-4">
                <h3 className="text-xl font-extrabold text-[#17152B] dark:text-white">
                  {strings.rewards.title}
                </h3>
                <div className="rounded-2xl bg-[#17152B] text-white p-5 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-[#BDA7FF]">{strings.rewards.balance}</p>
                    <p className="text-3xl font-extrabold font-mono-num">
                      {profile?.points_balance ?? 0}{' '}
                      <span className="text-sm font-medium">{strings.rewards.pointsUnit}</span>
                    </p>
                  </div>
                  <Award className="h-10 w-10 text-[#BDA7FF]" />
                </div>

                {profile?.referral_code && (
                  <div className="flex items-center justify-between rounded-2xl bg-[#F7F6FA] dark:bg-[#241F3F] p-4">
                    <div>
                      <p className="text-[11px] text-[#6B6880]">{strings.profile.referralCode}</p>
                      <p className="text-base font-bold font-mono-num text-[#17152B] dark:text-white">
                        {profile.referral_code}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyReferral}
                      className="h-9 px-3 rounded-lg bg-[#7655D9] text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      {copiedRef ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                      {strings.profile.copyReferral}
                    </button>
                  </div>
                )}

                <div>
                  <h4 className="text-sm font-bold text-[#17152B] dark:text-white mb-2">
                    {strings.rewards.howToEarn}
                  </h4>
                  <ul className="space-y-1.5 text-xs leading-relaxed text-[#4E4C60] dark:text-[#C5C0DC] list-disc list-inside">
                    <li>{strings.rewards.quizRule}</li>
                    <li>{strings.rewards.referralRule}</li>
                    <li>{strings.rewards.campaignRule}</li>
                  </ul>
                </div>

                <div>
                  <h4 className="text-sm font-bold text-[#17152B] dark:text-white mb-2">
                    {strings.rewards.history}
                  </h4>
                  {transactions.length === 0 ? (
                    <p className="text-xs text-[#6B6880] dark:text-[#A6A2BE]">
                      {strings.rewards.emptyHistory}
                    </p>
                  ) : (
                    <div className="divide-y divide-[#ECE9F6] dark:divide-[#2C2748]">
                      {transactions.map((tx) => (
                        <div key={tx.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                          <span className="text-[#20202A] dark:text-white">
                            {lang === 'ar' ? tx.description_ar : tx.description_en}
                          </span>
                          <span className="font-bold font-mono-num text-[#7655D9] dark:text-[#BDA7FF]">
                            {tx.points > 0 ? `+${tx.points}` : tx.points}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <p className="text-[11px] text-[#6B6880] dark:text-[#A6A2BE]">
                  {strings.rewards.redeemNote}
                </p>
              </div>
            )}

            {infoSheet === 'privacy' && (
              <div className="space-y-3 text-sm leading-relaxed text-[#3E3C50] dark:text-[#CFCBE3]">
                <h3 className="text-lg font-extrabold text-[#17152B] dark:text-white">
                  {strings.profile.privacy}
                </h3>
                <p>
                  {lang === 'ar'
                    ? 'تحترم منصة طلاب برو خصوصيتك بالكامل. يتم حفظ بيانات حسابك وشكاويك وملخصاتك الخاصة بشكل آمن ضمن قاعدة بيانات محمية بسياسات أمان الصفوف. لا يتم تخزين كلمات المرور محلياً أبداً.'
                    : 'TULLAB PRO respects your privacy. Account details, complaints, and private records are protected via row-level access controls. Passwords are never stored locally.'}
                </p>
              </div>
            )}

            {infoSheet === 'terms' && (
              <div className="space-y-3 text-sm leading-relaxed text-[#3E3C50] dark:text-[#CFCBE3]">
                <h3 className="text-lg font-extrabold text-[#17152B] dark:text-white">
                  {strings.profile.terms}
                </h3>
                <p>
                  {lang === 'ar'
                    ? 'تُستخدم منصة طلاب برو للاستفادة من العروض الموثّقة المعتمدة والمساعد الدراسي الذكي. يُمنع استخدام النظام لإرسال محتوى مخالف أو محاولة التلاعب بنظام النقاط والمكافآت.'
                    : 'TULLAB PRO provides verified student discounts and academic AI study tools. Misuse, fraudulent claims, or attempts to manipulate points transactions are prohibited.'}
                </p>
              </div>
            )}

            {infoSheet === 'about' && (
              <div className="space-y-3 text-sm leading-relaxed text-[#3E3C50] dark:text-[#CFCBE3]">
                <h3 className="text-lg font-extrabold text-[#17152B] dark:text-white">
                  {strings.brandName} | {strings.brandEn}
                </h3>
                <p className="font-semibold text-[#7655D9] dark:text-[#BDA7FF]">
                  {strings.slogan} · {strings.sloganEn}
                </p>
                <p>
                  {lang === 'ar'
                    ? 'تطبيق طلابي مستقل مبني من الصفر ليجمع خصومات الطلاب الموثّقة عبر 14 محافظة سورية، والأخبار الجامعية المعتمدة، ومساعداً دراسياً ذكياً يدعم العربية والإنجليزية.'
                    : 'A brand-new student platform built from scratch uniting verified offers across all 14 Syrian governorates, official university news, and a bilingual AI study assistant.'}
                </p>
              </div>
            )}

            {infoSheet === 'guide' && (
              <div className="space-y-3 text-sm leading-relaxed text-[#3E3C50] dark:text-[#CFCBE3]">
                <h3 className="text-lg font-extrabold text-[#17152B] dark:text-white">
                  {strings.profile.guide}
                </h3>
                <ul className="space-y-2 list-disc list-inside">
                  <li>
                    {lang === 'ar'
                      ? 'استخدم تبويب العروض للبحث والتصفية حسب الفئة والمحافظة والموقع القريب.'
                      : 'Use Offers to search and filter by category, governorate, and nearby location.'}
                  </li>
                  <li>
                    {lang === 'ar'
                      ? 'اضغط الزر البنفسجي في المنتصف لفتح المساعد الذكي ورفع ملفات PDF أو صور الملاحظات.'
                      : 'Tap the center purple robot button to upload PDFs or note photos to the AI Study Assistant.'}
                  </li>
                  <li>
                    {lang === 'ar'
                      ? 'احفظ ملخصاتك للوصول إليها بدون إنترنت أو اطبعها كملف PDF منظم.'
                      : 'Save summaries offline or print them cleanly as vector PDF documents.'}
                  </li>
                </ul>
              </div>
            )}

            {infoSheet === 'ios' && (
              <div className="space-y-3 text-sm leading-relaxed text-[#3E3C50] dark:text-[#CFCBE3]">
                <h3 className="text-lg font-extrabold text-[#17152B] dark:text-white">
                  {lang === 'ar' ? 'تثبيت على iPhone / iPad' : 'Install on iPhone / iPad'}
                </h3>
                <p>
                  {lang === 'ar'
                    ? '1. اضغط زر المشاركة في شريط Safari.\n2. اختر "إضافة إلى الشاشة الرئيسية".'
                    : '1. Tap the Share icon in Safari.\n2. Select "Add to Home Screen".'}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
