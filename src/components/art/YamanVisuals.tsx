"use client";

import React from "react";

export function GridPattern({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 100 100" fill="none">
      <defs>
        <pattern id="yaman-grid" width="12" height="12" patternUnits="userSpaceOnUse">
          <path d="M12 0H0V12" stroke="currentColor" strokeWidth=".55" opacity=".16" />
        </pattern>
      </defs>
      <rect width="100" height="100" fill="url(#yaman-grid)" />
    </svg>
  );
}

export function HeroWorld({ className = "" }: { className?: string }) {
  return (
    <svg
      role="img"
      aria-label="İngilizce kelime dünyası"
      viewBox="0 0 640 520"
      className={className}
      fill="none"
    >
      <defs>
        <linearGradient id="hero-bg" x1="70" y1="20" x2="560" y2="500" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFDF7" />
          <stop offset="1" stopColor="#E8E1CF" />
        </linearGradient>
        <linearGradient id="orange-face" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#FF986D" />
          <stop offset="1" stopColor="#FF7139" />
        </linearGradient>
        <filter id="hero-shadow" x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="18" stdDeviation="12" floodColor="#202020" floodOpacity=".18" />
        </filter>
        <filter id="soft-shadow" x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="8" stdDeviation="7" floodColor="#202020" floodOpacity=".16" />
        </filter>
      </defs>

      <rect x="18" y="18" width="604" height="484" rx="24" fill="url(#hero-bg)" stroke="#202020" strokeWidth="3" />
      <path d="M18 126H622M18 374H622M146 18V502M500 18V502" stroke="#202020" strokeOpacity=".06" strokeWidth="2" />
      <circle cx="520" cy="112" r="72" fill="#C5EF54" opacity=".9" />
      <circle cx="520" cy="112" r="42" stroke="#202020" strokeWidth="3" strokeDasharray="7 9" />

      <g filter="url(#hero-shadow)">
        <g transform="translate(105 118) rotate(-8)">
          <rect width="220" height="240" rx="28" fill="url(#orange-face)" stroke="#202020" strokeWidth="5" />
          <rect x="18" y="18" width="184" height="204" rx="18" fill="#FF7139" stroke="#202020" strokeWidth="3" />
          <text x="110" y="150" textAnchor="middle" fill="#202020" fontFamily="Arial, sans-serif" fontSize="132" fontWeight="900">A</text>
          <circle cx="34" cy="34" r="8" fill="#C5EF54" stroke="#202020" strokeWidth="3" />
        </g>

        <g transform="translate(312 82) rotate(7)">
          <rect width="205" height="236" rx="28" fill="#FFFDF7" stroke="#202020" strokeWidth="5" />
          <rect x="18" y="18" width="169" height="200" rx="18" fill="#F6F3EA" stroke="#202020" strokeWidth="3" />
          <text x="103" y="152" textAnchor="middle" fill="#202020" fontFamily="Arial, sans-serif" fontSize="122" fontWeight="900">B</text>
          <path d="M150 18V218" stroke="#202020" strokeWidth="3" strokeDasharray="5 8" />
        </g>
      </g>

      <g transform="translate(62 344)" filter="url(#soft-shadow)">
        <rect width="180" height="108" rx="18" fill="#202020" stroke="#202020" strokeWidth="4" />
        <path d="M24 54C24 24 54 12 76 12C98 12 128 24 128 54" stroke="#C5EF54" strokeWidth="12" strokeLinecap="round" />
        <rect x="12" y="48" width="38" height="48" rx="14" fill="#C5EF54" stroke="#202020" strokeWidth="4" />
        <rect x="102" y="48" width="38" height="48" rx="14" fill="#C5EF54" stroke="#202020" strokeWidth="4" />
        <path d="M128 88C164 88 164 54 150 54" stroke="#C5EF54" strokeWidth="8" strokeLinecap="round" />
      </g>

      <g transform="translate(278 354) rotate(-4)" filter="url(#soft-shadow)">
        <rect width="248" height="132" rx="20" fill="#FFFDF7" stroke="#202020" strokeWidth="5" />
        <rect x="18" y="18" width="212" height="96" rx="10" fill="#F6F3EA" stroke="#202020" strokeWidth="3" />
        <path d="M44 66H198" stroke="#202020" strokeWidth="6" strokeLinecap="round" />
        <rect x="44" y="49" width="62" height="34" rx="7" fill="#C5EF54" stroke="#202020" strokeWidth="3" />
        <text x="75" y="73" textAnchor="middle" fill="#202020" fontFamily="Arial, sans-serif" fontSize="22" fontWeight="900">WORD</text>
      </g>

      <g transform="translate(526 330)" filter="url(#soft-shadow)">
        <path d="M0 50L12 14L26 50L62 62L26 74L12 110L0 74L-36 62Z" fill="#C5EF54" stroke="#202020" strokeWidth="4" />
        <circle cx="-2" cy="-18" r="18" fill="#FF7139" stroke="#202020" strokeWidth="4" />
        <circle cx="36" cy="-44" r="8" fill="#202020" />
      </g>

      <g fill="#202020" opacity=".85">
        <circle cx="68" cy="72" r="7" />
        <circle cx="95" cy="72" r="7" />
        <circle cx="122" cy="72" r="7" />
      </g>
    </svg>
  );
}

