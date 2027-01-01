import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { AppRoute, BusinessProfile, UserSession } from './types';
import { getAuthHeaders, getSupabaseClient } from './lib/supabase';
import { RisoChrome } from './components/RisoChrome';
import { LandingPage } from './pages/LandingPage';
const SignInPage = lazy(() => import('./pages/SignInPage').then(m => ({ default: m.SignInPage })));
const OnboardingWizardPage = lazy(() => import('./pages/OnboardingWizardPage').then(m => ({ default: m.OnboardingWizardPage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage').then(m => ({ default: m.DashboardPage })));
const LegalPage = lazy(() => import('./pages/LegalPage').then(m => ({ default: m.LegalPage })));

const STORAGE_BIZ_KEY = 'botcraft_businesses_v1';
const STORAGE_SESSION_KEY = 'botcraft_session_v1';
const STORAGE_ACTIVE_BIZ_KEY = 'botcraft_active_biz_v1';

const LEGACY_DEMO_IDS = new Set(['biz-kora', 'biz-nair']);
const LEGACY_DEMO_HANDLES = new Set(['koraespressobot', 'nairdentalbot']);

function isLegacyDemoBusiness(b: BusinessProfile): boolean {
  const handle = (b.botHandle || '').trim().replace(/^@/, '').toLowerCase();
  return LEGACY_DEMO_IDS.has(b.id) || LEGACY_DEMO_HANDLES.has(handle);
}

function parseHashRoute(): AppRoute {
  const path = window.location.pathname.replace(/\/+$/, '');
  if (path === '/privacy') return 'privacy';
  if (path === '/terms') return 'terms';
  const hash = window.location.hash.replace(/^#/, '').split('?')[0];
  if (hash === 'signin') return 'signin';
  if (hash === 'onboarding') return 'onboarding';
  if (hash === 'dashboard') return 'dashboard';
  if (hash === 'privacy') return 'privacy';
  if (hash === 'terms') return 'terms';
  return 'landing';
}

function loadBusinesses(): BusinessProfile[] {
  try {
    const raw = localStorage.getItem(STORAGE_BIZ_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (b): b is BusinessProfile =>
            Boolean(b) &&
            typeof b === 'object' &&
            typeof b.botHandle === 'string' &&
            !isLegacyDemoBusiness(b)
        );
      }
    }
  } catch {
    // ignore corrupted localStorage
  }
  return [];
}

function loadSession(): UserSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_SESSION_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return null;
}

function makeInitials(value: string): string {
  const clean = value.includes('@') ? value.split('@')[0] : value;
  const parts = clean.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (clean.slice(0, 2) || 'BC').toUpperCase();
}

export default function App() {
  const supabase = getSupabaseClient();
  const [account, setAccount] = useState<{ id: string; session: UserSession } | null | undefined>(undefined);
  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event, auth) => {
      const user = auth?.user;
      if (!user?.email) {
        try {
          sessionStorage.removeItem('botcraft_oauth_dest');
        } catch {
          // ignore
        }
        setAccount(null);
        return;
      }
      const name = user.user_metadata?.full_name || user.user_metadata?.name || user.email.split('@')[0];
      setAccount({
        id: user.id,
        session: {
          name,
          email: user.email,
          initials: makeInitials(name),
          provider: user.app_metadata?.provider === 'google' ? 'google' : 'password',
        },
      });
      if (event === 'SIGNED_IN') {
        try {
          const dest = sessionStorage.getItem('botcraft_oauth_dest');
          sessionStorage.removeItem('botcraft_oauth_dest');
          if (dest === 'dashboard' || dest === 'onboarding') {
            window.location.hash = dest;
          }
        } catch {
          // ignore
        }
      }
    });
    return () => data.subscription.unsubscribe();
  }, [supabase]);
  const authPending = Boolean(supabase && account === undefined);
  return (
    <Workspace
      key={account?.id ?? (authPending ? 'pending' : 'local')}
      initialSession={supabase ? account?.session ?? null : loadSession()}
      authPending={authPending}
    />
  );
}

