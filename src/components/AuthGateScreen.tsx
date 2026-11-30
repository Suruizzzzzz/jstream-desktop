import { useState, useEffect, type FC, type FormEvent } from 'react';
import {
  Sun,
  Moon,
  ArrowLeft,
  Mail,
  AlertCircle,
  Loader2,
  CheckCircle2,
  Eye,
  EyeOff,
} from 'lucide-react';
import { Logo } from './Logo';
import { ViewWatermark } from './ViewWatermark';
import { useTheme } from '../context/ThemeContext';
import { supabase } from '../services/supabase';
import { AudioVisualizerCanvas } from './AudioVisualizerCanvas';
import type { User } from '@supabase/supabase-js';

interface AuthGateScreenProps {
  onContinueGuest: () => void;
  onAuthenticated: (user: User) => void;
  initialStep?: 'welcome' | 'auth';
  initialError?: string | null;
}

const FEATURE_SLIDES = [
  'Your music, offline-first and unbound.',
  'Zero-latency local folder playback on Windows.',
  'Instant JST-XXXX playlist sync across phone & PC.',
];

export const AuthGateScreen: FC<AuthGateScreenProps> = ({
  onContinueGuest,
  onAuthenticated,
  initialStep = 'welcome',
  initialError = null,
}) => {
  const { themeMode, toggleThemeMode } = useTheme();
  const [step, setStep] = useState<'welcome' | 'auth'>(initialStep);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [activeSlide, setActiveSlide] = useState(0);

  useEffect(() => {
    if (initialStep) {
      setStep(initialStep);
    }
  }, [initialStep]);

  // Form states
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isWaitingForGoogle, setIsWaitingForGoogle] = useState(false);
  const [isSigningInAndSyncing, setIsSigningInAndSyncing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(initialError);

  useEffect(() => {
    if (initialError) {
      setErrorMessage(initialError);
      setStep('auth');
    }
  }, [initialError]);
  const [isCheckEmailView, setIsCheckEmailView] = useState(false);
  const [isCheckingConfirmation, setIsCheckingConfirmation] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);

  const isDark = themeMode === 'dark';

  // Auto-cycle feature slides on the left panel
  useEffect(() => {
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % FEATURE_SLIDES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  // Countdown timer for email resend cooldown
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const interval = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [resendCooldown]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }

    if (authMode === 'register' && password.length < 6) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (authMode === 'login') {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });

        if (error) throw error;
        if (data.user) {
          onAuthenticated(data.user);
        }
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: {
              full_name: fullName.trim() || undefined,
            },
          },
        });

        if (error) throw error;

        if (data.user) {
          if (data.session) {
            onAuthenticated(data.user);
          } else {
            setIsCheckEmailView(true);
            setResendCooldown(60);
            setInfoMessage('Confirmation email has been sent!');
          }
        }
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Authentication error. Please check your credentials.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCheckEmailConfirmed = async () => {
    setErrorMessage(null);
    setInfoMessage(null);
    setIsCheckingConfirmation(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) throw error;
      if (data.user) {
        onAuthenticated(data.user);
      }
    } catch (err: any) {
      setErrorMessage(
        err?.message ||
          "Your email isn't confirmed yet. Please open your inbox and tap 'Confirm email address' first."
      );
    } finally {
      setIsCheckingConfirmation(false);
    }
  };

  const handleResendConfirmation = async () => {
    if (resendCooldown > 0 || isResending) return;
    setIsResending(true);
    setErrorMessage(null);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
      });
      if (error) throw error;
      setResendCooldown(60);
      setInfoMessage('New confirmation link sent! Please check your inbox.');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to resend confirmation email.');
    } finally {
      setIsResending(false);
    }
  };

  const handleCancelGoogleSignIn = async () => {
    setIsWaitingForGoogle(false);
    setIsSigningInAndSyncing(false);
    setIsSubmitting(false);
    try {
      if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('cancel_oauth_listener');
      }
    } catch {}
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setInfoMessage(null);
    setIsSubmitting(true);

    const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

    try {
      if (isTauri) {
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo: 'http://localhost:1420',
            skipBrowserRedirect: true,
          },
        });
        if (error) throw error;
        if (!data?.url) throw new Error('No Google authentication URL returned.');

        setIsWaitingForGoogle(true);

        const { invoke } = await import('@tauri-apps/api/core');
        const { openUrl } = await import('@tauri-apps/plugin-opener');

        await openUrl(data.url);

        const code = await invoke<string>('listen_for_oauth_callback', { port: 1420 });

        setIsWaitingForGoogle(false);
        setIsSigningInAndSyncing(true);

        const { data: sessionData, error: exchangeError } =
          await supabase.auth.exchangeCodeForSession(code);
        if (exchangeError) throw exchangeError;

        if (sessionData.user) {
          onAuthenticated(sessionData.user);
        }
      } else {
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo: window.location.origin,
          },
        });
        if (error) throw error;
        if (data?.url) {
          window.location.href = data.url;
        }
      }
    } catch (err: any) {
      if (!err?.message?.includes('cancelled') && !String(err).includes('cancelled')) {
        setErrorMessage(err?.message || 'Google sign-in failed.');
      }
    } finally {
      setIsWaitingForGoogle(false);
      setIsSigningInAndSyncing(false);
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative w-screen h-screen bg-[var(--color-bg)] flex items-center justify-center p-4 sm:p-8 select-none overflow-hidden transition-colors duration-300">
      {/* Subtle Animated 3D Dot-Wave Background Canvas Behind Card */}
      <AudioVisualizerCanvas
        theme={themeMode}
        className="pointer-events-none fixed inset-0 z-0"
      />

      {/* Centered Split-Panel Desktop Container */}
      <div className="relative z-10 max-w-[960px] w-full min-h-[560px] rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden grid grid-cols-1 md:grid-cols-2 shadow-2xl transition-all duration-300">
        {/* Left Brand Showcase Panel: Studio Architectural Dark Anchor */}
        <div className="bg-[#141414] text-[#F4F4F2] p-8 sm:p-10 flex flex-col justify-between relative overflow-hidden border-b md:border-b-0 md:border-r border-[#2E2E2E]">
          {/* Top-Left: Logo & Brand Name */}
          <div className="flex items-center gap-2.5 z-10">
            <Logo size={32} variant="light-on-dark" />
            <span className="text-base font-black tracking-tight text-[#F4F4F2]">
              JStream
            </span>
          </div>

          {/* Bottom-Right Background Watermark: Faint Transparent Cat Logo */}
          <ViewWatermark variant="light-on-dark" className="-right-12 -bottom-12 opacity-[0.045]" />

          {/* Bottom-Left: 3-Slide Feature Switcher */}
          <div className="z-10 space-y-4">
            <div className="flex items-center gap-2">
              {FEATURE_SLIDES.map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => setActiveSlide(idx)}
                  className={`h-0.5 rounded-full transition-all duration-300 ${
                    activeSlide === idx
                      ? 'w-7 bg-[#F4F4F2]'
                      : 'w-4 bg-[#F4F4F2]/30 hover:bg-[#F4F4F2]/60'
                  }`}
                  aria-label={`Slide ${idx + 1}`}
                />
              ))}
            </div>

            <p className="text-xs sm:text-sm text-[#9A9A9A] font-medium leading-relaxed min-h-[44px] transition-all duration-200">
              {FEATURE_SLIDES[activeSlide]}
            </p>
          </div>
        </div>

        {/* Right Launch Action / Auth Panel */}
        <div className="relative p-8 sm:px-12 sm:py-10 flex flex-col justify-between bg-[var(--color-surface)] transition-colors duration-300">
          {/* Top Bar inside Right Panel */}
          <div className="flex items-center justify-between h-9">
            {step === 'auth' ? (
              <button
                type="button"
                onClick={() => {
                  setStep('welcome');
                  setIsCheckEmailView(false);
                  setErrorMessage(null);
                  setInfoMessage(null);
                }}
                className="flex items-center gap-1.5 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] font-medium transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            ) : (
              <div />
            )}

            <button
              onClick={(e) => toggleThemeMode(e)}
              className="p-1.5 rounded-full text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] border border-[var(--color-hairline)] transition-colors"
              title={`Switch to ${isDark ? 'Light' : 'Dark'} mode`}
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* Main Content Area */}
          {step === 'welcome' ? (
            /* ========================================================
               Step 1: Initial Desktop Launch Screen (Matches Mobile Splash)
               ======================================================== */
            <div className="my-auto flex flex-col items-center text-center px-2 py-4">
              {/* Minimalist 5-Bar Equalizer Icon */}
              <div className="flex items-end justify-center gap-1 h-7 mb-4" aria-hidden="true">
                <span className="w-1 bg-[var(--color-text)] rounded-full h-5 animate-eq-wave [animation-duration:1.1s] [animation-delay:-0.9s]" />
                <span className="w-1 bg-[var(--color-text)] rounded-full h-6 animate-eq-wave [animation-duration:0.95s] [animation-delay:-0.35s]" />
                <span className="w-1 bg-[var(--color-text)] rounded-full h-4 animate-eq-wave [animation-duration:1.25s] [animation-delay:-0.65s]" />
                <span className="w-1 bg-[var(--color-text)] rounded-full h-7 animate-eq-wave [animation-duration:1.0s] [animation-delay:-0.1s]" />
                <span className="w-1 bg-[var(--color-text)] rounded-full h-5 animate-eq-wave [animation-duration:1.18s] [animation-delay:-0.5s]" />
              </div>

              {/* Title & Tracking Typography */}
              <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-[var(--color-text)]">
                JStream
              </h2>
              <div className="text-[9px] sm:text-[10px] font-mono uppercase tracking-[0.22em] font-bold text-[var(--color-text-muted)] mt-1.5">
                PERSONAL MUSIC
              </div>
              <p className="text-xs text-[var(--color-text-muted)] mt-3 italic font-serif">
                &ldquo;Your music, offline-first and unbound.&rdquo;
              </p>

              {/* Action Buttons */}
              <div className="mt-8 space-y-3 w-full max-w-xs">
                <button
                  type="button"
                  onClick={() => {
                    setStep('auth');
                    setErrorMessage(null);
                  }}
                  className="h-12 w-full rounded-xl bg-[var(--color-primary)] text-[var(--color-on-primary)] font-medium text-xs sm:text-sm flex items-center justify-center transition-all hover:opacity-90 active:scale-[0.98] shadow-xs"
                >
                  Get Started
                </button>

                <button
                  type="button"
                  onClick={onContinueGuest}
                  className="h-12 w-full rounded-xl border border-[var(--color-border)] bg-transparent hover:bg-[var(--color-surface-hover)] font-medium text-xs sm:text-sm text-[var(--color-text)] flex items-center justify-center transition-all active:scale-[0.98]"
                >
                  Continue Offline (Guest)
                </button>
              </div>
            </div>
          ) : isCheckEmailView ? (
            /* ========================================================
               Check Your Inbox View (Verification)
               ======================================================== */
            <div className="my-auto space-y-4 py-2">
              <div className="w-12 h-12 rounded-full bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] flex items-center justify-center text-[var(--color-text)] mx-auto shadow-xs">
                <Mail className="w-5 h-5 stroke-[1.5]" />
              </div>

              <div className="text-center">
                <h3 className="text-base font-bold text-[var(--color-text)] tracking-tight">
                  Check Your Inbox
                </h3>
                <p className="text-xs text-[var(--color-text-muted)] mt-1 leading-relaxed">
                  We sent a confirmation link to{' '}
                  <span className="font-semibold text-[var(--color-text)]">{email.trim()}</span>. Please verify your email, then click below.
                </p>
              </div>

              {errorMessage && (
                <div className="p-3 rounded-lg bg-[var(--color-surface-hover)] border border-[var(--color-error)] text-[var(--color-error)] text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {infoMessage && (
                <div className="p-3 rounded-lg bg-[var(--color-surface-hover)] border border-[var(--color-border)] text-[var(--color-text)] text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[var(--color-text)] flex-shrink-0" />
                  <span>{infoMessage}</span>
                </div>
              )}

              <button
                type="button"
                onClick={handleCheckEmailConfirmed}
                disabled={isCheckingConfirmation}
                className="h-11 w-full rounded-lg bg-[var(--color-primary)] text-[var(--color-on-primary)] hover:opacity-90 font-medium text-xs flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-60 shadow-xs"
              >
                {isCheckingConfirmation ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <span>I&apos;ve Confirmed My Email</span>
                )}
              </button>

              <div className="flex items-center justify-between text-xs pt-1">
                <button
                  type="button"
                  onClick={handleResendConfirmation}
                  disabled={resendCooldown > 0 || isResending}
                  className="text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors disabled:opacity-50"
                >
                  {isResending
                    ? 'Resending...'
                    : resendCooldown > 0
                    ? `Resend (${resendCooldown}s)`
                    : 'Resend Email'}
                </button>

                <button
                  type="button"
                  onClick={() => setIsCheckEmailView(false)}
                  className="text-[var(--color-text-dim)] hover:text-[var(--color-text)] transition-colors"
                >
                  Change Email
                </button>
              </div>
            </div>
          ) : (
            /* ========================================================
               Step 2: Split-Panel Sign In / Create Account Screen
               ======================================================== */
            <div className="my-auto space-y-4 py-2">
              {/* Heading & Subtitle matching Mobile App */}
              <div>
                <h3 className="text-xl font-bold tracking-tight text-[var(--color-text)]">
                  {authMode === 'login' ? 'Welcome Back' : 'Create Account'}
                </h3>
                <p className="text-xs text-[var(--color-text-muted)] mt-1">
                  {authMode === 'login'
                    ? 'Sign in to synchronize your offline tracks and playlists'
                    : 'Join JStream for seamless cloud sync & backup'}
                </p>
              </div>

              {/* Exact Mobile Sign In / Register Pill Toggle */}
              <div className="w-full rounded-full p-1 bg-[var(--color-bg)] border border-[var(--color-border)] grid grid-cols-2 mb-6">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setErrorMessage(null);
                  }}
                  className={`rounded-full py-2.5 text-sm transition-all ${
                    authMode === 'login'
                      ? 'font-semibold bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-xs'
                      : 'font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setErrorMessage(null);
                  }}
                  className={`rounded-full py-2.5 text-sm transition-all ${
                    authMode === 'register'
                      ? 'font-semibold bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-xs'
                      : 'font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                  }`}
                >
                  Register
                </button>
              </div>

              {errorMessage && (
                <div className="p-3 rounded-lg bg-[var(--color-surface-hover)] border border-[var(--color-error)] text-[var(--color-error)] text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Form Inputs */}
              <form onSubmit={handleSubmit} className="space-y-3">
                {authMode === 'register' && (
                  <input
                    type="text"
                    placeholder="Full Name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="h-11 w-full rounded-lg bg-[var(--color-bg)] border border-[var(--color-border)] px-3.5 text-xs text-[var(--color-text)] placeholder-[var(--color-text-muted)] focus:outline-none focus:border-[var(--color-text)] transition-colors"
                  />
                )}

                <input
                  type="email"
                  required
                  placeholder="Email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-11 w-full rounded-lg bg-[var(--color-bg)] border border-[var(--color-border)] px-3.5 text-xs text-[var(--color-text)] placeholder-[var(--color-text-muted)] focus:outline-none focus:border-[var(--color-text)] transition-colors"
                />

                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-11 w-full rounded-lg bg-[var(--color-bg)] border border-[var(--color-border)] pl-3.5 pr-10 text-xs text-[var(--color-text)] placeholder-[var(--color-text-muted)] focus:outline-none focus:border-[var(--color-text)] transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors p-1"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="h-11 w-full rounded-lg bg-[var(--color-primary)] text-[var(--color-on-primary)] font-medium text-xs flex items-center justify-center transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-60 shadow-xs"
                >
                  {isSubmitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : authMode === 'register' ? (
                    'Create account'
                  ) : (
                    'Sign in'
                  )}
                </button>
              </form>

              {/* Divider */}
              <div className="flex items-center gap-3 my-1">
                <div className="flex-1 h-px bg-[var(--color-hairline)]" />
                <span className="text-[10px] font-mono text-[var(--color-text-dim)] uppercase">
                  OR
                </span>
                <div className="flex-1 h-px bg-[var(--color-hairline)]" />
              </div>

              {/* Continue with Google */}
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isSubmitting}
                className="h-11 w-full rounded-lg border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] text-xs font-medium text-[var(--color-text)] flex items-center justify-center gap-2.5 transition-all active:scale-[0.98]"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>Continue with Google</span>
              </button>

              {/* Bottom Subtle Text Link */}
              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={onContinueGuest}
                  className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors hover:underline"
                >
                  Continue as Offline Guest
                </button>
              </div>
            </div>
          )}

          {/* Bottom Footnote inside Right Panel */}
          <div className="text-[10px] font-mono text-[var(--color-text-dim)] flex items-center justify-between pt-2">
            <span>FLAC • MP3 • WAV</span>
            <span>Windows x64</span>
          </div>
        </div>
      </div>

      {/* Waiting for Google Sign-In Overlay (Tauri) */}
      {isWaitingForGoogle && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl w-full max-w-sm p-6 shadow-2xl text-center space-y-4 animate-in fade-in zoom-in-95">
            <div className="w-12 h-12 rounded-full bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] flex items-center justify-center mx-auto text-[var(--color-text)]">
              <Loader2 className="w-6 h-6 animate-spin text-[var(--color-text)]" />
            </div>
            <div>
              <h3 className="font-bold text-base text-[var(--color-text)]">
                Waiting for Google Sign-In...
              </h3>
              <p className="text-xs text-[var(--color-text-muted)] mt-1.5 leading-relaxed">
                Please complete sign-in in your web browser. JStream will automatically detect your account and resume.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCancelGoogleSignIn}
              className="w-full py-2 rounded-xl border border-[var(--color-border)] text-xs font-semibold text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Email / Password Submitting Overlay */}
      {isSubmitting && !isWaitingForGoogle && !isSigningInAndSyncing && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl w-full max-w-sm p-6 shadow-2xl text-center space-y-4 animate-in fade-in zoom-in-95">
            <div className="w-12 h-12 rounded-full bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] flex items-center justify-center mx-auto text-[var(--color-text)]">
              <Loader2 className="w-6 h-6 animate-spin text-[var(--color-text)]" />
            </div>
            <div>
              <h3 className="font-bold text-base text-[var(--color-text)]">
                {authMode === 'login' ? 'Signing in...' : 'Creating account...'}
              </h3>
              <p className="text-xs text-[var(--color-text-muted)] mt-1.5 leading-relaxed">
                Verifying credentials with JSound cloud...
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Post-auth Syncing Overlay */}
      {isSigningInAndSyncing && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl w-full max-w-sm p-6 shadow-2xl text-center space-y-4 animate-in fade-in zoom-in-95">
            <div className="w-12 h-12 rounded-full bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] flex items-center justify-center mx-auto text-[var(--color-text)]">
              <Loader2 className="w-6 h-6 animate-spin text-[var(--color-text)]" />
            </div>
            <div>
              <h3 className="font-bold text-base text-[var(--color-text)]">
                Completing sign-in & syncing library...
              </h3>
              <p className="text-xs text-[var(--color-text-muted)] mt-1.5">
                Retrieving your songs, liked tracks, and playlists from the cloud.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
