import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import type { Governorate, Language, StudentProfile } from '../types.ts';
import { isSupabaseConfigured, supabase } from '../lib/supabase.ts';
import { SYRIAN_GOVERNORATES } from '../data/syria.ts';

export type ProfileSyncStatus = 'idle' | 'synced' | 'missing_table' | 'error';

export interface ProfileUpdateInput {
  full_name: string;
  phone: string;
  governorate_code: string;
  university_custom: string;
  specialization: string;
}

export interface ProfileUpdateResult {
  ok: boolean;
  error?: string;
  missingTable?: boolean;
}

export interface DisplayStudentInfo {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  governorateCode: string;
  university: string;
  specialization: string;
  createdAt: string | null;
  pointsBalance: number | null;
  referralCode: string | null;
  isFromDatabase: boolean;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: StudentProfile | null;
  studentInfo: DisplayStudentInfo | null;
  governorates: Governorate[];
  isAuthenticated: boolean;
  authLoading: boolean;
  profileLoading: boolean;
  profileSyncStatus: ProfileSyncStatus;
  profileError: string | null;
  passwordRecoveryRequested: boolean;
  clearPasswordRecoveryRequest: () => void;
  refreshProfile: () => Promise<void>;
  updateProfile: (input: ProfileUpdateInput, lang: Language) => Promise<ProfileUpdateResult>;
  signOut: () => Promise<void>;
  resolveGovernorateLabel: (codeOrId: string | null | undefined, lang: Language) => string;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  if (error.code === 'PGRST205' || error.code === '42P01') return true;
  const msg = (error.message || '').toLowerCase();
  return msg.includes('could not find the table') || msg.includes('does not exist');
}

