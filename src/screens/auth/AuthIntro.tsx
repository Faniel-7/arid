import React, { useEffect, useRef, useState } from 'react';
import './AuthIntro.css';

export interface AuthIntroProps {
  onComplete: () => void;
}

/** A short ARID-branded logo reveal shown once per tab session before sign-in. */
export default function AuthIntro({ onComplete }: AuthIntroProps) {
  const [leaving, setLeaving] = useState(false);
  const completed = useRef(false);
  const timers = useRef<number[]>([]);

  const finish = () => {
    if (completed.current) return;
    completed.current = true;
    setLeaving(true);
    timers.current.push(window.setTimeout(onComplete, 420));
  };

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    timers.current.push(window.setTimeout(finish, reduced ? 900 : 3260));
    return () => timers.current.forEach((timer) => window.clearTimeout(timer));
  }, []);

  return (
    <main className={`arid-intro ${leaving ? 'is-leaving' : ''}`} aria-label="ARID introduction">
      <div className="arid-intro-glow" aria-hidden="true" />
      <button className="arid-intro-skip" type="button" onClick={finish}>Skip intro</button>

      <section className="arid-intro-center" aria-label="ARID Endayesus Campus Guide">
        <svg className="arid-intro-route" viewBox="0 0 340 150" role="presentation" aria-hidden="true">
          <path className="arid-intro-route-track" d="M18 117 C62 117 67 51 116 51 S178 118 224 79 S274 31 314 33" />
          <circle className="arid-intro-route-origin" cx="18" cy="117" r="5" />
          <g transform="translate(314 33)">
            <g className="arid-intro-destination">
              <path d="M0 -22 C-12 -22 -20 -13 -20 -2 C-20 13 0 31 0 31 S20 13 20 -2 C20 -13 12 -22 0 -22Z" />
              <circle cx="0" cy="-2" r="6" />
            </g>
          </g>
        </svg>

        <div className="arid-intro-wordmark" aria-label="ARID">
          <span>A</span><span>R</span><span>I</span><span>D</span>
        </div>
        <p className="arid-intro-subtitle">ENDAYESUS CAMPUS GUIDE</p>
      </section>

      <aside className="arid-intro-dora" role="status" aria-live="polite">
        <span className="arid-intro-dora-pin" aria-hidden="true">⌖</span>
        <span>Wanna go somewhere? You should've seen Dora — you wouldn't be lost.</span>
      </aside>

      <div className="arid-intro-bottom" aria-hidden="true">
        <span />
      </div>
    </main>
  );
}
