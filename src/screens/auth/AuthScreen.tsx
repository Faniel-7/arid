import React, { useEffect, useRef, useState } from 'react';
import type { CSSProperties, FormEvent, PointerEvent } from 'react';
import './AuthScreen.css';

export type AuthMode = 'login' | 'signup';
export type AuthTheme = 'dark' | 'light';
export type AuthRole = 'student' | 'staff' | 'visitor';
export type AuthDesign = 'standard' | 'night-campus' | 'campus-map' | 'green-trail';

export interface SignInInput {
  email: string;
  password: string;
}

export interface SignUpInput extends SignInInput {
  fullName: string;
  role: AuthRole;
  acceptedTerms: true;
}

export interface AuthScreenProps {
  /** Initial screen. The user can switch between login and signup inside the UI. */
  initialMode?: AuthMode;
  /** Standard design follows the same app light/dark preference. */
  theme?: AuthTheme;
  onSignIn?: (input: SignInInput) => void | Promise<void>;
  onSignUp?: (input: SignUpInput) => void | Promise<void>;
  onGoogleSignIn?: () => void | Promise<void>;
  onForgotPassword?: (email: string) => void | Promise<void>;
  onClearError?: () => void;
  onSkip?: () => void;
  verificationPending?: boolean;
  verificationEmail?: string;
  verificationMessage?: string | null;
  statusMessage?: string | null;
  onResendVerification?: () => void | Promise<void>;
  onContinueAfterVerification?: () => void | Promise<void>;
  onUseDifferentAccount?: () => void | Promise<void>;
  /** Set while a parent authentication request is in progress. */
  busy?: boolean;
  /** Server-side authentication error supplied by the parent. */
  error?: string | null;
  termsUrl?: string;
  privacyUrl?: string;
  className?: string;
}

const DESIGN_STORAGE_KEY = 'arid.auth.design.v1';
const DESIGNS: ReadonlyArray<{ id: AuthDesign; label: string }> = [
  { id: 'standard', label: 'Standard' },
  // Green Trail is the requested second phone slide.
  { id: 'green-trail', label: 'Green trail' },
  { id: 'night-campus', label: 'Night campus' },
  { id: 'campus-map', label: 'Campus map' },
];

function readSavedDesign(): AuthDesign {
  try {
    const saved = window.localStorage.getItem(DESIGN_STORAGE_KEY);
    if (DESIGNS.some((design) => design.id === saved)) return saved as AuthDesign;
  } catch {
    // Storage can be unavailable in private browsing or restricted contexts.
  }
  return 'standard';
}

type IconName = 'pin' | 'eye' | 'eyeOff' | 'check' | 'google' | 'user' | 'lock' | 'unlock';

function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.9,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  };

  switch (name) {
    case 'pin':
      return <svg {...common}><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>;
    case 'eye':
      return <svg {...common}><path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.5"/></svg>;
    case 'eyeOff':
      return <svg {...common}><path d="m3 3 18 18"/><path d="M10.6 6.2A10 10 0 0 1 12 6c6.1 0 9.5 6 9.5 6a16 16 0 0 1-3.1 3.7M6.2 6.3C3.8 8 2.5 12 2.5 12s3.4 6 9.5 6a9 9 0 0 0 2.5-.4"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>;
    case 'check':
      return <svg {...common}><path d="m5 12 4.2 4.2L19 6.5"/></svg>;
    case 'user':
      return <svg {...common}><circle cx="12" cy="8" r="3.5"/><path d="M5 21a7 7 0 0 1 14 0"/></svg>;
    case 'lock':
      return <svg {...common}><rect x="4.5" y="10" width="15" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><path d="M12 14v3"/></svg>;
    case 'unlock':
      return <svg {...common}><rect x="4.5" y="10" width="15" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 7.4-2"/><path d="M12 14v3"/></svg>;
    case 'google':
      return <svg width={17} height={17} viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.9 6.1-15Z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z"/><path fill="#FBBC05" d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.3H5.8a20 20 0 0 0 0 17.8l6.8-5.3Z"/><path fill="#EA4335" d="M24 12c3 0 5.6 1 7.7 3.1l5.8-5.8C34 5.9 29.5 4 24 4A20 20 0 0 0 5.8 15.1l6.8 5.3C14.2 15.6 18.7 12 24 12Z"/></svg>;
    default:
      return null;
  }
}

