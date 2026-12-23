import { useCallback, useEffect, useRef, useState } from 'react';
import { WifiOff } from 'lucide-react';
import type {
  ComplaintRecord,
  Language,
  NavTab,
  NewsRecord,
  NotificationRecord,
  OfferRecord,
  PointsTransaction,
  ThemeMode,
} from './types.ts';
import { isSupabaseConfigured, supabase } from './lib/supabase.ts';
import { useAuth } from './context/AuthContext.tsx';
import { t } from './data/i18n.ts';
import { useOnlineStatus } from './hooks/usePWA.ts';
import { SplashScreen } from './components/SplashScreen.tsx';
import { MainHeader } from './components/MainHeader.tsx';
import { BottomNav } from './components/BottomNav.tsx';
import { NotificationsDrawer } from './components/NotificationsDrawer.tsx';
import { OffersView } from './components/OffersView.tsx';
import { FavoritesView } from './components/FavoritesView.tsx';
import { NewsView } from './components/NewsView.tsx';
import { AIStudyView } from './components/AIStudyView.tsx';
import { ProfileView } from './components/ProfileView.tsx';
import { ComplaintsView } from './components/ComplaintsView.tsx';
import { AuthModal, type AuthMode } from './components/AuthModal.tsx';
import { GuestGateModal } from './components/GuestGateModal.tsx';
import { GeometricBackdrop } from './components/GeometricBackdrop.tsx';

