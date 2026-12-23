import { useEffect, useState } from 'react';
import type { Language } from '../types.ts';
import { GeometricBackdrop } from './GeometricBackdrop.tsx';

interface SplashScreenProps {
  onFinish: () => void;
  lang: Language;
}

export function SplashScreen({ onFinish, lang }: SplashScreenProps) {
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const leaveTimer = setTimeout(() => setLeaving(true), 1750);
    const finishTimer = setTimeout(() => onFinish(), 2200);
    return () => {
      clearTimeout(leaveTimer);
      clearTimeout(finishTimer);
    };
  }, [onFinish]);

  const handleSkip = () => {
    setLeaving(true);
    setTimeout(onFinish, 220);
  };

  return (
    <div
      role="status"
      aria-label="TULLAB PRO"
      onClick={handleSkip}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#17152B] text-white transition-opacity duration-500 cursor-pointer ${
        leaving ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <GeometricBackdrop variant="splash" />

      {/* Soft radial glow centered behind wordmark */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-[420px] w-[420px] rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(118,85,217,0.42) 0%, rgba(118,85,217,0.08) 45%, transparent 72%)',
        }}
      />

      {/* Centered wordmark & geometric emblem */}
      <div className="relative z-10 flex flex-col items-center px-6 text-center">
        <div className="animate-splash-brand mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#7655D9]/25 ring-1 ring-[#BDA7FF]/35 backdrop-blur-sm">
          <svg
            viewBox="0 0 64 64"
            className="h-10 w-10"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M32 8L37 13H44V20L49 25L44 30V37H37L32 42L27 37H20V30L15 25L20 20V13H27L32 8Z"
              stroke="#BDA7FF"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <path
              d="M12 31C20 31 27 34 32 40C37 34 44 31 52 31V52C44 52 37 55 32 59C27 55 20 52 12 52V31Z"
              stroke="#FFFFFF"
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <line x1="32" y1="40" x2="32" y2="59" stroke="#FFFFFF" strokeWidth="2.5" />
          </svg>
        </div>

        <h1
          dir="ltr"
          className="animate-splash-brand text-4xl sm:text-5xl font-extrabold tracking-[0.14em] text-white"
        >
          TULLAB PRO
        </h1>

        <div className="animate-splash-line mt-4 h-[2px] w-20 rounded-full bg-gradient-to-r from-transparent via-[#BDA7FF] to-transparent" />

        <p className="animate-splash-slogan mt-4 text-sm sm:text-base font-medium text-[#BDA7FF]">
          {lang === 'ar' ? 'طلاب برو · ادرس بذكاء، ووفر أكثر.' : 'Study Smart. Save More.'}
        </p>
      </div>
    </div>
  );
}
