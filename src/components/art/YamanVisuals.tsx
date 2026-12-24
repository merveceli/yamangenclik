"use client";

import React from "react";

export function GridPattern({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 100 100" fill="none">
      <defs>
        <pattern id="yg-dot-grid" width="10" height="10" patternUnits="userSpaceOnUse">
          <circle cx="1.5" cy="1.5" r="0.9" fill="currentColor" opacity="0.18" />
        </pattern>
      </defs>
      <rect width="100" height="100" fill="url(#yg-dot-grid)" />
    </svg>
  );
}

/**
 * Editorial Youth Club — Main Showcase Art
 * Magazine-poster style composition with layered typography, studio rhythm, and subtle lighting.
 */
export function HeroWorld({ className = "" }: { className?: string }) {
  return (
    <svg
      role="img"
      aria-label="Yaman Gençlik English Club vitrin görseli"
      viewBox="0 0 560 440"
      className={className}
      fill="none"
    >
      <defs>
        <linearGradient id="yg-hero-glow" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FF7139" stopOpacity="0.32" />
          <stop offset="50%" stopColor="#202020" stopOpacity="0" />
          <stop offset="100%" stopColor="#C5EF54" stopOpacity="0.22" />
        </linearGradient>
        <linearGradient id="yg-card-orange" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FF8856" />
          <stop offset="100%" stopColor="#FF7139" />
        </linearGradient>
        <pattern id="yg-hero-lines" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M24 0H0V24" stroke="#F6F3EA" strokeOpacity="0.06" strokeWidth="1" />
        </pattern>
      </defs>

      {/* Dark editorial canvas */}
      <rect width="560" height="440" rx="20" fill="#202020" />
      <rect width="560" height="440" rx="20" fill="url(#yg-hero-lines)" />
      <rect width="560" height="440" rx="20" fill="url(#yg-hero-glow)" />

      {/* Giant subtle typographic watermark */}
      <text
        x="-12"
        y="375"
        fill="#F6F3EA"
        fillOpacity="0.05"
        fontFamily="Arial Black, sans-serif"
        fontSize="168"
        fontWeight="900"
        letterSpacing="-8"
      >
        CLUB
      </text>

      {/* Editorial top index line */}
      <text x="28" y="38" fill="#C5EF54" fontFamily="monospace" fontSize="11" fontWeight="700" letterSpacing="2">
        ISSUE 05 · ENGLISH STUDIO
      </text>
      <circle cx="516" cy="34" r="5" fill="#FF7139" />
      <line x1="28" y1="50" x2="532" y2="50" stroke="#F6F3EA" strokeOpacity="0.14" />

      {/* Tilted Orange Poster Card: SOUND / PLAY */}
      <g transform="translate(52 84) rotate(-5)">
        <rect width="232" height="260" rx="16" fill="url(#yg-card-orange)" />
        <text x="20" y="36" fill="#202020" fontFamily="monospace" fontSize="10" fontWeight="800" letterSpacing="2">
          MODULE 01
        </text>
        <text x="20" y="128" fill="#202020" fontFamily="Arial Black, sans-serif" fontSize="88" fontWeight="900" letterSpacing="-5">
          En
        </text>
        <line x1="20" y1="156" x2="212" y2="156" stroke="#202020" strokeOpacity="0.25" />
        {/* Stylized audio bars */}
        <g fill="#202020">
          <rect x="20" y="182" width="10" height="44" rx="5" />
          <rect x="38" y="168" width="10" height="58" rx="5" />
          <rect x="56" y="190" width="10" height="36" rx="5" />
          <rect x="74" y="174" width="10" height="52" rx="5" />
          <rect x="92" y="196" width="10" height="30" rx="5" />
          <rect x="110" y="178" width="10" height="48" rx="5" />
        </g>
        <circle cx="192" cy="204" r="20" fill="#202020" />
        <polygon points="187,194 187,214 202,204" fill="#C5EF54" />
      </g>

      {/* Cream Editorial Card: VOCAB INDEX */}
      <g transform="translate(268 106) rotate(4)">
        <rect width="240" height="236" rx="16" fill="#F6F3EA" />
        <rect x="18" y="18" width="84" height="24" rx="12" fill="#C5EF54" />
        <text x="60" y="34" textAnchor="middle" fill="#202020" fontFamily="Arial, sans-serif" fontSize="10" fontWeight="900" letterSpacing="1">
          LEVEL 05
        </text>
        <text x="18" y="86" fill="#202020" fontFamily="Arial Black, sans-serif" fontSize="34" fontWeight="900" letterSpacing="-1.5">
          WORDS
        </text>
        <text x="18" y="114" fill="#929292" fontFamily="Arial, sans-serif" fontSize="14" fontWeight="700">
          listen · hunt · match
        </text>
        <line x1="18" y1="134" x2="222" y2="134" stroke="#202020" strokeOpacity="0.14" />
        <g fontFamily="monospace" fontSize="12" fontWeight="700">
          <text x="18" y="160" fill="#202020">01  LIBRARY</text>
          <text x="164" y="160" fill="#FF7139">kütüphane</text>
          <text x="18" y="184" fill="#202020">02  SCIENCE</text>
          <text x="164" y="184" fill="#929292">fen bilimi</text>
          <text x="18" y="208" fill="#202020">03  BRAVE</text>
          <text x="164" y="208" fill="#929292">cesur</text>
        </g>
      </g>

      {/* Lime Floating Kinetic Badge */}
      <g transform="translate(212 318)">
        <rect width="164" height="44" rx="22" fill="#C5EF54" />
        <circle cx="24" cy="22" r="8" fill="#202020" />
        <text x="42" y="27" fill="#202020" fontFamily="Arial, sans-serif" fontSize="12" fontWeight="900" letterSpacing="1">
          OYNA &amp; KEŞFET
        </text>
      </g>

      {/* Bottom coordinate rule */}
      <line x1="28" y1="400" x2="532" y2="400" stroke="#F6F3EA" strokeOpacity="0.14" />
      <text x="28" y="422" fill="#929292" fontFamily="monospace" fontSize="10" fontWeight="700" letterSpacing="1.5">
        YAMAN DEDE · 5-A / 5-B
      </text>
      <text x="532" y="422" textAnchor="end" fill="#F6F3EA" fontFamily="monospace" fontSize="10" fontWeight="700" letterSpacing="1.5">
        EST. 2026
      </text>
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

export function GameCover({
  kind,
  title,
  className = "",
}: {
  kind: GameCoverKind;
  title: string;
  className?: string;
}) {
  return (
    <svg
      role="img"
      aria-label={title}
      viewBox="0 0 420 260"
      className={className}
      fill="none"
      preserveAspectRatio="xMidYMid slice"
    >
      {/* LISTEN & FIND: Music studio / sound waves editorial poster */}
      {kind === "listen" && (
        <g>
          <rect width="420" height="260" fill="#202020" />
          <circle cx="340" cy="130" r="140" stroke="#C5EF54" strokeOpacity="0.14" strokeWidth="1" />
          <circle cx="340" cy="130" r="102" stroke="#C5EF54" strokeOpacity="0.22" strokeWidth="1" />
          <circle cx="340" cy="130" r="64" stroke="#FF7139" strokeOpacity="0.35" strokeWidth="2" />
          <text x="24" y="54" fill="#F6F3EA" fillOpacity="0.07" fontFamily="Arial Black, sans-serif" fontSize="96" fontWeight="900">
            AUDIO
          </text>
          {/* Equalizer spectrum */}
          <g fill="#C5EF54">
            <rect x="28" y="132" width="12" height="54" rx="6" />
            <rect x="48" y="102" width="12" height="84" rx="6" />
            <rect x="68" y="144" width="12" height="42" rx="6" />
            <rect x="88" y="88" width="12" height="98" rx="6" fill="#FF7139" />
            <rect x="108" y="116" width="12" height="70" rx="6" />
            <rect x="128" y="148" width="12" height="38" rx="6" />
            <rect x="148" y="122" width="12" height="64" rx="6" />
          </g>
          {/* Minimal studio headphones silhouette */}
          <g transform="translate(226 48)">
            <path d="M24 106V82C24 38 56 8 96 8C136 8 168 38 168 82V106" stroke="#F6F3EA" strokeWidth="10" strokeLinecap="round" />
            <rect x="10" y="92" width="36" height="70" rx="14" fill="#C5EF54" />
            <rect x="146" y="92" width="36" height="70" rx="14" fill="#FF7139" />
            <circle cx="96" cy="126" r="18" fill="#F6F3EA" fillOpacity="0.12" stroke="#F6F3EA" strokeWidth="1.5" />
            <polygon points="92,118 92,134 106,126" fill="#C5EF54" />
          </g>
          <text x="28" y="228" fill="#929292" fontFamily="monospace" fontSize="11" fontWeight="700" letterSpacing="2">
            REC ● 00:45 · LISTENING LAB
          </text>
        </g>
      )}

      {/* WORD HUNT: Typographic matrix & editorial loupe */}
      {kind === "hunt" && (
        <g>
          <rect width="420" height="260" fill="#FF7139" />
          <g fontFamily="monospace" fontSize="22" fontWeight="800" fill="#202020" fillOpacity="0.24" letterSpacing="12">
            <text x="18" y="42">B R A V E T S</text>
            <text x="18" y="82">W O R D L K M</text>
            <text x="18" y="122">Q P S C I E N</text>
            <text x="18" y="162">M U S I C A L</text>
            <text x="18" y="202">H U N T E R X</text>
            <text x="18" y="242">G A M E S Z O</text>
          </g>
          {/* Highlighted discovered word pill */}
          <rect x="14" y="58" width="166" height="34" rx="17" fill="#202020" />
          <text x="32" y="82" fill="#C5EF54" fontFamily="monospace" fontSize="20" fontWeight="900" letterSpacing="8">
            WORD
          </text>
          {/* Editorial magnifying glass */}
          <g transform="translate(216 44)">
            <circle cx="72" cy="72" r="58" fill="#F6F3EA" stroke="#202020" strokeWidth="6" />
            <circle cx="72" cy="72" r="46" stroke="#FF7139" strokeWidth="2" strokeDasharray="6 6" />
            <text x="72" y="88" textAnchor="middle" fill="#202020" fontFamily="Arial Black, sans-serif" fontSize="48" fontWeight="900">
              A
            </text>
            <line x1="114" y1="114" x2="168" y2="168" stroke="#202020" strokeWidth="18" strokeLinecap="round" />
            <line x1="114" y1="114" x2="168" y2="168" stroke="#C5EF54" strokeWidth="6" strokeLinecap="round" />
          </g>
        </g>
      )}

      {/* QUICK FILL: Kinetic stopwatch & speed streaks */}
      {kind === "speed" && (
        <g>
          <rect width="420" height="260" fill="#F6F3EA" />
          {/* Speed diagonal stripes */}
          <path d="M-20 260L120 0H156L16 260H-20Z" fill="#202020" fillOpacity="0.06" />
          <path d="M60 260L200 0H218L78 260H60Z" fill="#FF7139" fillOpacity="0.16" />
          <text x="20" y="72" fill="#202020" fillOpacity="0.08" fontFamily="Arial Black, sans-serif" fontSize="72" fontWeight="900">
            FAST
          </text>
          {/* Kinetic Stopwatch */}
          <g transform="translate(200 128)">
            <rect x="-20" y="-104" width="40" height="14" rx="5" fill="#202020" />
            <circle cx="0" cy="0" r="84" fill="#202020" />
            <circle cx="0" cy="0" r="70" fill="#F6F3EA" />
            <circle cx="0" cy="0" r="56" stroke="#202020" strokeOpacity="0.18" strokeWidth="2" strokeDasharray="4 10" />
            {/* Active arc */}
            <path d="M0 -56 A56 56 0 1 1 -48 28" stroke="#FF7139" strokeWidth="8" strokeLinecap="round" fill="none" />
            {/* Hand */}
            <line x1="0" y1="0" x2="36" y2="-32" stroke="#202020" strokeWidth="6" strokeLinecap="round" />
            <circle cx="0" cy="0" r="8" fill="#FF7139" />
          </g>
          {/* Energy label */}
          <rect x="26" y="196" width="108" height="30" rx="15" fill="#202020" />
          <text x="80" y="216" textAnchor="middle" fill="#C5EF54" fontFamily="monospace" fontSize="11" fontWeight="900">
            00:30 SEC
          </text>
        </g>
      )}

      {/* MATCHING: Architectural paired cards & neon lime connector */}
      {kind === "matching" && (
        <g>
          <rect width="420" height="260" fill="#C5EF54" />
          <path d="M0 65H420M0 130H420M0 195H420" stroke="#202020" strokeOpacity="0.08" strokeWidth="1" />
          {/* Left card */}
          <g transform="translate(46 56) rotate(-4)">
            <rect width="128" height="148" rx="14" fill="#202020" />
            <text x="18" y="34" fill="#C5EF54" fontFamily="monospace" fontSize="10" fontWeight="700">
              EN · 01
            </text>
            <text x="18" y="92" fill="#F6F3EA" fontFamily="Arial Black, sans-serif" fontSize="24" fontWeight="900">
              BOOK
            </text>
            <rect x="18" y="114" width="60" height="6" rx="3" fill="#FF7139" />
          </g>
          {/* Right card */}
          <g transform="translate(242 54) rotate(4)">
            <rect width="128" height="148" rx="14" fill="#F6F3EA" stroke="#202020" strokeWidth="2.5" />
            <text x="18" y="34" fill="#929292" fontFamily="monospace" fontSize="10" fontWeight="700">
              TR · 01
            </text>
            <text x="18" y="92" fill="#202020" fontFamily="Arial Black, sans-serif" fontSize="24" fontWeight="900">
              KİTAP
            </text>
            <rect x="18" y="114" width="60" height="6" rx="3" fill="#202020" />
          </g>
          {/* Connector bridge */}
          <path d="M174 128 C 202 128, 212 128, 240 128" stroke="#202020" strokeWidth="4" strokeDasharray="6 6" />
          <circle cx="174" cy="128" r="8" fill="#FF7139" stroke="#202020" strokeWidth="2.5" />
          <circle cx="240" cy="128" r="8" fill="#FF7139" stroke="#202020" strokeWidth="2.5" />
        </g>
      )}

      {/* OTHER GAME KINDS — unified editorial poster style */}
      {kind !== "listen" && kind !== "hunt" && kind !== "speed" && kind !== "matching" && (
        <g>
          <rect
            width="420"
            height="260"
            fill={
              kind === "memory" || kind === "quiz"
                ? "#FF7139"
                : kind === "airplane" || kind === "unscramble"
                ? "#C5EF54"
                : kind === "mole"
                ? "#F6F3EA"
                : "#202020"
            }
          />
          <circle
            cx="330"
            cy="72"
            r="96"
            fill={kind === "maze" || kind === "flashcards" ? "#C5EF54" : "#202020"}
            fillOpacity={kind === "maze" || kind === "flashcards" ? "0.22" : "0.14"}
          />
          <text
            x="28"
            y="148"
            fill={
              kind === "maze" || kind === "flashcards" || kind === "balloon"
                ? "#F6F3EA"
                : "#202020"
            }
            fontFamily="Arial Black, sans-serif"
            fontSize="44"
            fontWeight="900"
            letterSpacing="-2"
          >
            {title.toUpperCase()}
          </text>
          <line
            x1="28"
            y1="170"
            x2="180"
            y2="170"
            stroke={
              kind === "maze" || kind === "flashcards" || kind === "balloon"
                ? "#C5EF54"
                : "#202020"
            }
            strokeWidth="4"
          />
          <text
            x="28"
            y="206"
            fill={
              kind === "maze" || kind === "flashcards" || kind === "balloon"
                ? "#929292"
                : "#202020"
            }
            fontFamily="monospace"
            fontSize="11"
            fontWeight="700"
            letterSpacing="2"
          >
            YAMAN STUDIO · ARCADE
          </text>
        </g>
      )}
    </svg>
  );
}
