import { useId } from 'react';

interface RobotMascotProps {
  className?: string;
}

export function RobotMascot({ className = 'w-11 h-11' }: RobotMascotProps) {
  const uid = useId().replace(/:/g, '');
  const id = (name: string) => `${uid}-${name}`;

  return (
    <svg
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} animate-robot-float select-none drop-shadow-[0_4px_6px_rgba(23,21,43,0.35)]`}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={id('head')} cx="35%" cy="22%" r="78%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="58%" stopColor="#F1EDFC" />
          <stop offset="100%" stopColor="#CBC1E6" />
        </radialGradient>

        <linearGradient id={id('collar')} x1="20" y1="54" x2="60" y2="70" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="50%" stopColor="#E1D8FA" />
          <stop offset="100%" stopColor="#B6A3EE" />
        </linearGradient>

        <linearGradient id={id('ear')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#E3D9FF" />
          <stop offset="48%" stopColor="#A98FF5" />
          <stop offset="100%" stopColor="#6D4ECF" />
        </linearGradient>

        <linearGradient id={id('visor')} x1="22" y1="28" x2="58" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#282348" />
          <stop offset="55%" stopColor="#17152B" />
          <stop offset="100%" stopColor="#0D0B1A" />
        </linearGradient>

        <linearGradient id={id('sheen')} x1="24" y1="28" x2="48" y2="41" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>

        <radialGradient id={id('eye')} cx="45%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="40%" stopColor="#D8CBFF" />
          <stop offset="100%" stopColor="#9B80F5" />
        </radialGradient>

        <filter id={id('glow')} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="1.4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>

        <radialGradient id={id('orb')} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="45%" stopColor="#D9CCFF" />
          <stop offset="100%" stopColor="#8E6FEF" />
        </radialGradient>

        <radialGradient id={id('cheek')} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#C9B2FF" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#C9B2FF" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Soft grounded shadow beneath robot shoulders inside the button */}
      <ellipse cx="40" cy="68.5" rx="14" ry="2.6" fill="#17152B" opacity="0.28" />

      {/* Lower rounded shoulders / chest bust for 3D mascot depth */}
      <path
        d="M25.5 64C25.5 57.5 31.8 54 40 54C48.2 54 54.5 57.5 54.5 64C54.5 66.2 52.8 67.5 50.5 67.5H29.5C27.2 67.5 25.5 66.2 25.5 64Z"
        fill={`url(#${id('collar')})`}
      />
      <rect x="35.5" y="60.8" width="9" height="3.2" rx="1.6" fill="#7655D9" opacity="0.85" />
      <rect x="37.2" y="61.6" width="5.6" height="1.2" rx="0.6" fill="#D9CCFF" />

      {/* Neck connector */}
      <rect x="34" y="53.5" width="12" height="4" rx="2" fill="#9E8DC9" opacity="0.7" />

      {/* Subtle tilting head group */}
      <g className="animate-robot-head">
        {/* Animated antenna */}
        <g className="animate-robot-antenna">
          <path d="M40 22.5V14.5" stroke="#E4DBFF" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="40" cy="11.5" r="4.6" fill={`url(#${id('orb')})`} filter={`url(#${id('glow')})`} />
          <circle cx="38.5" cy="9.9" r="1.4" fill="#FFFFFF" opacity="0.9" />
        </g>

        {/* Left & Right 3D Ear Pods */}
        <rect x="11.5" y="34" width="7" height="14.5" rx="3.5" fill={`url(#${id('ear')})`} />
        <rect x="12.9" y="36.2" width="1.8" height="6" rx="0.9" fill="#FFFFFF" opacity="0.5" />

        <rect x="61.5" y="34" width="7" height="14.5" rx="3.5" fill={`url(#${id('ear')})`} />
        <rect x="63" y="36.2" width="1.8" height="6" rx="0.9" fill="#FFFFFF" opacity="0.45" />

        {/* Main 3D sculpted head shell */}
        <rect x="16.5" y="21.5" width="47" height="35.5" rx="16.5" fill={`url(#${id('head')})`} />

        {/* Soft bottom chin rim */}
        <path
          d="M21 50.5C25.5 55.2 32.5 56.8 40 56.8C47.5 56.8 54.5 55.2 59 50.5"
          stroke="#B5A6DE"
          strokeWidth="1.2"
          strokeLinecap="round"
          opacity="0.45"
        />

        {/* Top ceramic specular highlight */}
        <ellipse
          cx="34"
          cy="25.8"
          rx="11"
          ry="2.6"
          fill="#FFFFFF"
          opacity="0.85"
          transform="rotate(-4 34 25.8)"
        />

        {/* Recessed dark bezel ring */}
        <rect x="21.5" y="28.5" width="37" height="22.5" rx="10.8" fill="#0E0C1D" opacity="0.18" />

        {/* Glossy curved glass visor */}
        <rect
          x="22.5"
          y="29.3"
          width="35"
          height="20.8"
          rx="10.2"
          fill={`url(#${id('visor')})`}
          stroke="#3E356B"
          strokeWidth="0.9"
        />

        {/* Soft cheek warmth */}
        <ellipse cx="27.5" cy="43.8" rx="3.4" ry="2" fill={`url(#${id('cheek')})`} />
        <ellipse cx="52.5" cy="43.8" rx="3.4" ry="2" fill={`url(#${id('cheek')})`} />

        {/* Expressive glowing blinking eyes */}
        <g className="animate-robot-blink" filter={`url(#${id('glow')})`}>
          <rect x="29.3" y="34.2" width="7" height="8.4" rx="3.5" fill={`url(#${id('eye')})`} />
          <circle cx="31.5" cy="36.6" r="1.45" fill="#FFFFFF" />
          <circle cx="34.2" cy="39.8" r="0.65" fill="#FFFFFF" opacity="0.85" />

          <rect x="43.7" y="34.2" width="7" height="8.4" rx="3.5" fill={`url(#${id('eye')})`} />
          <circle cx="45.9" cy="36.6" r="1.45" fill="#FFFFFF" />
          <circle cx="48.6" cy="39.8" r="0.65" fill="#FFFFFF" opacity="0.85" />
        </g>

        {/* Friendly subtle smile */}
        <path
          d="M36.3 44.8C37.6 46.5 42.4 46.5 43.7 44.8"
          stroke="#E4DBFF"
          strokeWidth="1.9"
          strokeLinecap="round"
        />

        {/* Curved glossy reflection across visor top */}
        <path
          d="M25.5 34.5C27.5 30.8 33 30.2 40 30.2C45.2 30.2 49.5 30.8 52.3 32.5C47.5 33.4 42.5 33.8 36 34.8C31.2 35.5 27.6 35.8 25.5 34.5Z"
          fill={`url(#${id('sheen')})`}
        />
      </g>
    </svg>
  );
}
