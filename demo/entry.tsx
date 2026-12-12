import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MapHomeScreen } from '../src/screens/MapHomeScreen';
import AuthScreen, { type AuthTheme } from '../src/screens/auth/AuthScreen';
import '../src/styles/arid.css';

const AUTH_SKIP_KEY = 'arid.auth.skip-intro.v1';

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

function PublicApp() {
  const [showAuth, setShowAuth] = useState(() => !wasSkippedThisSession());
  const [authTheme] = useState<AuthTheme>(readAuthTheme);

  const continueAsVisitor = () => {
    try {
      window.sessionStorage.setItem(AUTH_SKIP_KEY, '1');
    } catch {
      // The map must remain available even when storage is blocked.
    }
    setShowAuth(false);
  };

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
