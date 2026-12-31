import { useEffect, useState, FormEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  ArrowRight,
  CheckCircle2,
  Lock,
  Mail,
  Sparkles,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { supabase } from '../services/supabaseClient';

interface AuthModalProps {
  mode: 'app' | 'login' | null;
  onClose: () => void;
  onAuthenticated: (email: string) => void;
}

const EASE = [0.22, 1, 0.36, 1] as const;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthModal({ mode, onClose, onAuthenticated }: AuthModalProps) {
  const [tab, setTab] = useState<'login' | 'signup'>(mode === 'login' ? 'login' : 'signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firm, setFirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!mode) return;
    setTab(mode === 'login' ? 'login' : 'signup');
    setErrorMsg(null);
    setStatusMsg(null);
  }, [mode]);

  const showDemoLogin = !import.meta.env.PROD;

  const completeLocalAuth = (userEmail: string) => {
    setStatusMsg(`Signed in as ${userEmail}. Loading workspace...`);
    onAuthenticated(userEmail);
    setTimeout(() => {
      setStatusMsg(null);
      setEmail('');
      setPassword('');
      setFirm('');
      onClose();
    }, 900);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    const trimmedEmail = email.trim();
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    if (!supabase) {
      console.warn(
        'Supabase is not configured (missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY). Using local session fallback.'
      );
      completeLocalAuth(trimmedEmail);
      return;
    }

    setLoading(true);
    try {
      if (tab === 'login') {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (error) {
          console.error('Supabase signInWithPassword error:', error);
          setErrorMsg(error.message);
          return;
        }
        const authedEmail = data.user?.email ?? trimmedEmail;
        completeLocalAuth(authedEmail);
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            data: firm.trim() ? { firm_name: firm.trim() } : undefined,
          },
        });
        if (error) {
          console.error('Supabase signUp error:', error);
          setErrorMsg(error.message);
          return;
        }
        if (data.session?.user?.email) {
          completeLocalAuth(data.session.user.email);
        } else {
          setStatusMsg(
            'Account created! Please check your email to confirm your account before logging in.'
          );
        }
      }
    } catch (err) {
      console.error('Unexpected authentication error:', err);
      setErrorMsg(
        err instanceof Error ? err.message : 'Authentication failed. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = () => {
    setErrorMsg(null);
    setEmail('demo.valuer@geovaluer.ai');
    setPassword('••••••••••••');
    completeLocalAuth('demo.valuer@geovaluer.ai');
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    if (!supabase) {
      console.warn('Supabase is not configured. Google OAuth requires VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
      setErrorMsg('Google sign-in requires Supabase configuration.');
      return;
    }

    setGoogleLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/app`,
        },
      });
      if (error) {
        console.error('Supabase Google OAuth error:', error);
        setErrorMsg(error.message);
      }
    } catch (err) {
      console.error('Unexpected Google OAuth error:', err);
      setErrorMsg(
        err instanceof Error ? err.message : 'Google sign-in failed. Please try again.'
      );
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {mode && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="fixed inset-0 z-[1500] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.35, ease: EASE }}
            onClick={(e) => e.stopPropagation()}
            className="glass-card relative w-full max-w-md p-7"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="absolute top-5 right-5 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/65 transition-colors hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <span className="font-display text-xs font-bold tracking-[0.22em] text-[#C084FC]">
              GEOVALUER
            </span>

            {/* Mode Switcher */}
            <div className="mt-4 inline-flex rounded-full border border-white/12 bg-white/[0.03] p-1">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setErrorMsg(null);
                  setStatusMsg(null);
                }}
                className={`rounded-full px-4 py-1 text-xs font-medium transition-all cursor-pointer ${
                  tab === 'login' ? 'bg-white text-[#03030A]' : 'text-white/65 hover:text-white'
                }`}
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('signup');
                  setErrorMsg(null);
                  setStatusMsg(null);
                }}
                className={`rounded-full px-4 py-1 text-xs font-medium transition-all cursor-pointer ${
                  tab === 'signup' ? 'bg-white text-[#03030A]' : 'text-white/65 hover:text-white'
                }`}
              >
                Create Account
              </button>
            </div>

            <h3 className="mt-4 font-display text-2xl font-semibold text-white">
              {tab === 'login' ? 'Welcome back, valuer' : 'Launch GeoValuer Cloud'}
            </h3>
            <p className="mt-1.5 text-sm text-white/60">
              {tab === 'login'
                ? 'Sign in to access your 2020+ pin archive and bank report templates.'
                : 'Start with a free workspace—no credit card required.'}
            </p>

            {statusMsg ? (
              <div className="mt-6 space-y-3 rounded-2xl border border-emerald-400/35 bg-emerald-950/50 p-4 text-sm text-emerald-100">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                  <span>{statusMsg}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setStatusMsg(null);
                    setTab('login');
                  }}
                  className="text-xs font-medium text-emerald-300 underline hover:text-white cursor-pointer"
                >
                  Back to Login
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-3.5">
                {errorMsg && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 rounded-2xl border border-red-400/45 bg-red-950/70 px-4 py-2.5 text-xs text-red-200"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {tab === 'signup' && (
                  <div>
                    <label htmlFor="gv-firm" className="sr-only">
                      Firm or Practice Name
                    </label>
                    <input
                      id="gv-firm"
                      type="text"
                      value={firm}
                      onChange={(e) => setFirm(e.target.value)}
                      placeholder="Valuation firm / practice (optional)"
                      className="w-full rounded-full border border-white/15 bg-white/[0.04] px-5 py-3 text-sm text-white placeholder-white/40 outline-none transition-colors focus:border-[#C084FC]/60"
                    />
                  </div>
                )}

                <div className="relative">
                  <Mail className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-white/40" />
                  <label htmlFor="gv-email" className="sr-only">
                    Work Email
                  </label>
                  <input
                    id="gv-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="valuer@firm.com"
                    className="w-full rounded-full border border-white/15 bg-white/[0.04] py-3 pr-5 pl-11 text-sm text-white placeholder-white/40 outline-none transition-colors focus:border-[#C084FC]/60"
                  />
                </div>

                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-white/40" />
                  <label htmlFor="gv-password" className="sr-only">
                    Password
                  </label>
                  <input
                    id="gv-password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password (min. 6 chars)"
                    className="w-full rounded-full border border-white/15 bg-white/[0.04] py-3 pr-5 pl-11 text-sm text-white placeholder-white/40 outline-none transition-colors focus:border-[#C084FC]/60"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || googleLoading}
                  className="btn-primary-pill mt-1 flex w-full items-center justify-center gap-2 py-3 text-sm disabled:opacity-60 cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {tab === 'login' ? 'Signing In...' : 'Creating Account...'}
                    </>
                  ) : (
                    <>
                      {tab === 'login' ? 'Sign In' : 'Create Free Workspace'}
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>

                <div className="relative py-1 text-center">
                  <span className="text-[11px] text-white/40">or</span>
                </div>

                <button
                  type="button"
                  disabled={loading || googleLoading}
                  onClick={handleGoogleSignIn}
                  className="btn-ghost-pill flex w-full items-center justify-center gap-2.5 py-2.5 text-xs font-medium text-white disabled:opacity-60 cursor-pointer"
                >
                  {googleLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                      />
                    </svg>
                  )}
                  {googleLoading ? 'Redirecting to Google...' : 'Continue with Google'}
                </button>

                {showDemoLogin && (
                  <button
                    type="button"
                    disabled={loading || googleLoading}
                    onClick={handleDemoLogin}
                    className="btn-ghost-pill flex w-full items-center justify-center gap-2 py-2.5 text-xs text-white/75 disabled:opacity-60 cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#C084FC]" />
                    1-Click Demo Valuer Login
                  </button>
                )}
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
