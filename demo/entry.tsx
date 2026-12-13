import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MapHomeScreen } from '../src/screens/MapHomeScreen';
import AuthScreen, { type AuthTheme } from '../src/screens/auth/AuthScreen';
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
  try {
    return window.sessionStorage.getItem(AUTH_SKIP_KEY) === '1';
  } catch {
    return false;
  }
}

function wasIntroSeen(): boolean {
  try {
    return window.sessionStorage.getItem(INTRO_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

function PublicApp() {
  const [showIntro, setShowIntro] = useState(() => !wasIntroSeen() && !wasSkippedThisSession());
  const [showAuth, setShowAuth] = useState(() => !wasSkippedThisSession());
  const [authTheme] = useState<AuthTheme>(readAuthTheme);

  const finishIntro = () => {
    try {
      window.sessionStorage.setItem(INTRO_SEEN_KEY, '1');
    } catch {
      // Intro completion must never block sign-in.
    }
    setShowIntro(false);
  };

  const continueAsVisitor = () => {
    try {
      window.sessionStorage.setItem(AUTH_SKIP_KEY, '1');
    } catch {
      // The map must remain available even when storage is blocked.
    }
    setShowAuth(false);
  };

  if (showIntro) return <AuthIntro onComplete={finishIntro} />;

  if (showAuth) {
    return <AuthScreen initialMode="login" theme={authTheme} onSkip={continueAsVisitor} />;
  }

  return <MapHomeScreen />;
}

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Could not find the #root element.');

// The public entry includes authentication UI and visitor access; the admin
// application remains a separate bundle protected by Cloudflare Access.
createRoot(rootElement).render(<PublicApp />);
