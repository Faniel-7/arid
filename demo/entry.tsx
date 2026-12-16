import React, { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { firebaseAuth } from '../src/lib/firebase';
import { getMemberSession } from '../src/lib/arid-api';
import { MapHomeScreen, type PublicMemberAccount } from '../src/screens/MapHomeScreen';
import AuthScreen, { type AuthMode, type AuthTheme, type SignInInput, type SignUpInput } from '../src/screens/auth/AuthScreen';
import AuthIntro from '../src/screens/auth/AuthIntro';
import '../src/styles/arid.css';

const AUTH_SKIP_KEY = 'arid.auth.skip-intro.v1';
const INTRO_SEEN_KEY = 'arid.auth.brand-intro-seen.v1';

function readAuthTheme(): AuthTheme {
  try {
    const preference = window.localStorage.getItem('arid.theme-preference.v1');
    if (preference === 'dark' || preference === 'light') return preference;
  } catch {
    // Local storage can be unavailable in private browsing.
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function wasSkippedThisSession(): boolean {
  try { return window.sessionStorage.getItem(AUTH_SKIP_KEY) === '1'; }
  catch { return false; }
}

function wasIntroSeen(): boolean {
  try { return window.sessionStorage.getItem(INTRO_SEEN_KEY) === '1'; }
  catch { return false; }
}

function authErrorMessage(error: unknown): string {
  const code = error && typeof error === 'object' && 'code' in error
    ? String((error as { code?: unknown }).code ?? '') : '';
  const known: Record<string, string> = {
    'auth/invalid-credential': 'The email address or password is incorrect.',
    'auth/user-not-found': 'The email address or password is incorrect.',
    'auth/wrong-password': 'The email address or password is incorrect.',
    'auth/email-already-in-use': 'An account already exists for this email. Sign in instead.',
    'auth/weak-password': 'Choose a stronger password with at least 8 characters.',
    'auth/too-many-requests': 'Too many attempts. Please wait and try again later.',
    'auth/network-request-failed': 'The request could not reach Firebase. Check your connection and try again.',
    'auth/operation-not-allowed': 'This sign-in method is not enabled for ARID yet.',
    'auth/popup-blocked': 'Your browser blocked the Google sign-in window. Allow pop-ups and try again.',
    'auth/popup-closed-by-user': 'Google sign-in was closed before it finished.',
  };
  return known[code] ?? (error instanceof Error ? error.message : 'Something went wrong. Please try again.');
}

function PublicApp() {
  const contributorReturn = new URLSearchParams(window.location.search).get('openSuggestPlace') === '1';
  const [showIntro, setShowIntro] = useState(false);
  const [showAuth, setShowAuth] = useState(() => !contributorReturn && !wasSkippedThisSession());
  const [authReady, setAuthReady] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [authTheme] = useState<AuthTheme>(readAuthTheme);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [verificationPending, setVerificationPending] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState('');
  const [verificationMessage, setVerificationMessage] = useState('');
  const [member, setMember] = useState<PublicMemberAccount | null>(null);

  const activateVerifiedMember = useCallback(async (user: User) => {
    await user.reload();
    if (!user.emailVerified) {
      setVerificationPending(true);
      setVerificationEmail(user.email ?? '');
      setVerificationMessage('Your account is created. Verify your email before using signed-in contribution features.');
      setShowAuth(true);
      return false;
    }
    await user.getIdToken(true);
    const response = await getMemberSession();
    setMember({ id: response.member.id, email: response.member.email, displayName: response.member.displayName });
    setVerificationPending(false);
    setVerificationMessage('');
    setAuthError('');
    setShowAuth(false);
    try { window.sessionStorage.removeItem(AUTH_SKIP_KEY); } catch { /* Optional session preference. */ }
    return true;
  }, []);

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(firebaseAuth, (user) => {
      void (async () => {
        if (!user) {
          if (!active) return;
          setMember(null);
          setVerificationPending(false);
          setShowIntro(!contributorReturn && !wasIntroSeen() && !wasSkippedThisSession() && window.matchMedia('(max-width: 860px)').matches);
          setShowAuth(!contributorReturn && !wasSkippedThisSession());
          setAuthReady(true);
          return;
        }
        try {
          await user.reload();
          if (!active) return;
          if (!user.emailVerified) {
            setShowIntro(false);
            setVerificationPending(true);
            setVerificationEmail(user.email ?? '');
            setVerificationMessage('Check your inbox, verify your email, then return to ARID.');
            setShowAuth(true);
            setAuthReady(true);
            return;
          }
          const response = await getMemberSession();
          if (!active) return;
          setShowIntro(false);
          setMember({ id: response.member.id, email: response.member.email, displayName: response.member.displayName });
          setVerificationPending(false);
          setAuthError('');
          setShowAuth(false);
          try { window.sessionStorage.removeItem(AUTH_SKIP_KEY); } catch { /* Optional session preference. */ }
        } catch (error) {
          if (!active) return;
          setMember(null);
          setAuthError(authErrorMessage(error));
          setShowAuth(true);
        } finally {
          if (active) setAuthReady(true);
        }
      })();
    });
    return () => { active = false; unsubscribe(); };
  }, []);

  const finishIntro = () => {
    try { window.sessionStorage.setItem(INTRO_SEEN_KEY, '1'); }
    catch { /* Intro completion must never block sign-in. */ }
    setShowIntro(false);
  };

  const continueAsVisitor = async () => {
    try { window.sessionStorage.setItem(AUTH_SKIP_KEY, '1'); }
    catch { /* The map must remain available even when storage is blocked. */ }
    await signOut(firebaseAuth).catch(() => undefined);
    setMember(null);
    setVerificationPending(false);
    setAuthError('');
    setShowAuth(false);
  };

  const openSignIn = (returnToSuggestion = false) => {
    setAuthMode('login');
    setAuthError('');
    if (returnToSuggestion) {
      const url = new URL(window.location.href);
      url.searchParams.set('openSuggestPlace', '1');
      window.history.replaceState({}, '', url.toString());
    }
    setShowAuth(true);
  };

  const handleSignUp = async ({ fullName, email, password }: SignUpInput) => {
    setAuthBusy(true); setAuthError('');
    try {
      const credential = await createUserWithEmailAndPassword(firebaseAuth, email, password);
      await updateProfile(credential.user, { displayName: fullName });
      await sendEmailVerification(credential.user);
      setVerificationPending(true);
      setVerificationEmail(email);
      setVerificationMessage(`A verification link was sent to ${email}. Check your inbox and spam folder.`);
    } catch (error) {
      setAuthError(authErrorMessage(error));
      throw error;
    } finally { setAuthBusy(false); }
  };

  const handleSignIn = async ({ email, password }: SignInInput) => {
    setAuthBusy(true); setAuthError('');
    try {
      const credential = await signInWithEmailAndPassword(firebaseAuth, email, password);
      await credential.user.reload();
      if (!credential.user.emailVerified) {
        await sendEmailVerification(credential.user).catch(() => undefined);
        setVerificationPending(true);
        setVerificationEmail(email);
        setVerificationMessage(`Your email is not verified yet. We sent another verification link to ${email}.`);
        return;
      }
      await activateVerifiedMember(credential.user);
    } catch (error) {
      setAuthError(authErrorMessage(error));
      throw error;
    } finally { setAuthBusy(false); }
  };

  const handleGoogleSignIn = async () => {
    setAuthBusy(true); setAuthError('');
    try {
      const credential = await signInWithPopup(firebaseAuth, new GoogleAuthProvider());
      await activateVerifiedMember(credential.user);
    } catch (error) {
      setAuthError(authErrorMessage(error));
      throw error;
    } finally { setAuthBusy(false); }
  };

  const handleForgotPassword = async (email: string) => {
    setAuthBusy(true); setAuthError('');
    try {
      await sendPasswordResetEmail(firebaseAuth, email);
      setAuthError('');
      setVerificationMessage(`If an account exists for ${email}, Firebase has sent a password-reset email.`);
    } catch (error) {
      setAuthError(authErrorMessage(error));
      throw error;
    } finally { setAuthBusy(false); }
  };

  const resendVerification = async () => {
    const user = firebaseAuth.currentUser;
    if (!user) throw new Error('Your sign-in session has ended. Please sign in again.');
    setAuthBusy(true); setAuthError('');
    try {
      await sendEmailVerification(user);
      setVerificationMessage(`A new verification link was sent to ${user.email ?? verificationEmail}.`);
    } catch (error) {
      setAuthError(authErrorMessage(error));
      throw error;
    } finally { setAuthBusy(false); }
  };

  const continueAfterVerification = async () => {
    const user = firebaseAuth.currentUser;
    if (!user) throw new Error('Your sign-in session has ended. Please sign in again.');
    setAuthBusy(true); setAuthError('');
    try {
      const activated = await activateVerifiedMember(user);
      if (!activated) setAuthError('Firebase has not confirmed your email verification yet. Open the link in your email, then try again.');
    } catch (error) {
      setAuthError(authErrorMessage(error));
      throw error;
    } finally { setAuthBusy(false); }
  };

  const useDifferentAccount = async () => {
    await signOut(firebaseAuth);
    setVerificationPending(false);
    setVerificationMessage('');
    setAuthError('');
    setAuthMode('login');
    setShowAuth(true);
  };

  const signOutMember = async () => {
    await signOut(firebaseAuth);
    setMember(null);
    setAuthMode('login');
    setShowAuth(true);
  };

  if (!authReady) return <main className="arid-startup-screen" aria-live="polite"><span className="arid-startup-mark">ARID</span><span>Preparing your campus guide…</span></main>;

  if (showIntro) return <AuthIntro onComplete={finishIntro} />;

  if (showAuth || verificationPending) {
    return <AuthScreen
      initialMode={authMode}
      theme={authTheme}
      onSignIn={handleSignIn}
      onSignUp={handleSignUp}
      onGoogleSignIn={handleGoogleSignIn}
      onForgotPassword={handleForgotPassword}
      onClearError={() => setAuthError('')}
      onSkip={() => { void continueAsVisitor(); }}
      verificationPending={verificationPending}
      verificationEmail={verificationEmail}
      verificationMessage={verificationMessage}
      statusMessage={verificationMessage}
      onResendVerification={resendVerification}
      onContinueAfterVerification={continueAfterVerification}
      onUseDifferentAccount={useDifferentAccount}
      busy={authBusy}
      error={authError}
    />;
  }

  return <MapHomeScreen member={member} onSignIn={openSignIn} onSignOut={signOutMember} />;
}

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Could not find the #root element.');

// The public application uses Firebase for signed-in student accounts and
// keeps map browsing available to guests. Administrator roles remain in D1.
createRoot(rootElement).render(<PublicApp />);