export default function AuthScreen({
  initialMode = 'login',
  theme = 'dark',
  onSignIn,
  onSignUp,
  onGoogleSignIn,
  onForgotPassword,
  onClearError,
  onSkip,
  verificationPending = false,
  verificationEmail = '',
  verificationMessage,
  statusMessage,
  onResendVerification,
  onContinueAfterVerification,
  onUseDifferentAccount,
  busy = false,
  error,
  termsUrl = '#terms',
  privacyUrl = '#privacy',
  className = '',
}: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [design, setDesign] = useState<AuthDesign>(readSavedDesign);
  const [isDesktop, setIsDesktop] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 861px)').matches);
  const [outgoingArtwork, setOutgoingArtwork] = useState<CSSProperties | null>(null);
  const [transitionDirection, setTransitionDirection] = useState<'forward' | 'backward'>('forward');
  const authRootRef = useRef<HTMLElement | null>(null);
  const transitionTimer = useRef<number | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [localError, setLocalError] = useState('');
  const [localBusy, setLocalBusy] = useState(false);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);

  const isBusy = busy || localBusy;
  const visibleError = error || localError;
  // Green Trail has portrait artwork only, so it remains a phone-only choice.
  // Preserve a phone user's saved choice when the same device is resized to desktop.
  const activeDesign: AuthDesign = isDesktop && design === 'green-trail' ? 'standard' : design;
  const availableDesigns = isDesktop ? DESIGNS.filter((item) => item.id !== 'green-trail') : DESIGNS;
  const savedDesign = Math.max(0, availableDesigns.findIndex((item) => item.id === activeDesign));

  useEffect(() => {
    const media = window.matchMedia('(min-width: 861px)');
    const updateViewport = () => setIsDesktop(media.matches);
    updateViewport();
    media.addEventListener?.('change', updateViewport);
    return () => media.removeEventListener?.('change', updateViewport);
  }, []);

  useEffect(() => () => {
    if (transitionTimer.current !== null) window.clearTimeout(transitionTimer.current);
  }, []);

  useEffect(() => {
    const documentRoot = document.documentElement;
    documentRoot.classList.add('arid-auth-page');
    return () => documentRoot.classList.remove('arid-auth-page');
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(DESIGN_STORAGE_KEY, design);
    } catch {
      // The design picker remains usable when storage is unavailable.
    }
  }, [design]);

  const chooseDesign = (next: AuthDesign) => {
    if (next === activeDesign) return;

    const currentIndex = availableDesigns.findIndex((item) => item.id === activeDesign);
    const nextIndex = availableDesigns.findIndex((item) => item.id === next);
    setTransitionDirection(nextIndex >= currentIndex ? 'forward' : 'backward');

    // Keep the previous frame above the incoming background and fade it away.
    // Reading the computed styles preserves the exact asset URLs emitted by esbuild.
    const root = authRootRef.current;
    if (root) {
      const rootStyle = window.getComputedStyle(root);
      const overlayStyle = window.getComputedStyle(root, '::before');
      const backgroundLayers = [overlayStyle.backgroundImage, rootStyle.backgroundImage]
        .filter((layer) => layer && layer !== 'none');
      setOutgoingArtwork({
        backgroundColor: rootStyle.backgroundColor,
        backgroundImage: backgroundLayers.length ? backgroundLayers.join(', ') : 'none',
        backgroundRepeat: 'no-repeat',
        backgroundPosition: rootStyle.backgroundPosition,
        backgroundSize: backgroundLayers.length > 1 ? '100% 100%, cover' : rootStyle.backgroundSize,
      });
    }

    setDesign(next);
    if (transitionTimer.current !== null) window.clearTimeout(transitionTimer.current);
    transitionTimer.current = window.setTimeout(() => {
      setOutgoingArtwork(null);
      transitionTimer.current = null;
    }, 520);
  };

  const moveDesign = (direction: -1 | 1) => {
    const index = availableDesigns.findIndex((item) => item.id === activeDesign);
    const nextIndex = Math.max(0, Math.min(availableDesigns.length - 1, index + direction));
    chooseDesign(availableDesigns[nextIndex].id);
  };

  const handlePointerDown = (event: PointerEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest('input, button, a, textarea, select, form')) {
      swipeStart.current = null;
      return;
    }
    swipeStart.current = { x: event.clientX, y: event.clientY };
  };

  const handlePointerUp = (event: PointerEvent<HTMLElement>) => {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start) return;
    const deltaX = event.clientX - start.x;
    const deltaY = event.clientY - start.y;
    if (Math.abs(deltaX) < 44 || Math.abs(deltaX) <= Math.abs(deltaY) * 1.25) return;
    moveDesign(deltaX < 0 ? 1 : -1);
  };

  const switchMode = (next: AuthMode) => {
    onClearError?.();
    setMode(next);
    setLocalError('');
    setPassword('');
    setShowPassword(false);
  };

  const runAction = async (action: (() => void | Promise<void>) | undefined, unavailableMessage: string) => {
    setLocalError('');
    if (!action) {
      setLocalError(unavailableMessage);
      return;
    }
    setLocalBusy(true);
    try {
      await action();
    } catch (caught) {
      setLocalError(caught instanceof Error ? caught.message : 'Something went wrong. Please try again.');
    } finally {
      setLocalBusy(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLocalError('');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setLocalError('Enter a valid email address.');
      return;
    }

    if (mode === 'signup') {
      if (!fullName.trim()) {
        setLocalError('Enter your name.');
        return;
      }
      if (password.length < 8) {
        setLocalError('Use at least 8 characters for your password.');
        return;
      }
      if (!acceptedTerms) {
        setLocalError('Please agree to the Terms and Privacy Policy.');
        return;
      }
      await runAction(
        onSignUp ? () => onSignUp({ fullName: fullName.trim(), email: email.trim(), password, role: 'student', acceptedTerms: true }) : undefined,
        'Account creation is not connected yet. Connect the ARID sign-up handler.'
      );
      return;
    }

    if (!password) {
      setLocalError('Enter your email address and password.');
      return;
    }
    await runAction(
      onSignIn ? () => onSignIn({ email: email.trim(), password }) : undefined,
      'Sign-in is not connected yet. Connect the ARID sign-in handler.'
    );
  };

  const handleForgotPassword = () => {
    if (!email.trim()) {
      setLocalError('Enter your email address first.');
      return;
    }
    void runAction(
      onForgotPassword ? () => onForgotPassword(email.trim()) : undefined,
      'Password recovery is not connected yet. Connect the ARID recovery handler.'
    );
  };

  const emailField = (
    <label className="arid-auth-field arid-auth-email-field">
      <span>Email address</span>
      <span className={`arid-auth-input-wrap ${mode === 'login' ? 'is-emphasized' : ''}`}>
        <input
          type="email"
          autoComplete={mode === 'signup' ? 'off' : 'email'}
          autoCapitalize="none"
          spellCheck={false}
          data-lpignore={mode === 'signup' ? 'true' : undefined}
          data-1p-ignore={mode === 'signup' ? 'true' : undefined}
          placeholder="name@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
        <span className="arid-auth-reference-icon" aria-hidden="true"><Icon name="user" size={19} /></span>
      </span>
    </label>
  );

  const passwordField = (
    <label className="arid-auth-field arid-auth-password-field">
      <span>Password</span>
      <span className={`arid-auth-input-wrap ${mode === 'signup' ? 'is-emphasized' : ''}`}>
        <input
          type={showPassword ? 'text' : 'password'}
          autoComplete={mode === 'signup' ? 'off' : 'current-password'}
          autoCapitalize="none"
          spellCheck={false}
          data-lpignore={mode === 'signup' ? 'true' : undefined}
          data-1p-ignore={mode === 'signup' ? 'true' : undefined}
          placeholder={mode === 'signup' ? '••••••••' : 'Enter your password'}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          minLength={mode === 'signup' ? 8 : undefined}
          required
        />
        <button
          className="arid-auth-show-password"
          type="button"
          onClick={() => setShowPassword((value) => !value)}
          aria-label={showPassword ? 'Hide password' : 'Show password'}
          aria-pressed={showPassword}
          title={showPassword ? 'Hide password' : 'Show password'}
        >
          <Icon name={showPassword ? 'eyeOff' : 'eye'} size={20} />
        </button>
      </span>
    </label>
  );

  const standardFormContent = (
    <>
      <header className="arid-auth-heading">
        <h1>{mode === 'login' ? 'Sign in' : 'Create account'}</h1>
      </header>

      {mode === 'signup' && (
        <label className="arid-auth-field arid-auth-name-field">
          <span>Name</span>
          <span className="arid-auth-input-wrap">
            <input type="text" autoComplete="off" autoCapitalize="words" spellCheck={false} data-lpignore="true" data-1p-ignore="true" placeholder="Your name" value={fullName} onChange={(event) => setFullName(event.target.value)} required />
          </span>
        </label>
      )}

      {emailField}
      {passwordField}

      {mode === 'login' ? (
        <div className="arid-auth-forgot-row">
          <button type="button" className="arid-auth-text-link" onClick={handleForgotPassword}>Forgot password?</button>
        </div>
      ) : (
        <>
          <p className="arid-auth-password-help">At least 8 characters.</p>
          <label className="arid-auth-terms">
            <input type="checkbox" checked={acceptedTerms} onChange={(event) => setAcceptedTerms(event.target.checked)} />
            <span className="arid-auth-checkbox"><Icon name="check" size={14} /></span>
            <span>I agree to the <a href={termsUrl}>Terms</a> and <a href={privacyUrl}>Privacy Policy</a></span>
          </label>
        </>
      )}

      <button className="arid-auth-primary" type="submit" disabled={isBusy}>
        {isBusy ? (mode === 'login' ? 'Signing in…' : 'Creating account…') : (mode === 'login' ? 'Sign in' : 'Create account')}
      </button>

      <div className="arid-auth-provider" aria-label="Other sign-in options">
        <button
          className="arid-auth-google"
          type="button"
          disabled={isBusy}
          aria-label="Continue with Google"
          title="Continue with Google"
          onClick={() => void runAction(onGoogleSignIn, 'Google sign-in is not connected yet.')}
        >
          <Icon name="google" size={22} />
        </button>
      </div>
      <p className="arid-auth-switch-copy">
        {mode === 'login' ? (
          <>New to ARID? <button type="button" className="arid-auth-text-link" onClick={() => switchMode('signup')}>Create an account</button></>
        ) : (
          <>Have an account? <button type="button" className="arid-auth-text-link" onClick={() => switchMode('login')}>Sign in</button></>
        )}
      </p>
      {statusMessage && <p className="arid-auth-verification-message" role="status">{statusMessage}</p>}
      {visibleError && <p className="arid-auth-error" role="alert">{visibleError}</p>}
    </>
  );

  const standardBrand = (
    <div className="arid-auth-brand" aria-label="ARID">
      <Icon name="pin" size={19} />
      <strong>ARID</strong>
    </div>
  );

  return (
    <main
      ref={authRootRef}
      className={`arid-auth-root theme-${theme} design-${activeDesign} mode-${mode} ${className}`}
      data-design={activeDesign}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => { swipeStart.current = null; }}
    >
      {outgoingArtwork && <div className={`arid-auth-art-transition is-${transitionDirection}`} aria-hidden="true" style={outgoingArtwork} />}
      <header className="arid-auth-topbar">
        {standardBrand}
        <div className="arid-auth-top-actions">
          <button type="button" className="arid-auth-top-link" onClick={onSkip}>Continue as guest</button>
        </div>
      </header>


      <section className={`arid-auth-content arid-auth-content--${mode}`} aria-label="ARID account access">
        {verificationPending ? (
          <div className="arid-auth-verification" role="group" aria-labelledby="arid-auth-verification-title">
            <span className="arid-auth-verification-icon"><Icon name="check" size={26}/></span>
            <header className="arid-auth-heading">
              <h1 id="arid-auth-verification-title">Verify your email</h1>
              <p>We sent a verification link to <strong>{verificationEmail || 'your email address'}</strong>. Open that message, confirm your address, then return here.</p>
            </header>
            {verificationMessage && <p className="arid-auth-verification-message" role="status">{verificationMessage}</p>}
            {visibleError && <p className="arid-auth-error" role="alert">{visibleError}</p>}
            <button className="arid-auth-primary" type="button" disabled={isBusy} onClick={() => void runAction(onContinueAfterVerification, 'Email verification is not connected yet.')}>{isBusy ? 'Checking…' : "I've verified my email"}</button>
            <button className="arid-auth-secondary" type="button" disabled={isBusy} onClick={() => void runAction(onResendVerification, 'Verification email is not connected yet.')}>Resend verification email</button>
            <button className="arid-auth-text-link" type="button" disabled={isBusy} onClick={() => void runAction(onUseDifferentAccount, 'Account switching is not available right now.')}>Use a different account</button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} autoComplete={mode === 'signup' ? 'off' : 'on'} noValidate>
            {standardFormContent}
          </form>
        )}
        <nav className="arid-auth-design-picker" aria-label="Authentication design">
          {availableDesigns.map((item, index) => (
            <button
              key={item.id}
              type="button"
              className={`arid-auth-design-dot ${activeDesign === item.id ? 'is-active' : ''}`}
              aria-label={`Use ${item.label} design`}
              aria-pressed={activeDesign === item.id}
              title={item.label}
              onClick={() => chooseDesign(item.id)}
            >
              <span />
              <span className="arid-auth-design-number">{index + 1}</span>
            </button>
          ))}
          <span className="arid-auth-design-position" aria-live="polite">{savedDesign + 1}/{availableDesigns.length}</span>
        </nav>
      </section>
    </main>
  );
}
