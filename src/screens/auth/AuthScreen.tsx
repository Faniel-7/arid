import React, { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import './AuthScreen.css';

export type AuthMode = 'login' | 'signup';
export type AuthTheme = 'dark' | 'light';
export type AuthRole = 'student' | 'staff' | 'visitor';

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
  /** Use the same light/dark appearance setting as the rest of ARID. */
  theme?: AuthTheme;
  onSignIn?: (input: SignInInput) => void | Promise<void>;
  onSignUp?: (input: SignUpInput) => void | Promise<void>;
  onGoogleSignIn?: () => void | Promise<void>;
  onForgotPassword?: (email: string) => void | Promise<void>;
  onSkip?: () => void;
  /** Set while a parent authentication request is in progress. */
  busy?: boolean;
  /** Server-side authentication error supplied by the parent. */
  error?: string | null;
  termsUrl?: string;
  privacyUrl?: string;
  className?: string;
}

type IconName = 'pin' | 'user' | 'mail' | 'lock' | 'eye' | 'eyeOff' | 'check' | 'google';

function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  };

  switch (name) {
    case 'pin':
      return <svg {...common}><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>;
    case 'user':
      return <svg {...common}><circle cx="12" cy="8" r="3.5"/><path d="M4.5 21a7.5 7.5 0 0 1 15 0"/></svg>;
    case 'mail':
      return <svg {...common}><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></svg>;
    case 'lock':
      return <svg {...common}><rect x="4.5" y="10" width="15" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><path d="M12 14v3"/></svg>;
    case 'eye':
      return <svg {...common}><path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.5"/></svg>;
    case 'eyeOff':
      return <svg {...common}><path d="m3 3 18 18"/><path d="M10.6 6.2A10 10 0 0 1 12 6c6.1 0 9.5 6 9.5 6a16 16 0 0 1-3.1 3.7M6.2 6.3C3.8 8 2.5 12 2.5 12s3.4 6 9.5 6a9 9 0 0 0 2.5-.4"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>;
    case 'check':
      return <svg {...common}><path d="m5 12 4.2 4.2L19 6.5"/></svg>;
    case 'google':
      return <svg width={17} height={17} viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.9 6.1-15Z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z"/><path fill="#FBBC05" d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.3H5.8a20 20 0 0 0 0 17.8l6.8-5.3Z"/><path fill="#EA4335" d="M24 12c3 0 5.6 1 7.7 3.1l5.8-5.8C34 5.9 29.5 4 24 4A20 20 0 0 0 5.8 15.1l6.8 5.3C14.2 15.6 18.7 12 24 12Z"/></svg>;
    default:
      return null;
  }
}

function passwordScore(value: string): number {
  if (!value) return 0;
  let score = 0;
  if (value.length >= 8) score += 1;
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score += 1;
  if (/\d/.test(value)) score += 1;
  if (/[^A-Za-z0-9]/.test(value)) score += 1;
  return score;
}

