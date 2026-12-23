import { useId } from 'react';

interface GeometricBackdropProps {
  variant: 'splash' | 'app';
}

/**
 * Unified TULLAB PRO geometric line-art language.
 * Inspired by refined Islamic architectural tessellation: ultra-thin interlocking
 * eight-pointed stars, delicate connecting curves, and subtle corner arch details.
 * Strictly decorative, pointer-events-none, low-opacity behind all content.
 */
export function GeometricBackdrop({ variant }: GeometricBackdropProps) {
  const uid = useId().replace(/:/g, '');
  const tileId = `${uid}-geo-tile`;
  const fadeMaskId = `${uid}-fade-mask`;

  const isSplash = variant === 'splash';
  const strokeColor = isSplash ? '#BDA7FF' : 'currentColor';
  const patternOpacity = isSplash ? 'opacity-[0.13]' : 'opacity-[0.065] dark:opacity-[0.08]';
  const accentOpacity = isSplash ? 'opacity-[0.16]' : 'opacity-[0.09] dark:opacity-[0.10]';

  return (
    <div
      aria-hidden="true"
      className={`no-print pointer-events-none overflow-hidden ${
        isSplash ? 'absolute inset-0' : 'fixed inset-0 z-0 text-[#7655D9] dark:text-[#BDA7FF]'
      }`}
    >
      {/* Subtle full-canvas repeating interlocking star & lattice tile */}
      <svg
        className={`absolute inset-0 h-full w-full ${patternOpacity}`}
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id={tileId}
            x="0"
            y="0"
            width="144"
            height="144"
            patternUnits="userSpaceOnUse"
          >
            <g
              fill="none"
              stroke={strokeColor}
              strokeWidth={isSplash ? '0.85' : '0.75'}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {/* Outer square & rotated diamond creating octagonal frame */}
              <rect x="20" y="20" width="104" height="104" />
              <path d="M72 -2 L146 72 L72 146 L-2 72 Z" />

              {/* Inner interlocking 8-pointed architectural star (double square) */}
              <rect x="42" y="42" width="60" height="60" />
              <rect
                x="42"
                y="42"
                width="60"
                height="60"
                transform="rotate(45 72 72)"
              />

              {/* Delicate rosette petal curves inside center star */}
              <circle cx="72" cy="72" r="18" />
              <circle cx="72" cy="72" r="11" strokeWidth="0.5" strokeDasharray="2 3" />
              <path d="M72 46 Q78 66 98 72 Q78 78 72 98 Q66 78 46 72 Q66 66 72 46 Z" />

              {/* Fine diagonal bridge connectors linking adjacent tiles */}
              <path d="M0 0 L20 20 M144 0 L124 20 M0 144 L20 124 M144 144 L124 124" />
              <path d="M72 0 V20 M72 124 V144 M0 72 H20 M124 72 H144" />

              {/* Tiny corner diamond ornaments at tile intersections */}
              <path d="M0 10 L10 0 L0 -10 L-10 0 Z" />
              <path d="M144 10 L154 0 L144 -10 L134 0 Z" />
              <path d="M0 154 L10 144 L0 134 L-10 144 Z" />
              <path d="M144 154 L154 144 L144 134 L134 144 Z" />

              {/* Subtle quarter-arch corner curves */}
              <path d="M0 28 A28 28 0 0 0 28 0" strokeWidth="0.6" />
              <path d="M116 0 A28 28 0 0 0 144 28" strokeWidth="0.6" />
              <path d="M0 116 A28 28 0 0 1 28 144" strokeWidth="0.6" />
              <path d="M116 144 A28 28 0 0 1 144 116" strokeWidth="0.6" />
            </g>
          </pattern>

          {/* Soft vignette mask so app interior keeps natural breathing areas */}
          {!isSplash && (
            <radialGradient id={fadeMaskId} cx="50%" cy="42%" r="72%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
              <stop offset="65%" stopColor="#FFFFFF" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="1" />
            </radialGradient>
          )}
        </defs>

        {!isSplash ? (
          <>
            <mask id={`${fadeMaskId}-m`}>
              <rect width="100%" height="100%" fill={`url(#${fadeMaskId})`} />
            </mask>
            <rect
              width="100%"
              height="100%"
              fill={`url(#${tileId})`}
              mask={`url(#${fadeMaskId}-m)`}
            />
          </>
        ) : (
          <rect width="100%" height="100%" fill={`url(#${tileId})`} />
        )}
      </svg>

      {/* Large whisper-thin architectural corner curves (top-right / end & bottom-left / start) */}
      <svg
        viewBox="0 0 420 420"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`absolute -top-24 -right-24 h-[340px] w-[340px] sm:h-[420px] sm:w-[420px] ${accentOpacity}`}
      >
        <g stroke={strokeColor} strokeWidth="0.8" fill="none">
          <circle cx="310" cy="110" r="145" />
          <circle cx="310" cy="110" r="178" strokeDasharray="3 7" />
          <circle cx="310" cy="110" r="215" />
          <path d="M165 110 C215 110 250 75 280 20" strokeWidth="0.65" />
          <path d="M118 190 C210 175 268 128 310 0" strokeWidth="0.65" />
          <rect
            x="230"
            y="30"
            width="160"
            height="160"
            transform="rotate(45 310 110)"
            strokeWidth="0.6"
          />
          <rect
            x="230"
            y="30"
            width="160"
            height="160"
            strokeWidth="0.6"
          />
        </g>
      </svg>

      <svg
        viewBox="0 0 420 420"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`absolute -bottom-24 -left-24 h-[320px] w-[320px] sm:h-[400px] sm:w-[400px] ${accentOpacity}`}
      >
        <g stroke={strokeColor} strokeWidth="0.8" fill="none">
          <circle cx="110" cy="310" r="138" />
          <circle cx="110" cy="310" r="172" strokeDasharray="3 8" />
          <circle cx="110" cy="310" r="208" />
          <path d="M110 100 C145 190 212 248 315 278" strokeWidth="0.65" />
          <rect
            x="35"
            y="235"
            width="150"
            height="150"
            transform="rotate(45 110 310)"
            strokeWidth="0.6"
          />
          <rect
            x="35"
            y="235"
            width="150"
            height="150"
            strokeWidth="0.6"
          />
        </g>
      </svg>

      {/* Delicate subtle vertical hairline arch motif along mid-edges on wider viewports */}
      {!isSplash && (
        <>
          <svg
            viewBox="0 0 180 420"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="hidden lg:block absolute top-1/3 left-0 h-[360px] w-[150px] opacity-[0.07] dark:opacity-[0.09]"
          >
            <g stroke="currentColor" strokeWidth="0.7" fill="none">
              <path d="M-40 40 C40 40 90 110 90 210 C90 310 40 380 -40 380" />
              <path d="M-40 72 C24 72 64 130 64 210 C64 290 24 348 -40 348" strokeDasharray="2 5" />
              <path d="M90 210 L122 210" />
              <path d="M122 204 L128 210 L122 216 L116 210 Z" />
            </g>
          </svg>
          <svg
            viewBox="0 0 180 420"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="hidden lg:block absolute top-[22%] right-0 h-[360px] w-[150px] opacity-[0.07] dark:opacity-[0.09]"
          >
            <g stroke="currentColor" strokeWidth="0.7" fill="none">
              <path d="M220 40 C140 40 90 110 90 210 C90 310 140 380 220 380" />
              <path d="M220 72 C156 72 116 130 116 210 C116 290 156 348 220 348" strokeDasharray="2 5" />
              <path d="M90 210 L58 210" />
              <path d="M58 204 L52 210 L58 216 L64 210 Z" />
            </g>
          </svg>
        </>
      )}
    </div>
  );
}
