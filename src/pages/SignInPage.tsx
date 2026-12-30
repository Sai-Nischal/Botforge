import { FormEvent, useState } from 'react';
import { AppRoute, UserSession } from '../types';
import { getSupabaseClient } from '../lib/supabase';
import { BotCraftLogo } from '../components/BotCraftLogo';
import { PublicHeader } from '../components/PublicHeader';
import { PublicFooter } from '../components/PublicFooter';

interface SignInPageProps {
  session: UserSession | null;
  redirectTo?: AppRoute | null;
  onNavigate: (route: AppRoute, sectionId?: string) => void;
  onSignIn: (session: UserSession) => void;
}

interface StoredUser {
  email: string;
  name: string;
  passwordHash?: string;
  provider: 'password' | 'google';
}

const STORAGE_USERS_KEY = 'botcraft_users_v1';

function loadRegisteredUsers(): StoredUser[] {
  try {
    const raw = localStorage.getItem(STORAGE_USERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore corrupted storage
  }
  return [];
}

function saveRegisteredUsers(users: StoredUser[]) {
  try {
    localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(users));
  } catch {
    // ignore quota errors
  }
}

async function hashPassword(email: string, password: string): Promise<string> {
  const normalized = `${email.toLowerCase()}::${password}`;
  const data = new TextEncoder().encode(normalized);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function getInitials(value: string): string {
  const clean = value.includes('@') ? value.split('@')[0] : value;
  const parts = clean.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (clean.slice(0, 2) || 'BC').toUpperCase();
}

export function SignInPage({ session, redirectTo, onNavigate, onSignIn }: SignInPageProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestedMode, setSuggestedMode] = useState<'signin' | 'signup' | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isOnboardingRedirect = redirectTo === 'onboarding';

  const switchMode = (nextMode: 'signin' | 'signup') => {
    setMode(nextMode);
    setError(null);
    setSuggestedMode(null);
    setPassword('');
    setConfirmPassword('');
  };

  const handleSignInSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuggestedMode(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const supabase = getSupabaseClient();
      if (supabase) {
        const { data, error: authErr } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (authErr || !data.user) {
          setError(authErr?.message || 'Incorrect email or password.');
          return;
        }
        const metaName =
          (data.user.user_metadata?.full_name as string | undefined) ||
          (data.user.user_metadata?.name as string | undefined) ||
          cleanEmail.split('@')[0];
        onSignIn({
          email: data.user.email || cleanEmail,
          name: metaName,
          initials: getInitials(metaName),
          provider: 'password',
        });
        return;
      }

      const users = loadRegisteredUsers();
      const existing = users.find((u) => u.email.toLowerCase() === cleanEmail);
      if (!existing) {
        setError('No account found for this email. New here? Please sign up to register.');
        setSuggestedMode('signup');
        return;
      }
      if (existing.provider === 'google' && !existing.passwordHash) {
        setError('This email was registered with Google. Use "Continue with Google" below.');
        return;
      }
      const candidateHash = await hashPassword(cleanEmail, password);
      if (candidateHash !== existing.passwordHash) {
        setError('Incorrect password. Please try again.');
        return;
      }
      onSignIn({
        email: existing.email,
        name: existing.name,
        initials: getInitials(existing.name || existing.email),
        provider: 'password',
      });
    } catch {
      setError('Unable to verify credentials right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignUpSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuggestedMode(null);

    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanName) {
      setError('Please enter your name.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const supabase = getSupabaseClient();
      if (supabase) {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: { full_name: cleanName },
          },
        });
        if (signUpErr) {
          setError(signUpErr.message);
          return;
        }
        if (data.session && data.user) {
          onSignIn({
            email: data.user.email || cleanEmail,
            name: cleanName,
            initials: getInitials(cleanName),
            provider: 'password',
          });
          return;
        }
        setError('Check your email to confirm your account, then sign in.');
        setSuggestedMode('signin');
        return;
      }

      const users = loadRegisteredUsers();
      const existing = users.find((u) => u.email.toLowerCase() === cleanEmail);
      if (existing) {
        setError('An account already exists for this email. Please sign in instead.');
        setSuggestedMode('signin');
        return;
      }

      const passwordHash = await hashPassword(cleanEmail, password);
      const newUser: StoredUser = {
        email: cleanEmail,
        name: cleanName,
        passwordHash,
        provider: 'password',
      };
      saveRegisteredUsers([...users, newUser]);
      onSignIn({
        email: newUser.email,
        name: newUser.name,
        initials: getInitials(newUser.name),
        provider: 'password',
      });
    } catch {
      setError('Unable to create your account right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    const supabase = getSupabaseClient();
    if (!supabase) {
      setError(
        'Google Sign-In requires Supabase Auth. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Settings → Secrets, or sign up with email & password above.'
      );
      return;
    }

    const destination = redirectTo === 'onboarding' ? 'onboarding' : 'dashboard';
    try {
      sessionStorage.setItem('botcraft_oauth_dest', destination);
    } catch {
      // ignore storage errors
    }

    const { error: oauthErr } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/`,
      },
    });
    if (oauthErr) {
      try {
        sessionStorage.removeItem('botcraft_oauth_dest');
      } catch {
        // ignore storage errors
      }
      setError(oauthErr.message || 'Could not start Google Sign-In.');
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col">
      <PublicHeader currentRoute="signin" session={session} onNavigate={onNavigate} />

      <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-8 sm:py-12">
        <div className="w-full max-w-md flex flex-col gap-5 sm:gap-6 riso-reveal">
          {/* Brand Header */}
          <div className="flex flex-col items-center gap-3 text-center">
            <BotCraftLogo className="w-11 h-11 sm:w-12 sm:h-12" />
            <div className="flex flex-col gap-1">
              <h1 className="font-headline text-headline-md text-on-surface">
                {mode === 'signin' ? 'Sign in to BotCraft' : 'Create your BotCraft account'}
              </h1>
              <p className="text-body-md text-on-surface-variant">
                {mode === 'signin'
                  ? 'Already registered? Sign in to manage your bots and FAQs.'
                  : 'New to BotCraft? Register to build and launch your Telegram bot.'}
              </p>
            </div>
          </div>

          {/* Auth Card */}
          <article className="rounded border-2 border-outline-variant bg-surface-container-lowest p-5 sm:p-7 shadow-[4px_4px_0px_#0078BF] flex flex-col gap-5">
            {isOnboardingRedirect && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded border-2 border-outline-variant bg-secondary-container px-3.5 py-2.5 text-body-sm text-on-secondary-container"
              >
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-[18px] shrink-0 mt-0.5 text-secondary"
                >
                  smart_toy
                </span>
                <span>Sign in or create an account to build and save your Telegram bot.</span>
              </div>
            )}

            {/* Mode Switcher Tabs */}
            <div className="w-full">
              <div
                role="tablist"
                aria-label="Authentication mode"
                className="grid grid-cols-2 gap-1 rounded-md bg-surface-container-low p-1 border border-outline-variant"
              >
                <button
                  role="tab"
                  type="button"
                  id="tab-signin"
                  aria-selected={mode === 'signin'}
                  aria-controls="panel-signin"
                  onClick={() => switchMode('signin')}
                  className={`rounded-sm px-3 py-1.5 transition-colors ${
                    mode === 'signin'
                      ? 'bg-surface-container-lowest text-on-surface shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span className="text-label-lg">Sign In</span>
                </button>
                <button
                  role="tab"
                  type="button"
                  id="tab-signup"
                  aria-selected={mode === 'signup'}
                  aria-controls="panel-signup"
                  onClick={() => switchMode('signup')}
                  className={`rounded-sm px-3 py-1.5 transition-colors ${
                    mode === 'signup'
                      ? 'bg-surface-container-lowest text-on-surface shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span className="text-label-lg">Sign Up</span>
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded border-2 border-error bg-error-container px-3.5 py-2.5 text-body-sm text-on-error-container flex flex-col gap-2"
              >
                <span>{error}</span>
                {suggestedMode === 'signup' && (
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className="self-start underline font-semibold text-on-surface hover:text-primary"
                  >
                    Go to Sign Up / Register →
                  </button>
                )}
                {suggestedMode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className="self-start underline font-semibold text-on-surface hover:text-primary"
                  >
                    Go to Sign In →
                  </button>
                )}
              </div>
            )}

            {/* Sign In Panel */}
            {mode === 'signin' ? (
              <form
                id="panel-signin"
                role="tabpanel"
                aria-labelledby="tab-signin"
                onSubmit={handleSignInSubmit}
                className="flex flex-col gap-4"
                noValidate
              >
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-md text-on-surface">Email</span>
                  <div className="relative flex items-center">
                    <span
                      aria-hidden="true"
                      className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3.5 pointer-events-none"
                    >
                      mail
                    </span>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      inputMode="email"
                      autoComplete="email"
                      className="w-full rounded-md border border-outline-variant bg-surface-container-lowest pl-10 pr-3.5 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/60"
                    />
                  </div>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-label-md text-on-surface">Password</span>
                  <div className="relative flex items-center">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      className="w-full rounded-md border border-outline-variant bg-surface-container-lowest pl-3.5 pr-10 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label="Toggle password visibility"
                      className="absolute right-2.5 text-on-surface-variant hover:text-on-surface p-1"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        {showPassword ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  </div>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="riso-btn w-full inline-flex items-center justify-center gap-2 rounded-md border-2 border-outline-variant bg-primary px-5 py-2.5 text-on-primary font-body text-label-lg shadow-[3px_3px_0px_#0078BF] hover:bg-primary-container hover:text-on-primary-container disabled:opacity-60"
                >
                  <span>
                    {submitting
                      ? 'Signing in...'
                      : isOnboardingRedirect
                        ? 'Sign in & Create Bot'
                        : 'Sign in'}
                  </span>
                </button>
              </form>
            ) : (
              /* Sign Up Panel */
              <form
                id="panel-signup"
                role="tabpanel"
                aria-labelledby="tab-signup"
                onSubmit={handleSignUpSubmit}
                className="flex flex-col gap-4"
                noValidate
              >
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-md text-on-surface">Full name</span>
                  <div className="relative flex items-center">
                    <span
                      aria-hidden="true"
                      className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3.5 pointer-events-none"
                    >
                      person
                    </span>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your name"
                      autoComplete="name"
                      className="w-full rounded-md border border-outline-variant bg-surface-container-lowest pl-10 pr-3.5 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/60"
                    />
                  </div>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-label-md text-on-surface">Email</span>
                  <div className="relative flex items-center">
                    <span
                      aria-hidden="true"
                      className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3.5 pointer-events-none"
                    >
                      mail
                    </span>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      inputMode="email"
                      autoComplete="email"
                      className="w-full rounded-md border border-outline-variant bg-surface-container-lowest pl-10 pr-3.5 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/60"
                    />
                  </div>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-label-md text-on-surface">Password</span>
                  <div className="relative flex items-center">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="new-password"
                      placeholder="At least 6 characters"
                      className="w-full rounded-md border border-outline-variant bg-surface-container-lowest pl-3.5 pr-10 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label="Toggle password visibility"
                      className="absolute right-2.5 text-on-surface-variant hover:text-on-surface p-1"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        {showPassword ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  </div>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-label-md text-on-surface">Confirm password</span>
                  <div className="relative flex items-center">
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                      placeholder="Re-enter your password"
                      className="w-full rounded-md border border-outline-variant bg-surface-container-lowest pl-3.5 pr-10 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label="Toggle confirm password visibility"
                      className="absolute right-2.5 text-on-surface-variant hover:text-on-surface p-1"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        {showConfirmPassword ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  </div>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="riso-btn w-full inline-flex items-center justify-center gap-2 rounded-md border-2 border-outline-variant bg-primary px-5 py-2.5 text-on-primary font-body text-label-lg shadow-[3px_3px_0px_#0078BF] hover:bg-primary-container hover:text-on-primary-container disabled:opacity-60"
                >
                  <span>
                    {submitting
                      ? 'Creating account...'
                      : isOnboardingRedirect
                        ? 'Register & Create Bot'
                        : 'Sign up / Register'}
                  </span>
                </button>
              </form>
            )}

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-outline-variant" />
              <span className="px-3 text-body-sm text-on-surface-variant">or continue with</span>
              <div className="flex-grow border-t border-outline-variant" />
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              className="riso-btn w-full inline-flex items-center justify-center gap-2.5 rounded-md border border-outline-variant bg-surface-container-lowest px-4 py-2.5 text-on-surface font-body text-label-lg hover:bg-surface-container-low"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                account_circle
              </span>
              <span>Continue with Google</span>
            </button>

            <p className="text-[12px] text-on-surface-variant text-center leading-relaxed">
              By continuing, you agree to BotCraft&apos;s{' '}
              <a
                href="/terms"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                  e.preventDefault();
                  onNavigate('terms');
                }}
                className="text-primary font-medium hover:underline"
              >
                Terms of Service
              </a>{' '}
              and{' '}
              <a
                href="/privacy"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                  e.preventDefault();
                  onNavigate('privacy');
                }}
                className="text-primary font-medium hover:underline"
              >
                Privacy Policy
              </a>
              .
            </p>
          </article>

          {mode === 'signin' ? (
            <p className="text-body-sm text-on-surface-variant text-center">
              New to BotCraft?{' '}
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className="text-primary font-semibold hover:underline"
              >
                Sign up / Register
              </button>
            </p>
          ) : (
            <p className="text-body-sm text-on-surface-variant text-center">
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className="text-primary font-semibold hover:underline"
              >
                Sign in
              </button>
            </p>
          )}
        </div>
      </main>

      <PublicFooter onNavigate={onNavigate} />
    </div>
  );
}