export default function App() {
  const {
    session,
    user,
    studentInfo,
    isAuthenticated,
    authLoading,
    signOut,
    passwordRecoveryRequested,
    clearPasswordRecoveryRequest,
  } = useAuth();

  const [showSplash, setShowSplash] = useState(true);
  const [activeTab, setActiveTab] = useState<NavTab>('offers');
  const [profileSubView, setProfileSubView] = useState<'menu' | 'favorites'>('menu');
  const [lang, setLang] = useState<Language>(() => {
    try {
      return localStorage.getItem('tullab_lang') === 'en' ? 'en' : 'ar';
    } catch {
      return 'ar';
    }
  });
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return localStorage.getItem('tullab_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [authModal, setAuthModal] = useState<{ open: boolean; mode: AuthMode }>({
    open: false,
    mode: 'login',
  });
  const [guestGateOpen, setGuestGateOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Supabase live data states (honestly empty when unconfigured)
  const [loadingPublic, setLoadingPublic] = useState(false);
  const [loadingFavorites, setLoadingFavorites] = useState(false);
  const [offers, setOffers] = useState<OfferRecord[]>([]);
  const [news, setNews] = useState<NewsRecord[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [favoriteOffers, setFavoriteOffers] = useState<OfferRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [transactions, setTransactions] = useState<PointsTransaction[]>([]);

  const userDataSeqRef = useRef(0);
  const isOnline = useOnlineStatus();
  const strings = t(lang);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3400);
  }, []);

  // Sync RTL/LTR & Light/Dark mode on <html>
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    try {
      localStorage.setItem('tullab_lang', lang);
    } catch {
      // ignore
    }
  }, [lang]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('tullab_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    if (passwordRecoveryRequested) {
      setAuthModal({ open: true, mode: 'reset' });
      clearPasswordRecoveryRequest();
    }
  }, [passwordRecoveryRequested, clearPasswordRecoveryRequest]);

  const loadPublicData = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) return;
    setLoadingPublic(true);
    try {
      const [offersRes, newsRes] = await Promise.all([
        supabase
          .from('offers')
          .select(
            'id, business_id, governorate_id, category, title_ar, title_en, description_ar, description_en, discount_percentage, discount_label_ar, discount_label_en, redemption_instructions_ar, redemption_instructions_en, discount_code, image_url, expires_at, is_featured, business:businesses(name_ar, name_en, address_ar, address_en, logo_url, latitude, longitude)'
          )
          .eq('status', 'approved')
          .order('is_featured', { ascending: false })
          .order('created_at', { ascending: false }),
        supabase
          .from('news')
          .select(
            'id, category, title_ar, title_en, excerpt_ar, excerpt_en, content_ar, content_en, source_name, source_url, image_url, is_featured, published_at'
          )
          .eq('is_published', true)
          .order('is_featured', { ascending: false })
          .order('published_at', { ascending: false }),
      ]);

      if (offersRes.data) {
        setOffers(offersRes.data as unknown as OfferRecord[]);
      }
      if (newsRes.data) {
        setNews(newsRes.data as NewsRecord[]);
      }
    } finally {
      setLoadingPublic(false);
    }
  }, []);

  const loadUserData = useCallback(async (userId: string) => {
    if (!isSupabaseConfigured || !supabase) return;
    const seq = ++userDataSeqRef.current;
    setLoadingFavorites(true);
    try {
      const [favRes, notifRes, compRes, txRes] = await Promise.all([
        supabase
          .from('favorite_offers')
          .select(
            'offer_id, offer:offers(id, business_id, governorate_id, category, title_ar, title_en, description_ar, description_en, discount_percentage, discount_label_ar, discount_label_en, redemption_instructions_ar, redemption_instructions_en, discount_code, image_url, expires_at, is_featured, business:businesses(name_ar, name_en, address_ar, address_en, logo_url, latitude, longitude))'
          )
          .eq('user_id', userId)
          .order('created_at', { ascending: false }),
        supabase
          .from('notifications')
          .select('id, title_ar, title_en, body_ar, body_en, category, action_tab, is_read, created_at')
          .order('created_at', { ascending: false })
          .limit(40),
        supabase
          .from('complaints')
          .select(
            'id, reference_number, category, subject, details, full_name, governorate_id, contact_phone, status, admin_response, created_at'
          )
          .eq('user_id', userId)
          .order('created_at', { ascending: false }),
        supabase
          .from('points_transactions')
          .select('id, tx_type, points, description_ar, description_en, created_at')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(30),
      ]);

      let complaintRows: ComplaintRecord[] | null = compRes.data as ComplaintRecord[] | null;
      if (compRes.error && (compRes.error.code === '42703' || compRes.error.code === 'PGRST204')) {
        // Fallback so existing complaints stay visible before migration 0004 is applied
        const legacyCompRes = await supabase
          .from('complaints')
          .select('id, reference_number, category, subject, details, status, admin_response, created_at')
          .eq('user_id', userId)
          .order('created_at', { ascending: false });
        if (legacyCompRes.data) {
          complaintRows = legacyCompRes.data as ComplaintRecord[];
        }
      }

      if (seq !== userDataSeqRef.current) return;
      if (favRes.data) {
        const rows = favRes.data as unknown as Array<{
          offer_id: string;
          offer: OfferRecord | null;
        }>;
        setFavoriteIds(rows.map((r) => r.offer_id));
        setFavoriteOffers(rows.map((r) => r.offer).filter((o): o is OfferRecord => Boolean(o)));
      }
      if (notifRes.data) setNotifications(notifRes.data as NotificationRecord[]);
      if (complaintRows) setComplaints(complaintRows);
      if (txRes.data) setTransactions(txRes.data as PointsTransaction[]);
    } finally {
      if (seq === userDataSeqRef.current) {
        setLoadingFavorites(false);
      }
    }
  }, []);

  // Load public data once on startup
  useEffect(() => {
    void loadPublicData();
  }, [loadPublicData]);

  // Load or clear user-specific records whenever auth session user changes
  useEffect(() => {
    if (user?.id) {
      void loadUserData(user.id);
    } else {
      userDataSeqRef.current += 1;
      setFavoriteIds([]);
      setFavoriteOffers([]);
      setLoadingFavorites(false);
      setComplaints([]);
      setTransactions([]);
      setNotifications([]);
      setProfileSubView('menu');
    }
  }, [user?.id, loadUserData]);

  const handleRequireAuth = useCallback(() => {
    setGuestGateOpen(true);
  }, []);

  const handleToggleFavorite = async (offerId: string) => {
    if (!user || !supabase) {
      setGuestGateOpen(true);
      return;
    }
    const exists = favoriteIds.includes(offerId);
    const prevIds = favoriteIds;
    const prevFavOffers = favoriteOffers;

    if (exists) {
      setFavoriteIds((prev) => prev.filter((id) => id !== offerId));
      setFavoriteOffers((prev) => prev.filter((o) => o.id !== offerId));
      const { error } = await supabase
        .from('favorite_offers')
        .delete()
        .eq('user_id', user.id)
        .eq('offer_id', offerId);
      if (error) {
        setFavoriteIds(prevIds);
        setFavoriteOffers(prevFavOffers);
        showToast(strings.offers.favoriteError);
        return;
      }
      showToast(strings.offers.favoriteRemoved);
    } else {
      const matchedOffer = offers.find((o) => o.id === offerId);
      setFavoriteIds((prev) => [...prev, offerId]);
      if (matchedOffer) {
        setFavoriteOffers((prev) => [matchedOffer, ...prev.filter((o) => o.id !== offerId)]);
      }
      const { error } = await supabase
        .from('favorite_offers')
        .insert({ user_id: user.id, offer_id: offerId });
      if (error) {
        setFavoriteIds(prevIds);
        setFavoriteOffers(prevFavOffers);
        showToast(strings.offers.favoriteError);
        return;
      }
      showToast(strings.offers.favoriteAdded);
    }
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    if (user && supabase) {
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', user.id)
        .eq('is_read', false);
    }
  };

  const handleLogout = async () => {
    await signOut();
    userDataSeqRef.current += 1;
    setFavoriteIds([]);
    setFavoriteOffers([]);
    setComplaints([]);
    setTransactions([]);
    setNotifications([]);
    setProfileSubView('menu');
    showToast(lang === 'ar' ? 'تم تسجيل الخروج بنجاح.' : 'Signed out successfully.');
  };

  const handleChangeTab = (tab: NavTab) => {
    setActiveTab(tab);
    if (tab === 'profile') {
      setProfileSubView('menu');
    }
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="relative min-h-screen bg-[#F7F6FA] dark:bg-[#100E1F] text-[#20202A] dark:text-[#F3F2F8] transition-colors">
      <GeometricBackdrop variant="app" />

      {showSplash && (
        <SplashScreen lang={lang} onFinish={() => setShowSplash(false)} />
      )}

      <MainHeader
        lang={lang}
        unreadCount={unreadCount}
        isAuthenticated={isAuthenticated}
        authLoading={authLoading}
        studentName={studentInfo?.fullName ?? null}
        avatarUrl={studentInfo?.avatarUrl ?? null}
        onOpenNotifications={() => setNotificationsOpen(true)}
        onOpenProfile={() => {
          setActiveTab('profile');
          setProfileSubView('menu');
        }}
        onOpenLogin={() => setAuthModal({ open: true, mode: 'login' })}
        onGoHome={() => setActiveTab('offers')}
      />

      <main className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 pt-20 pb-28">
        {activeTab === 'offers' && (
          <OffersView
            lang={lang}
            offers={offers}
            loading={loadingPublic}
            favoriteIds={favoriteIds}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {activeTab === 'news' && (
          <NewsView lang={lang} articles={news} loading={loadingPublic} />
        )}

        {activeTab === 'ai' && (
          <AIStudyView
            lang={lang}
            isOnline={isOnline}
            isAuthenticated={isAuthenticated}
            userId={user?.id ?? null}
            accessToken={session?.access_token ?? null}
            onRequireAuth={handleRequireAuth}
            onOpenLogin={() => setAuthModal({ open: true, mode: 'login' })}
            onOpenRegister={() => setAuthModal({ open: true, mode: 'register' })}
            onNotify={showToast}
          />
        )}

        {activeTab === 'profile' && profileSubView === 'menu' && (
          <ProfileView
            lang={lang}
            theme={theme}
            notificationsEnabled={notificationsEnabled}
            transactions={transactions}
            favoriteCount={favoriteIds.length}
            onOpenFavorites={() => setProfileSubView('favorites')}
            onToggleLanguage={() => setLang((prev) => (prev === 'ar' ? 'en' : 'ar'))}
            onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
            onToggleNotifications={() => setNotificationsEnabled((prev) => !prev)}
            onOpenAuth={(mode) => setAuthModal({ open: true, mode })}
            onRequireAuth={handleRequireAuth}
            onLogout={handleLogout}
            onNotify={showToast}
          />
        )}

        {activeTab === 'profile' && profileSubView === 'favorites' && (
          <FavoritesView
            lang={lang}
            isAuthenticated={isAuthenticated}
            loading={loadingFavorites}
            favoriteOffers={favoriteOffers}
            onBack={() => setProfileSubView('menu')}
            onBrowseOffers={() => setActiveTab('offers')}
            onOpenLogin={() => setAuthModal({ open: true, mode: 'login' })}
            onRemoveFavorite={handleToggleFavorite}
          />
        )}

        {activeTab === 'complaints' && (
          <ComplaintsView
            lang={lang}
            userId={user?.id ?? null}
            complaints={complaints}
            onRefresh={() => {
              if (user?.id) void loadUserData(user.id);
            }}
            onOpenLogin={() => setAuthModal({ open: true, mode: 'login' })}
            onOpenRegister={() => setAuthModal({ open: true, mode: 'register' })}
            onNotify={showToast}
          />
        )}
      </main>

      <BottomNav activeTab={activeTab} onChangeTab={handleChangeTab} lang={lang} />

      <NotificationsDrawer
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        lang={lang}
        isAuthenticated={isAuthenticated}
        notifications={notifications}
        onMarkAllRead={handleMarkAllRead}
        onNavigateTab={setActiveTab}
        onOpenLogin={() => setAuthModal({ open: true, mode: 'login' })}
        onOpenRegister={() => setAuthModal({ open: true, mode: 'register' })}
      />

      <GuestGateModal
        open={guestGateOpen}
        lang={lang}
        onClose={() => setGuestGateOpen(false)}
        onLogin={() => {
          setGuestGateOpen(false);
          setAuthModal({ open: true, mode: 'login' });
        }}
        onRegister={() => {
          setGuestGateOpen(false);
          setAuthModal({ open: true, mode: 'register' });
        }}
      />

      <AuthModal
        open={authModal.open}
        initialMode={authModal.mode}
        lang={lang}
        onClose={() => setAuthModal((prev) => ({ ...prev, open: false }))}
        onSuccessWelcome={(name) => {
          showToast(
            name
              ? `${strings.welcomeAfterLogin} ${name}`
              : strings.welcomeAfterLogin
          );
        }}
      />

      {/* Offline banner */}
      {!isOnline && (
        <div className="no-print fixed bottom-24 start-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg">
          <WifiOff className="h-4 w-4" />
          <span>{strings.offline}</span>
        </div>
      )}

      {/* Non-blocking toast feedback */}
      {toast && (
        <div
          role="status"
          className="no-print fixed top-16 inset-x-4 z-50 mx-auto max-w-md rounded-2xl bg-[#17152B] text-white px-4 py-3 text-center text-sm font-semibold shadow-xl ring-1 ring-[#BDA7FF]/30"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