function readMetaString(user: User, key: string): string {
  const val = user.user_metadata?.[key];
  return typeof val === 'string' ? val.trim() : '';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [governorates, setGovernorates] = useState<Governorate[]>([]);
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured && Boolean(supabase));
  const [profileLoading, setProfileLoading] = useState<boolean>(false);
  const [profileSyncStatus, setProfileSyncStatus] = useState<ProfileSyncStatus>('idle');
  const [profileError, setProfileError] = useState<string | null>(null);
  const [passwordRecoveryRequested, setPasswordRecoveryRequested] = useState(false);

  const mountedRef = useRef(true);
  const requestSeqRef = useRef(0);
  const activeUserIdRef = useRef<string | null>(null);
  const governoratesRef = useRef<Governorate[]>([]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    activeUserIdRef.current = user?.id ?? null;
  }, [user?.id]);

  useEffect(() => {
    governoratesRef.current = governorates;
  }, [governorates]);

  const loadGovernorates = useCallback(async (): Promise<Governorate[]> => {
    if (!isSupabaseConfigured || !supabase) return [];
    if (governoratesRef.current.length > 0) return governoratesRef.current;
    const { data, error } = await supabase
      .from('governorates')
      .select('id, code, name_ar, name_en')
      .order('name_ar', { ascending: true });
    if (error || !data) return [];
    const list = data as Governorate[];
    if (mountedRef.current) {
      setGovernorates(list);
      governoratesRef.current = list;
    }
    return list;
  }, []);

  const fetchOrEnsureProfile = useCallback(
    async (targetUser: User) => {
      if (!isSupabaseConfigured || !supabase) return;
      const seq = ++requestSeqRef.current;
      const targetId = targetUser.id;

      if (mountedRef.current) {
        setProfileLoading(true);
        setProfileError(null);
      }

      try {
        // Preload governorates catalog silently if available (maps code <-> UUID)
        const govList = await loadGovernorates();

        const { data: existing, error: selectErr } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', targetId)
          .maybeSingle();

        if (!mountedRef.current || seq !== requestSeqRef.current || activeUserIdRef.current !== targetId) {
          return;
        }

        if (selectErr) {
          if (isMissingTableError(selectErr)) {
            setProfile(null);
            setProfileSyncStatus('missing_table');
            setProfileError(selectErr.message);
            return;
          }
          setProfile(null);
          setProfileSyncStatus('error');
          setProfileError(selectErr.message);
          return;
        }

        if (existing) {
          setProfile(existing as StudentProfile);
          setProfileSyncStatus('synced');
          setProfileError(null);
          return;
        }

        // Row does not exist yet: safely initialize it from auth user_metadata using exact auth.users.id
        const metaGovCode = readMetaString(targetUser, 'governorate_code');
        const matchedGov = govList.find((g) => g.code === metaGovCode);
        const fallbackName =
          readMetaString(targetUser, 'full_name') ||
          targetUser.email?.split('@')[0] ||
          'Student';

        const insertPayload = {
          id: targetId,
          full_name: fallbackName,
          email: targetUser.email || '',
          phone: readMetaString(targetUser, 'phone') || null,
          governorate_id: matchedGov?.id ?? null,
          university_custom: readMetaString(targetUser, 'university_name') || null,
          specialization: readMetaString(targetUser, 'specialization') || null,
          role: 'student',
          points_balance: 0,
        };

        const { data: inserted, error: insertErr } = await supabase
          .from('profiles')
          .upsert(insertPayload, { onConflict: 'id', ignoreDuplicates: true })
          .select('*')
          .maybeSingle();

        if (!mountedRef.current || seq !== requestSeqRef.current || activeUserIdRef.current !== targetId) {
          return;
        }

        if (inserted) {
          setProfile(inserted as StudentProfile);
          setProfileSyncStatus('synced');
          setProfileError(null);
          return;
        }

        // If ignoreDuplicates returned empty because the row was just created concurrently, re-select it once
        if (!insertErr) {
          const { data: reFetched } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', targetId)
            .maybeSingle();
          if (!mountedRef.current || seq !== requestSeqRef.current || activeUserIdRef.current !== targetId) {
            return;
          }
          if (reFetched) {
            setProfile(reFetched as StudentProfile);
            setProfileSyncStatus('synced');
            setProfileError(null);
            return;
          }
        }

        if (isMissingTableError(insertErr)) {
          setProfile(null);
          setProfileSyncStatus('missing_table');
          setProfileError(insertErr?.message || null);
          return;
        }

        setProfile(null);
        setProfileSyncStatus('error');
        setProfileError(insertErr?.message || 'Unable to sync profile.');
      } catch (err) {
        if (!mountedRef.current || seq !== requestSeqRef.current || activeUserIdRef.current !== targetId) {
          return;
        }
        setProfile(null);
        setProfileSyncStatus('error');
        setProfileError(err instanceof Error ? err.message : String(err));
      } finally {
        if (mountedRef.current && seq === requestSeqRef.current) {
          setProfileLoading(false);
        }
      }
    },
    [loadGovernorates]
  );

  // Restore persisted Supabase session & subscribe to auth state changes
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthLoading(false);
      return;
    }

    let cancelled = false;

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (cancelled || !mountedRef.current) return;
        if (error) {
          setSession(null);
          setUser(null);
          setProfile(null);
          setProfileSyncStatus('idle');
        } else {
          const nextSession = data.session ?? null;
          setSession(nextSession);
          setUser(nextSession?.user ?? null);
          activeUserIdRef.current = nextSession?.user?.id ?? null;
        }
      })
      .finally(() => {
        if (!cancelled && mountedRef.current) {
          setAuthLoading(false);
        }
      });

    // Keep callback strictly synchronous (avoid querying Supabase inside onAuthStateChange)
    const { data: subscription } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mountedRef.current) return;
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecoveryRequested(true);
      }

      const nextUser = nextSession?.user ?? null;
      setSession(nextSession ?? null);
      setUser(nextUser);
      activeUserIdRef.current = nextUser?.id ?? null;

      if (!nextUser) {
        requestSeqRef.current += 1;
        setProfile(null);
        setProfileLoading(false);
        setProfileSyncStatus('idle');
        setProfileError(null);
      }
      setAuthLoading(false);
    });

    return () => {
      cancelled = true;
      subscription.subscription.unsubscribe();
    };
  }, []);

  // Load/sync student's profile whenever authenticated user changes
  useEffect(() => {
    if (!user) return;
    void fetchOrEnsureProfile(user);
  }, [user?.id, fetchOrEnsureProfile]);

  const refreshProfile = useCallback(async () => {
    if (!user) return;
    await fetchOrEnsureProfile(user);
  }, [user, fetchOrEnsureProfile]);

  const resolveGovernorateLabel = useCallback(
    (codeOrId: string | null | undefined, lang: Language): string => {
      if (!codeOrId) return '';
      const fromDb = governorates.find((g) => g.id === codeOrId || g.code === codeOrId);
      if (fromDb) return lang === 'ar' ? fromDb.name_ar : fromDb.name_en;
      const fromCatalog = SYRIAN_GOVERNORATES.find(
        (g) => g.code === codeOrId || g.id === codeOrId
      );
      if (fromCatalog) return lang === 'ar' ? fromCatalog.name_ar : fromCatalog.name_en;
      return '';
    },
    [governorates]
  );

  const studentInfo = useMemo<DisplayStudentInfo | null>(() => {
    if (!user) return null;

    const dbGov = profile?.governorate_id
      ? governorates.find((g) => g.id === profile.governorate_id)?.code
      : undefined;
    const metaGov = readMetaString(user, 'governorate_code');
    const fallbackGovCode = dbGov || metaGov || SYRIAN_GOVERNORATES[0].code;

    const fullName =
      profile?.full_name?.trim() ||
      readMetaString(user, 'full_name') ||
      user.email?.split('@')[0] ||
      'Student';

    return {
      id: user.id,
      fullName,
      email: profile?.email || user.email || '',
      phone: profile?.phone ?? readMetaString(user, 'phone'),
      governorateCode: fallbackGovCode,
      university:
        profile?.university_custom ?? readMetaString(user, 'university_name'),
      specialization:
        profile?.specialization ?? readMetaString(user, 'specialization'),
      createdAt: profile?.created_at || user.created_at || null,
      pointsBalance: profile ? profile.points_balance : null,
      referralCode: profile?.referral_code || null,
      isFromDatabase: Boolean(profile),
    };
  }, [user, profile, governorates]);

  const updateProfile = useCallback(
    async (input: ProfileUpdateInput, lang: Language): Promise<ProfileUpdateResult> => {
      if (!isSupabaseConfigured || !supabase || !user) {
        return {
          ok: false,
          error:
            lang === 'ar'
              ? 'يرجى تسجيل الدخول أولاً لتحديث بياناتك.'
              : 'Please sign in first to update your details.',
        };
      }

      const cleanName = input.full_name.trim();
      const cleanPhone = input.phone.trim();
      const cleanGovCode = input.governorate_code.trim();
      const cleanUniversity = input.university_custom.trim();
      const cleanSpecialization = input.specialization.trim();

      if (!cleanName) {
        return {
          ok: false,
          error:
            lang === 'ar'
              ? 'الاسم الكامل مطلوب.'
              : 'Full name is required.',
        };
      }

      try {
        const govList = await loadGovernorates();
        const matchedGov = govList.find((g) => g.code === cleanGovCode);

        const updatePayload = {
          full_name: cleanName,
          phone: cleanPhone || null,
          governorate_id: matchedGov?.id ?? null,
          university_custom: cleanUniversity || null,
          specialization: cleanSpecialization || null,
        };

        let savedRow: StudentProfile | null = null;
        let dbError: { code?: string; message?: string } | null = null;

        if (profile) {
          const { data, error } = await supabase
            .from('profiles')
            .update(updatePayload)
            .eq('id', user.id)
            .select('*')
            .single();
          savedRow = (data as StudentProfile | null) ?? null;
          dbError = error;
        } else {
          const { data, error } = await supabase
            .from('profiles')
            .upsert(
              {
                id: user.id,
                email: user.email || '',
                role: 'student',
                points_balance: 0,
                ...updatePayload,
              },
              { onConflict: 'id' }
            )
            .select('*')
            .single();
          savedRow = (data as StudentProfile | null) ?? null;
          dbError = error;
        }

        if (dbError) {
          if (import.meta.env.DEV) {
            console.warn('[TULLAB PRO Profile] update failed', {
              code: dbError.code,
              message: dbError.message,
            });
          }
          if (isMissingTableError(dbError)) {
            if (mountedRef.current) {
              setProfileSyncStatus('missing_table');
              setProfileError(dbError.message || null);
            }
            return {
              ok: false,
              missingTable: true,
              error:
                lang === 'ar'
                  ? 'تعذر حفظ التعديلات حالياً. يرجى المحاولة لاحقاً.'
                  : 'Unable to save your changes right now. Please try again later.',
            };
          }
          return {
            ok: false,
            error:
              lang === 'ar'
                ? 'تعذر حفظ التعديلات حالياً. يرجى المحاولة مرة أخرى.'
                : 'Unable to save your changes right now. Please try again.',
          };
        }

        // Keep auth user_metadata aligned with updated profile fields
        const { data: updatedAuth } = await supabase.auth.updateUser({
          data: {
            full_name: cleanName,
            phone: cleanPhone,
            governorate_code: cleanGovCode,
            university_name: cleanUniversity,
            specialization: cleanSpecialization,
          },
        });

        if (mountedRef.current) {
          if (savedRow) setProfile(savedRow);
          if (updatedAuth?.user) setUser(updatedAuth.user);
          setProfileSyncStatus('synced');
          setProfileError(null);
        }

        return { ok: true };
      } catch (err) {
        if (import.meta.env.DEV) {
          console.error('[TULLAB PRO Profile] unexpected error', {
            message: err instanceof Error ? err.message : String(err),
          });
        }
        return {
          ok: false,
          error:
            lang === 'ar'
              ? 'حدث خطأ أثناء حفظ البيانات. يرجى المحاولة لاحقاً.'
              : 'An error occurred while saving your profile. Please try again later.',
        };
      }
    },
    [user, profile, loadGovernorates]
  );

  const signOut = useCallback(async () => {
    requestSeqRef.current += 1;
    activeUserIdRef.current = null;
    if (supabase) {
      await supabase.auth.signOut();
    }
    if (mountedRef.current) {
      setSession(null);
      setUser(null);
      setProfile(null);
      setProfileLoading(false);
      setProfileSyncStatus('idle');
      setProfileError(null);
    }
  }, []);

  const clearPasswordRecoveryRequest = useCallback(() => {
    setPasswordRecoveryRequested(false);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user,
      profile,
      studentInfo,
      governorates,
      isAuthenticated: Boolean(session?.user),
      authLoading,
      profileLoading,
      profileSyncStatus,
      profileError,
      passwordRecoveryRequested,
      clearPasswordRecoveryRequest,
      refreshProfile,
      updateProfile,
      signOut,
      resolveGovernorateLabel,
    }),
    [
      session,
      user,
      profile,
      studentInfo,
      governorates,
      authLoading,
      profileLoading,
      profileSyncStatus,
      profileError,
      passwordRecoveryRequested,
      clearPasswordRecoveryRequest,
      refreshProfile,
      updateProfile,
      signOut,
      resolveGovernorateLabel,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>.');
  }
  return ctx;
}