export default function AuthScreen({
  initialMode = 'login',
  theme = 'dark',
  onSignIn,
  onSignUp,
  onGoogleSignIn,
  onForgotPassword,
  onSkip,
  busy = false,
  error,
  termsUrl = '#terms',
  privacyUrl = '#privacy',
  className = '',
}: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [role, setRole] = useState<AuthRole>('student');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [localError, setLocalError] = useState('');
  const [localBusy, setLocalBusy] = useState(false);

  const score = useMemo(() => passwordScore(password), [password]);
  const isBusy = busy || localBusy;
  const visibleError = error || localError;

  const switchMode = (next: AuthMode) => {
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

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setLocalError('Enter a valid university email address.');

    if (mode === 'signup') {
      if (!fullName.trim()) return setLocalError('Enter your full name.');
      if (password.length < 8) return setLocalError('Use at least 8 characters for your password.');
      if (!acceptedTerms) return setLocalError('Please agree to the Terms and Privacy Policy.');
      await runAction(
        onSignUp ? () => onSignUp({ fullName: fullName.trim(), email: email.trim(), password, role, acceptedTerms: true }) : undefined,
        'Account creation is not connected yet. Connect the ARID sign-up handler.'
      );
      return;
    }

    if (!email.trim() || !password) return setLocalError('Enter your university email and password.');
    await runAction(
      onSignIn ? () => onSignIn({ email: email.trim(), password }) : undefined,
      'Sign-in is not connected yet. Connect the ARID sign-in handler.'
    );
  };

  const handleForgotPassword = () => {
    if (!email.trim()) {
      setLocalError('Enter your university email first.');
      return;
    }
    void runAction(
      onForgotPassword ? () => onForgotPassword(email.trim()) : undefined,
      'Password recovery is not connected yet. Connect the ARID recovery handler.'
    );
  };

  const brand = (
    <div className="arid-auth-brand" aria-label="ARID Endayesus Campus">
      <strong>ARID</strong>
      <span>Endayesus Campus</span>
    </div>
  );

  const emailField = (
    <label className="arid-auth-field">
      <span>University email</span>
      <span className="arid-auth-input-wrap">
        <Icon name="mail" />
        <input
          type="email"
          autoComplete="email"
          placeholder="name@[university.edu]"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </span>
    </label>
  );

  const passwordField = (
    <label className="arid-auth-field">
      <span>Password</span>
      <span className="arid-auth-input-wrap">
        <Icon name="lock" />
        <input
          type={showPassword ? 'text' : 'password'}
          autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
          placeholder={mode === 'signup' ? 'Create a password' : 'Enter your password'}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          minLength={mode === 'signup' ? 8 : undefined}
          required
        />
        <button
          className="arid-auth-icon-button"
          type="button"
          onClick={() => setShowPassword((value) => !value)}
          aria-label={showPassword ? 'Hide password' : 'Show password'}
          aria-pressed={showPassword}
        >
          <Icon name={showPassword ? 'eyeOff' : 'eye'} />
        </button>
      </span>
    </label>
  );

  const formContent = (
    <>
      {mode === 'login' ? (
        <>
          <header className="arid-auth-heading">
            <h1>Welcome back</h1>
            <p>Sign in to sync your saved places.</p>
          </header>
          {emailField}
          {passwordField}
          <div className="arid-auth-forgot-row">
            <button type="button" className="arid-auth-text-link" onClick={handleForgotPassword}>Forgot password?</button>
          </div>
          <button className="arid-auth-primary" type="submit" disabled={isBusy}>
            {isBusy ? 'Signing in…' : 'Sign in'}
          </button>
          <div className="arid-auth-divider"><span />or<span /></div>
          <button
            className="arid-auth-google"
            type="button"
            disabled={isBusy}
            onClick={() => void runAction(onGoogleSignIn, 'Google sign-in is not connected yet.')}
          >
            <Icon name="google" />
            Continue with Google
          </button>
          <p className="arid-auth-switch-copy">New here? <button type="button" className="arid-auth-text-link" onClick={() => switchMode('signup')}>Create account</button></p>
        </>
      ) : (
        <>
          <header className="arid-auth-heading arid-auth-heading--signup">
            <h1>Create your account</h1>
          </header>
          <div className="arid-auth-role-tabs" role="group" aria-label="Account type">
            {(['student', 'staff', 'visitor'] as const).map((item) => (
              <button key={item} type="button" className={role === item ? 'is-active' : ''} onClick={() => setRole(item)}>
                {item[0].toUpperCase() + item.slice(1)}
              </button>
            ))}
          </div>
          <label className="arid-auth-field">
            <span>Full name</span>
            <span className="arid-auth-input-wrap">
              <Icon name="user" />
              <input type="text" autoComplete="name" placeholder="Your name" value={fullName} onChange={(event) => setFullName(event.target.value)} required />
            </span>
          </label>
          {emailField}
          {passwordField}
          <div className="arid-auth-strength" aria-label={`Password strength ${score} of 4`}>
            {Array.from({ length: 4 }).map((_, index) => <span key={index} className={index < score ? 'is-filled' : ''} />)}
          </div>
          <p className="arid-auth-strength-copy">{score === 0 ? 'Good. Add a symbol to make it stronger.' : score <= 1 ? 'Add uppercase letters, numbers or symbols.' : score <= 3 ? 'Good. Add a symbol to make it stronger.' : 'Strong password.'}</p>
          <label className="arid-auth-terms">
            <input type="checkbox" checked={acceptedTerms} onChange={(event) => setAcceptedTerms(event.target.checked)} />
            <span className="arid-auth-checkbox"><Icon name="check" size={14} /></span>
            <span>I agree to the <a href={termsUrl}>Terms</a> and <a href={privacyUrl}>Privacy Policy</a>.</span>
          </label>
          <button className="arid-auth-primary" type="submit" disabled={isBusy}>
            {isBusy ? 'Creating account…' : 'Create account'}
          </button>
          <p className="arid-auth-switch-copy">Already have an account? <button type="button" className="arid-auth-text-link" onClick={() => switchMode('login')}>Sign in</button></p>
        </>
      )}
      {visibleError && <p className="arid-auth-error" role="alert">{visibleError}</p>}
    </>
  );

  return (
    <main className={`arid-auth-root theme-${theme} mode-${mode} ${className}`}>
      <section className="arid-auth-desktop" aria-label="ARID authentication">
        <div className="arid-auth-visual" />
        <section className="arid-auth-panel">
          <button type="button" className="arid-auth-skip" onClick={onSkip}>Skip for now</button>
          <div className={`arid-auth-form arid-auth-form--${mode}`}>
            <form onSubmit={handleSubmit} noValidate>
              {formContent}
            </form>
          </div>
        </section>
      </section>

      <section className="arid-auth-mobile" aria-label="ARID authentication">
        <header className="arid-auth-mobile-map">
          <div className="arid-auth-mobile-topbar">
            {brand}
            <div className="arid-auth-mobile-pin" aria-label="Endayesus campus"><Icon name="pin" size={22} /></div>
            {mode === 'signup' ? (
              <button type="button" className="arid-auth-mobile-top-action" onClick={() => switchMode('login')}>Sign in</button>
            ) : (
              <button type="button" className="arid-auth-mobile-top-action" onClick={onSkip}>Skip for now</button>
            )}
          </div>
          <div className="arid-auth-map-block arid-auth-map-block--one" />
          <div className="arid-auth-map-block arid-auth-map-block--two" />
          <div className="arid-auth-map-block arid-auth-map-block--three" />
        </header>
        <section className="arid-auth-mobile-card">
          <form onSubmit={handleSubmit} noValidate>
            {formContent}
          </form>
        </section>
      </section>
    </main>
  );
}