export type GameCoverKind =
  | "listen"
  | "hunt"
  | "matching"
  | "speed"
  | "memory"
  | "maze"
  | "airplane"
  | "balloon"
  | "mole"
  | "flashcards"
  | "unscramble"
  | "quiz";

const COVER_COLORS: Record<GameCoverKind, { base: string; accent: string }> = {
  listen: { base: "#202020", accent: "#C5EF54" },
  hunt: { base: "#FF7139", accent: "#F6F3EA" },
  matching: { base: "#C5EF54", accent: "#202020" },
  speed: { base: "#F6F3EA", accent: "#FF7139" },
  memory: { base: "#FF7139", accent: "#C5EF54" },
  maze: { base: "#202020", accent: "#FF7139" },
  airplane: { base: "#C5EF54", accent: "#202020" },
  balloon: { base: "#FF7139", accent: "#FFFDF7" },
  mole: { base: "#F6F3EA", accent: "#C5EF54" },
  flashcards: { base: "#202020", accent: "#C5EF54" },
  unscramble: { base: "#C5EF54", accent: "#FF7139" },
  quiz: { base: "#FF7139", accent: "#202020" },
};

export function GameCover({
  kind,
  title,
  className = "",
}: {
  kind: GameCoverKind;
  title: string;
  className?: string;
}) {
  const { base, accent } = COVER_COLORS[kind];
  return (
    <svg
      role="img"
      aria-label={title}
      viewBox="0 0 420 260"
      className={className}
      fill="none"
    >
      <defs>
        <filter id={`cover-shadow-${kind}`} x="-30%" y="-30%" width="160%" height="180%">
          <feDropShadow dx="0" dy="10" stdDeviation="7" floodColor="#202020" floodOpacity=".24" />
        </filter>
        <pattern id={`cover-grid-${kind}`} width="18" height="18" patternUnits="userSpaceOnUse">
          <path d="M18 0H0V18" stroke="#202020" strokeOpacity=".09" />
        </pattern>
      </defs>
      <rect width="420" height="260" fill={base} />
      <rect width="420" height="260" fill={`url(#cover-grid-${kind})`} />
      <circle cx="350" cy="52" r="76" fill={accent} opacity=".75" />
      <circle cx="350" cy="52" r="44" stroke="#202020" strokeWidth="3" strokeDasharray="5 7" />
      <g filter={`url(#cover-shadow-${kind})`}>
        {kind === "listen" && (
          <g transform="translate(112 42)">
            <path d="M32 102V82C32 36 64 12 102 12C140 12 172 36 172 82V102" stroke="#202020" strokeWidth="18" />
            <path d="M32 102V82C32 36 64 12 102 12C140 12 172 36 172 82V102" stroke={accent} strokeWidth="10" />
            <rect x="8" y="92" width="48" height="82" rx="18" fill={accent} stroke="#202020" strokeWidth="5" />
            <rect x="148" y="92" width="48" height="82" rx="18" fill={accent} stroke="#202020" strokeWidth="5" />
            <path d="M92 82V118M112 70V130M132 88V112" stroke="#202020" strokeWidth="7" strokeLinecap="round" />
          </g>
        )}
        {kind === "hunt" && (
          <g transform="translate(125 42)">
            <circle cx="80" cy="82" r="62" fill="#FFFDF7" stroke="#202020" strokeWidth="8" />
            <circle cx="80" cy="82" r="43" fill={accent} stroke="#202020" strokeWidth="5" />
            <text x="80" y="99" textAnchor="middle" fill="#202020" fontSize="54" fontWeight="900" fontFamily="Arial">A</text>
            <path d="M124 126L196 198" stroke="#202020" strokeWidth="24" strokeLinecap="round" />
            <path d="M124 126L196 198" stroke="#FFFDF7" strokeWidth="12" strokeLinecap="round" />
          </g>
        )}
        {kind === "matching" && (
          <g transform="translate(92 48)">
            <path d="M20 48H96V86C96 112 126 112 126 86V48H202V154H126V116C126 90 96 90 96 116V154H20Z" fill="#FFFDF7" stroke="#202020" strokeWidth="6" />
            <rect x="34" y="62" width="48" height="52" rx="8" fill={accent} />
            <rect x="140" y="84" width="48" height="52" rx="8" fill="#FF7139" stroke="#202020" strokeWidth="4" />
          </g>
        )}
        {kind === "speed" && (
          <g transform="translate(108 40)">
            <circle cx="102" cy="96" r="82" fill="#FFFDF7" stroke="#202020" strokeWidth="8" />
            <circle cx="102" cy="96" r="60" fill="#F6F3EA" stroke="#202020" strokeWidth="4" />
            <path d="M102 96L136 58" stroke="#FF7139" strokeWidth="10" strokeLinecap="round" />
            <circle cx="102" cy="96" r="9" fill="#202020" />
            <path d="M102 28V12M72 36L62 20M132 36L142 20" stroke="#202020" strokeWidth="7" strokeLinecap="round" />
          </g>
        )}
        {kind === "memory" && (
          <g transform="translate(92 42)">
            <rect x="8" y="22" width="148" height="174" rx="18" fill="#FFFDF7" stroke="#202020" strokeWidth="7" transform="rotate(-8 82 109)" />
            <rect x="82" y="16" width="148" height="174" rx="18" fill={accent} stroke="#202020" strokeWidth="7" transform="rotate(7 156 103)" />
            <path d="M156 62L169 92L201 98L177 120L183 152L156 136L129 152L135 120L111 98L143 92Z" fill="#FFFDF7" stroke="#202020" strokeWidth="5" />
          </g>
        )}
        {kind === "maze" && (
          <g transform="translate(78 35)">
            <rect x="20" y="20" width="248" height="184" rx="16" fill="#FFFDF7" stroke="#202020" strokeWidth="7" />
            <path d="M52 158V76H122V132H188V76H236" stroke="#202020" strokeWidth="18" strokeLinejoin="round" />
            <circle cx="236" cy="76" r="18" fill={accent} stroke="#202020" strokeWidth="5" />
          </g>
        )}
        {kind === "airplane" && (
          <g transform="translate(68 58) rotate(-5 140 70)">
            <path d="M12 74L250 20L198 82L250 144L12 108L82 82Z" fill="#FFFDF7" stroke="#202020" strokeWidth="7" strokeLinejoin="round" />
            <path d="M82 82L250 20M82 82L250 144" stroke="#202020" strokeWidth="4" />
          </g>
        )}
        {kind === "balloon" && (
          <g transform="translate(118 38)">
            <ellipse cx="92" cy="84" rx="70" ry="82" fill="#FFFDF7" stroke="#202020" strokeWidth="7" />
            <path d="M92 166L78 196H106Z" fill="#C5EF54" stroke="#202020" strokeWidth="5" />
            <path d="M92 196V218" stroke="#202020" strokeWidth="5" />
          </g>
        )}
        {kind === "mole" && (
          <g transform="translate(106 48)">
            <circle cx="104" cy="92" r="78" fill="#202020" stroke="#202020" strokeWidth="6" />
            <circle cx="104" cy="92" r="56" fill={accent} stroke="#202020" strokeWidth="5" />
            <circle cx="82" cy="82" r="8" fill="#202020" />
            <circle cx="126" cy="82" r="8" fill="#202020" />
            <path d="M104 112V132M82 112H126" stroke="#202020" strokeWidth="6" strokeLinecap="round" />
          </g>
        )}
        {kind === "flashcards" && (
          <g transform="translate(78 38)">
            <rect x="20" y="20" width="170" height="180" rx="16" fill="#FFFDF7" stroke="#202020" strokeWidth="7" />
            <rect x="95" y="46" width="170" height="180" rx="16" fill={accent} stroke="#202020" strokeWidth="7" />
            <path d="M128 126H232M128 154H205" stroke="#202020" strokeWidth="8" strokeLinecap="round" />
          </g>
        )}
        {kind === "unscramble" && (
          <g transform="translate(72 62)">
            <rect x="0" y="0" width="78" height="78" rx="12" fill="#FFFDF7" stroke="#202020" strokeWidth="6" />
            <rect x="92" y="42" width="78" height="78" rx="12" fill="#202020" stroke="#202020" strokeWidth="6" />
            <rect x="184" y="-18" width="78" height="78" rx="12" fill={accent} stroke="#202020" strokeWidth="6" />
            <text x="39" y="50" textAnchor="middle" fill="#202020" fontSize="44" fontWeight="900">A</text>
            <text x="131" y="92" textAnchor="middle" fill="#F6F3EA" fontSize="44" fontWeight="900">B</text>
            <text x="223" y="32" textAnchor="middle" fill="#202020" fontSize="44" fontWeight="900">C</text>
          </g>
        )}
        {kind === "quiz" && (
          <g transform="translate(92 38)">
            <rect x="10" y="12" width="216" height="190" rx="20" fill="#FFFDF7" stroke="#202020" strokeWidth="7" />
            <circle cx="118" cy="72" r="44" fill={accent} stroke="#202020" strokeWidth="6" />
            <text x="118" y="90" textAnchor="middle" fill="#F6F3EA" fontSize="70" fontWeight="900" fontFamily="Arial">?</text>
            <path d="M58 148H178" stroke="#202020" strokeWidth="10" strokeLinecap="round" />
          </g>
        )}
      </g>
    </svg>
  );
}
