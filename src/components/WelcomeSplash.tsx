import React, { useEffect, useState } from 'react';

const HERO_WORDS = ['Smart', 'Loyalty', 'Management', 'System'];
const TYPEWRITER_PHRASES = [
  'Automate point earnings with real-time transactional integrity.',
  'Empower customers with instant reward redemptions & digital codes.',
  'Track Bronze, Silver, Gold & Platinum tiers with live analytics.',
  'Create your member wallet or sign in to manage loyalty rewards.',
];

interface WelcomeSplashProps {
  onSignIn: () => void;
  onCreateAccount: () => void;
}

export function WelcomeSplash({ onSignIn, onCreateAccount }: WelcomeSplashProps) {
  const [subtitle, setSubtitle] = useState('');

  useEffect(() => {
    let phraseIdx = 0;
    let charIdx = 0;
    let deleting = false;

    const timer = window.setInterval(() => {
      const currentPhrase = TYPEWRITER_PHRASES[phraseIdx];
      if (!deleting) {
        charIdx++;
        if (charIdx >= currentPhrase.length) {
          deleting = true;
        }
      } else {
        charIdx--;
        if (charIdx <= 0) {
          deleting = false;
          phraseIdx = (phraseIdx + 1) % TYPEWRITER_PHRASES.length;
        }
      }
      setSubtitle(currentPhrase.slice(0, Math.max(0, charIdx)));
    }, 45);

    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="fixed inset-0 z-50 hero-bg-mesh flex items-center justify-center p-6 text-white">
      <div className="w-full max-w-3xl text-center space-y-6">
        <p className="text-xs font-semibold tracking-wider text-emerald-300">
          Customer Retention &amp; Rewards Platform
        </p>

        <div className="space-y-3">
          <h1 className="mx-auto max-w-2xl text-3xl font-extrabold tracking-tight leading-tight sm:text-5xl text-balance">
            {HERO_WORDS.map((word, wIdx) => (
              <span
                key={word}
                className={`inline-block mr-3 ${wIdx >= 2 ? 'text-emerald-400' : 'text-white'}`}
              >
                {word.split('').map((ch, cIdx) => (
                  <span key={`${wIdx}-${cIdx}`} className="interactive-letter">
                    {ch}
                  </span>
                ))}
              </span>
            ))}
          </h1>
          <div className="flex min-h-[28px] items-center justify-center text-sm font-medium text-indigo-200 sm:text-base">
            <span>{subtitle}</span>
            <span className="cursor-caret" aria-hidden="true" />
          </div>
        </div>

        <div className="mx-auto grid max-w-xl grid-cols-3 gap-3 pt-2">
          <div className="rounded-xl border border-white/15 bg-white/5 p-4">
            <div className="text-xl font-bold text-indigo-300 sm:text-2xl">4 Tiers</div>
            <div className="mt-1 text-xs text-slate-300">Bronze to Platinum</div>
          </div>
          <div className="rounded-xl border border-white/15 bg-white/5 p-4">
            <div className="text-xl font-bold text-emerald-300 sm:text-2xl">Fast Codes</div>
            <div className="mt-1 text-xs text-slate-300">Verified Redemptions</div>
          </div>
          <div className="rounded-xl border border-white/15 bg-white/5 p-4">
            <div className="text-xl font-bold text-amber-300 sm:text-2xl">Live KPIs</div>
            <div className="mt-1 text-xs text-slate-300">Real-Time Analytics</div>
          </div>
        </div>

        <div className="flex flex-col items-center justify-center gap-3 pt-3 sm:flex-row">
          <button
            type="button"
            onClick={onSignIn}
            className="whitespace-nowrap shrink-0 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-lg hover:bg-indigo-500 transition-colors"
          >
            Sign In to Portal
          </button>
          <button
            type="button"
            onClick={onCreateAccount}
            className="whitespace-nowrap shrink-0 rounded-xl border border-white/20 bg-white/10 px-6 py-3 text-sm font-semibold text-white hover:bg-white/15 transition-colors"
          >
            Create Member Account
          </button>
        </div>
      </div>
    </div>
  );
}
