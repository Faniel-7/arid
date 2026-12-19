import React, { useEffect, useRef, useState } from 'react';
import introVideoUrl from './assets/arid-mobile-intro.webm';
import './AuthIntro.css';

export interface AuthIntroProps {
  onComplete: () => void;
}

/** Plays the approved 15-second ARID intro on phones only. Desktop skips it. */
export default function AuthIntro({ onComplete }: AuthIntroProps) {
  const [leaving, setLeaving] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const completed = useRef(false);
  const fallbackTimer = useRef<number | null>(null);
  const exitTimer = useRef<number | null>(null);

  const finish = () => {
    if (completed.current) return;
    completed.current = true;
    if (fallbackTimer.current !== null) window.clearTimeout(fallbackTimer.current);
    setLeaving(true);
    exitTimer.current = window.setTimeout(onComplete, 260);
  };

  useEffect(() => {
    const phone = window.matchMedia('(max-width: 860px)').matches;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (!phone || reducedMotion) {
      finish();
      return;
    }

    // Muted + playsInline enables inline autoplay on mobile browsers. A fallback
    // timer prevents a blocked media decode from trapping visitors on the intro.
    fallbackTimer.current = window.setTimeout(finish, 16_000);
    const video = videoRef.current;
    if (video) {
      video.currentTime = 0;
      void video.play().catch(() => {
        // Keep the skip control available; fallback advances after the video duration.
      });
    }

    return () => {
      if (fallbackTimer.current !== null) window.clearTimeout(fallbackTimer.current);
      if (exitTimer.current !== null) window.clearTimeout(exitTimer.current);
    };
  }, []);

  return (
    <main className={`arid-intro arid-intro--video${leaving ? ' is-leaving' : ''}`} aria-label="ARID introduction">
      <video
        ref={videoRef}
        className="arid-intro-video"
        src={introVideoUrl}
        autoPlay
        muted
        playsInline
        preload="auto"
        aria-label="ARID Campus Guide introduction"
        onEnded={finish}
      />
      <button className="arid-intro-skip" type="button" onClick={finish}>Skip intro</button>
    </main>
  );
}