function Workspace({
  initialSession,
  authPending,
}: {
  initialSession: UserSession | null;
  authPending: boolean;
}) {
  const [session, setSession] = useState(initialSession);
  const [redirectAfterSignIn, setRedirectAfterSignIn] = useState<AppRoute | null>(() => {
    const initial = parseHashRoute();
    return initial === 'onboarding' && !initialSession && !authPending ? 'onboarding' : null;
  });
  const [route, setRoute] = useState<AppRoute>(() => {
    const initial = parseHashRoute();
    if (initial === 'onboarding' && !initialSession && !authPending) return 'signin';
    return initial;
  });
  const [pendingSection, setPendingSection] = useState<string | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [businesses, setBusinesses] = useState<BusinessProfile[]>(() => getSupabaseClient() ? [] : loadBusinesses());
  const [storageMode, setStorageMode] = useState<'supabase' | 'unverified'>('unverified');
  const [activeBusinessId, setActiveBusinessId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_ACTIVE_BIZ_KEY);
      if (saved && !LEGACY_DEMO_IDS.has(saved)) return saved;
    } catch {
      // ignore
    }
    return '';
  });

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  useEffect(() => {
    if (authPending) return;
    if (window.location.hash === '#onboarding' && !session) {
      window.location.hash = 'signin';
    }
  }, [authPending, session]);

  useEffect(() => {
    const onHashChange = () => {
      const next = parseHashRoute();
      if (next === 'onboarding' && !session && !authPending) {
        setRedirectAfterSignIn('onboarding');
        setRoute('signin');
        window.location.hash = 'signin';
        return;
      }
      setRoute(next);
    };
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('popstate', onHashChange);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('popstate', onHashChange);
    };
  }, [authPending, session]);

  // Persist locally as instant UI cache (only real user businesses, zero demo rows)
  useEffect(() => {
    try {
      if (getSupabaseClient()) {
        localStorage.removeItem(STORAGE_BIZ_KEY);
        return;
      }
      const cleaned = businesses.filter((b) => !isLegacyDemoBusiness(b));
      localStorage.setItem(STORAGE_BIZ_KEY, JSON.stringify(cleaned));
    } catch {
      // ignore storage quota errors
    }
  }, [businesses]);

  useEffect(() => {
    if (!activeBusinessId && businesses.length > 0) {
      setActiveBusinessId(businesses[0].id);
      return;
    }
    if (activeBusinessId && businesses.length > 0 && !businesses.some((b) => b.id === activeBusinessId)) {
      setActiveBusinessId(businesses[0].id);
    }
    try {
      if (activeBusinessId) {
        localStorage.setItem(STORAGE_ACTIVE_BIZ_KEY, activeBusinessId);
      } else {
        localStorage.removeItem(STORAGE_ACTIVE_BIZ_KEY);
      }
    } catch {
      // ignore
    }
  }, [activeBusinessId, businesses]);

  useEffect(() => {
    try {
      if (session && !getSupabaseClient()) {
        localStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(session));
      } else {
        localStorage.removeItem(STORAGE_SESSION_KEY);
      }
    } catch {
      // ignore
    }
  }, [session]);

  const [syncError, setSyncError] = useState(false);
  const syncBusinessesToServer = useCallback(async (list: BusinessProfile[]) => {
    const cleaned = list.filter((b) => !isLegacyDemoBusiness(b));
    if (cleaned.length === 0) return;
    try {
      const authHeaders = await getAuthHeaders();
      const payload = cleaned.map((b) => ({
        id: b.id,
        botHandle: b.botHandle,
        name: b.name,
        category: b.category,
        hours: b.hours,
        openingTime: b.openingTime,
        closingTime: b.closingTime,
        phone: b.phone,
        address: b.address,
        services: b.services,
        serviceItems: b.serviceItems,
        website: b.website,
        additionalInfo: b.additionalInfo,
        welcomeMessage: b.welcomeMessage,
        botActive: b.botActive,
        faqs: b.faqs.map((f) => ({
          id: f.id,
          question: f.question,
          answer: f.answer,
          hits: f.hits,
        })),
      }));
      const response = await fetch('/api/bots/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({ businesses: payload }),
      });
      setSyncError(!response.ok);
    } catch {
      setSyncError(true);
    }
  }, []);

  const refreshBotsFromServer = useCallback(async () => {
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch('/api/bots', { headers: authHeaders });
      if (!res.ok) return;
      const data = await res.json();
      if (data.storageMode === 'supabase') {
        setStorageMode(data.storageMode);
      }
      if (!Array.isArray(data.bots)) return;

      const serverBots = data.bots.filter(
        (b: BusinessProfile) => b && typeof b.botHandle === 'string' && !isLegacyDemoBusiness(b)
      ) as BusinessProfile[];

      setBusinesses((prev) => {
        if (serverBots.length === 0) return prev.filter((b) => !isLegacyDemoBusiness(b));

        const serverByHandle = new Map<string, BusinessProfile>();
        for (const sb of serverBots) {
          serverByHandle.set(sb.botHandle.replace(/^@/, '').toLowerCase(), sb);
        }

        const merged: BusinessProfile[] = [];
        const seenHandles = new Set<string>();

        // Preserve user's server-authoritative bots with live stats
        for (const sb of serverBots) {
          const handleKey = sb.botHandle.replace(/^@/, '').toLowerCase();
          seenHandles.add(handleKey);
          merged.push(sb);
        }

        // Keep any newly created local bot not yet returned by server
        for (const lb of prev) {
          if (isLegacyDemoBusiness(lb)) continue;
          const handleKey = lb.botHandle.replace(/^@/, '').toLowerCase();
          if (!seenHandles.has(handleKey) && !serverByHandle.has(handleKey)) {
            merged.push(lb);
          }
        }

        return merged;
      });
    } catch {
      // ignore transient network errors during poll
    }
  }, []);

  // Hydrate real bots + stats from server on startup
  useEffect(() => {
    if (session) void refreshBotsFromServer();
  }, [refreshBotsFromServer, session]);

  const navigate = (nextRoute: AppRoute, sectionId?: string) => {
    if (nextRoute === 'onboarding' && !session) {
      setRedirectAfterSignIn('onboarding');
      setRoute('signin');
      if (window.location.pathname !== '/') {
        window.history.pushState(null, '', '/#signin');
      } else {
        window.location.hash = 'signin';
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (nextRoute !== 'signin') {
      setRedirectAfterSignIn(null);
    }
    setRoute(nextRoute);
    if (nextRoute === 'privacy' || nextRoute === 'terms') {
      window.history.pushState(null, '', `/${nextRoute}`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (nextRoute === 'landing') {
      if (window.location.pathname !== '/') {
        window.history.pushState(null, '', '/');
      } else {
        window.location.hash = '';
      }
      if (sectionId) {
        setPendingSection(sectionId);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } else {
      if (window.location.pathname !== '/') {
        window.history.pushState(null, '', `/#${nextRoute}`);
      } else {
        window.location.hash = nextRoute;
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSignIn = (nextSession: UserSession) => {
    setSession(nextSession);
    const destination = redirectAfterSignIn ?? 'dashboard';
    setRedirectAfterSignIn(null);
    setRoute(destination);
    window.location.hash = destination;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    void refreshBotsFromServer();
  };

  const handleSignOut = () => {
    const supabase = getSupabaseClient();
    if (supabase) {
      void supabase.auth.signOut();
    }
    setSession(null);
    setRedirectAfterSignIn(null);
    navigate('landing');
  };

  const handleSaveNewBusiness = (biz: BusinessProfile) => {
    setBusinesses((prev) => {
      const cleaned = prev.filter((b) => !isLegacyDemoBusiness(b));
      const handleKey = biz.botHandle.replace(/^@/, '').toLowerCase();
      const exists = cleaned.some(
        (b) => b.id === biz.id || b.botHandle.replace(/^@/, '').toLowerCase() === handleKey
      );
      const next = exists
        ? cleaned.map((b) =>
            b.id === biz.id || b.botHandle.replace(/^@/, '').toLowerCase() === handleKey ? biz : b
          )
        : [biz, ...cleaned];
      return next;
    });
    void syncBusinessesToServer([biz]);
    setActiveBusinessId(biz.id);
    navigate('dashboard');
  };

  const handleUpdateBusiness = (updated: BusinessProfile, persist = true) => {
    setBusinesses((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    if (persist) void syncBusinessesToServer([updated]);
  };

  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      {syncError && <div role="alert">Could not sync your changes. Check your connection and sign-in, then save again.</div>}
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <RisoChrome />
      {route === 'landing' && (
        <LandingPage
          session={session}
          pendingSection={pendingSection}
          onClearPendingSection={() => setPendingSection(null)}
          onNavigate={navigate}
        />
      )}
      {route === 'signin' && (
        <SignInPage
          session={session}
          redirectTo={redirectAfterSignIn}
          onNavigate={navigate}
          onSignIn={handleSignIn}
        />
      )}
      {route === 'onboarding' && (
        authPending ? (
          <p role="status" className="p-8 text-center text-body-md text-on-surface-variant">
            Checking sign-in…
          </p>
        ) : (
          <OnboardingWizardPage
            session={session}
            onNavigate={navigate}
            onSaveBusiness={handleSaveNewBusiness}
          />
        )
      )}
      {route === 'dashboard' && (
        authPending ? (
          <p role="status" className="p-8 text-center text-body-md text-on-surface-variant">
            Loading dashboard…
          </p>
        ) : (
          <DashboardPage
            businesses={businesses}
            activeBusinessId={activeBusinessId}
            session={session}
            storageMode={storageMode}
            onSelectBusiness={setActiveBusinessId}
            onUpdateBusiness={handleUpdateBusiness}
            onRefreshBots={refreshBotsFromServer}
            onNavigate={navigate}
            onSignOut={handleSignOut}
          />
        )
      )}
      {(route === 'privacy' || route === 'terms') && (
        <LegalPage
          doc={route}
          session={session}
          onNavigate={navigate}
        />
      )}
    </Suspense>
  );
}
