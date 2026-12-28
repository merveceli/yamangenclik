"use client";

import React, { useState } from "react";
import type { GameItem } from "@/data/gamesCatalog";
import { GameCover, type GameCoverKind } from "@/components/art/YamanVisuals";

interface GameSceneArtProps {
  game: GameItem;
  className?: string;
  locked?: boolean;
  zoomOnHover?: boolean;
  objectPosition?: string;
}

export default function GameSceneArt({
  game,
  className = "",
  locked = false,
  zoomOnHover = true,
  objectPosition = "center",
}: GameSceneArtProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const mediaClass = [
    "w-full h-full object-cover",
    zoomOnHover
      ? "transition-transform duration-300 ease-out motion-safe:group-hover:scale-[1.04]"
      : "",
    locked ? "grayscale opacity-60" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  if (game.image && failedSrc !== game.image) {
    return (
      <div className="w-full h-full bg-[#F5EFE0]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={game.image}
          alt={game.title}
          className={mediaClass}
          style={{ objectPosition }}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(game.image ?? null)}
        />
      </div>
    );
  }

  const coverKinds: Record<string, GameCoverKind> = {
    listen_find: "listen",
    word_hunt: "hunt",
    matching: "matching",
    quick_fill: "speed",
    "hafiza-kartlari": "memory",
    "labirent-avcisi": "maze",
    "ucak-yolculugu": "airplane",
    "balon-patlat": "balloon",
    "kostebek-yakala": "mole",
    flashcards: "flashcards",
    letter_order: "unscramble",
    quiz_marathon: "quiz",
  };
  const coverKind = coverKinds[game.slug];
  if (coverKind) {
    return (
      <div className={`w-full h-full ${locked ? "grayscale opacity-60" : ""}`}>
        <GameCover kind={coverKind} title={game.title} className="w-full h-full" />
      </div>
    );
  }

  return (
    <svg
      viewBox="0 0 1600 1000"
      className={mediaClass}
      role="img"
      aria-label={game.title}
      preserveAspectRatio="xMidYMid slice"
    >
      {game.svgKey === "listen_find" && <ListenFindSvg />}
      {game.svgKey === "quick_fill" && <QuickFillSvg />}
      {game.svgKey === "matching" && <MatchingSvg />}
      {game.svgKey === "quiz_marathon" && <QuizMarathonSvg />}
      {game.svgKey === "word_test" && <WordTestSvg />}
      {game.svgKey === "short_answer" && <ShortAnswerSvg />}
      {game.svgKey === "pull_block" && <PullBlockSvg />}
      {game.svgKey === "kart_race" && <KartRaceSvg />}
      {game.svgKey === "boss_battle" && <BossBattleSvg />}
    </svg>
  );
}

function ListenFindSvg() {
  return (
    <g>
      <rect width="1600" height="1000" fill="#202020" />
      <rect x="0" y="740" width="1600" height="260" fill="#202020" />
      <circle cx="1180" cy="480" r="380" fill="#202020" />
      <circle cx="1180" cy="480" r="260" fill="#FF7139" />
      {/* Sound wave arcs */}
      <path
        d="M 880 360 Q 820 480 880 600"
        fill="none"
        stroke="#FF7139"
        strokeWidth="16"
        strokeLinecap="round"
      />
      <path
        d="M 820 310 Q 740 480 820 650"
        fill="none"
        stroke="#C5EF54"
        strokeWidth="14"
        strokeLinecap="round"
        opacity="0.85"
      />
      {/* Headphones */}
      <path
        d="M 990 480 C 990 290 1370 290 1370 480"
        fill="none"
        stroke="#202020"
        strokeWidth="56"
        strokeLinecap="round"
      />
      <path
        d="M 990 480 C 990 290 1370 290 1370 480"
        fill="none"
        stroke="#FF7139"
        strokeWidth="36"
        strokeLinecap="round"
      />
      <rect
        x="930"
        y="430"
        width="105"
        height="175"
        rx="44"
        fill="#FF7139"
        stroke="#202020"
        strokeWidth="14"
      />
      <rect
        x="1325"
        y="430"
        width="105"
        height="175"
        rx="44"
        fill="#FF7139"
        stroke="#202020"
        strokeWidth="14"
      />
      {/* Four floating blank answer bubbles */}
      <rect x="860" y="700" width="140" height="72" rx="36" fill="#FF7139" stroke="#202020" strokeWidth="10" />
      <rect x="1025" y="720" width="140" height="72" rx="36" fill="#FF7139" stroke="#202020" strokeWidth="10" />
      <rect x="1190" y="700" width="140" height="72" rx="36" fill="#C5EF54" stroke="#202020" strokeWidth="10" />
      <rect x="1355" y="720" width="140" height="72" rx="36" fill="#FF7139" stroke="#202020" strokeWidth="10" />
    </g>
  );
}

function QuickFillSvg() {
  return (
    <g>
      <rect width="1600" height="1000" fill="#202020" />
      <rect x="0" y="760" width="1600" height="240" fill="#202020" />
      <circle cx="1180" cy="500" r="360" fill="#202020" />
      {/* Wooden board */}
      <rect
        x="790"
        y="370"
        width="690"
        height="250"
        rx="36"
        fill="#8C583A"
        stroke="#202020"
        strokeWidth="16"
      />
      <rect
        x="820"
        y="400"
        width="630"
        height="190"
        rx="24"
        fill="#A86B46"
      />
      {/* Blank sentence strip blocks */}
      <rect x="855" y="455" width="150" height="80" rx="18" fill="#F6F3EA" stroke="#202020" strokeWidth="10" />
      <rect x="1030" y="455" width="190" height="80" rx="18" fill="#FF7139" stroke="#202020" strokeWidth="12" />
      <rect x="1245" y="455" width="170" height="80" rx="18" fill="#F6F3EA" stroke="#202020" strokeWidth="10" />
      {/* Lightning spark */}
      <polygon
        points="1155,210 1080,355 1145,355 1105,470 1235,315 1165,315"
        fill="#FF7139"
        stroke="#202020"
        strokeWidth="14"
        strokeLinejoin="round"
      />
    </g>
  );
}

function MatchingSvg() {
  return (
    <g>
      <rect width="1600" height="1000" fill="#202020" />
      <rect x="0" y="720" width="1600" height="280" fill="#202020" />
      <circle cx="1160" cy="500" r="360" fill="#C5EF54" />
      {/* Left puzzle piece (coral) */}
      <path
        d="M 850 370 H 1060 V 450 C 1110 450 1110 550 1060 550 V 630 H 850 Z"
        fill="#FF7139"
        stroke="#202020"
        strokeWidth="16"
        strokeLinejoin="round"
      />
      {/* Right puzzle piece (teal) */}
      <path
        d="M 1110 370 H 1340 V 630 H 1110 V 550 C 1160 550 1160 450 1110 450 Z"
        fill="#C5EF54"
        stroke="#202020"
        strokeWidth="16"
        strokeLinejoin="round"
      />
      {/* Star burst */}
      <polygon
        points="1085,240 1105,295 1165,295 1118,330 1135,385 1085,350 1035,385 1052,330 1005,295 1065,295"
        fill="#FF7139"
        stroke="#202020"
        strokeWidth="12"
        strokeLinejoin="round"
      />
      <circle cx="1390" cy="300" r="24" fill="#FF7139" stroke="#202020" strokeWidth="8" />
      <circle cx="810" cy="690" r="20" fill="#FF7139" stroke="#202020" strokeWidth="8" />
    </g>
  );
}

function QuizMarathonSvg() {
  return (
    <g>
      <rect width="1600" height="1000" fill="#202020" />
      <rect x="0" y="680" width="1600" height="320" fill="#C5EF54" opacity="0.35" />
      {/* Winding track */}
      <path
        d="M 740 850 C 900 720 1380 760 1320 560 C 1270 400 940 430 980 260 C 1010 140 1250 150 1360 190"
        fill="none"
        stroke="#202020"
        strokeWidth="130"
        strokeLinecap="round"
      />
      <path
        d="M 740 850 C 900 720 1380 760 1320 560 C 1270 400 940 430 980 260 C 1010 140 1250 150 1360 190"
        fill="none"
        stroke="#FF7139"
        strokeWidth="96"
        strokeLinecap="round"
      />
      {/* Checkpoint flags */}
      <line x1="940" y1="680" x2="940" y2="540" stroke="#202020" strokeWidth="14" strokeLinecap="round" />
      <polygon points="945,540 1045,575 945,610" fill="#C5EF54" stroke="#202020" strokeWidth="10" />
      <line x1="1150" y1="430" x2="1150" y2="290" stroke="#202020" strokeWidth="14" strokeLinecap="round" />
      <polygon points="1155,290 1255,325 1155,360" fill="#FF7139" stroke="#202020" strokeWidth="10" />
      {/* Trophy */}
      <path
        d="M 1310 130 H 1430 V 210 C 1430 260 1310 260 1310 210 Z"
        fill="#FF7139"
        stroke="#202020"
        strokeWidth="14"
      />
      <rect x="1352" y="245" width="36" height="55" fill="#FF7139" stroke="#202020" strokeWidth="12" />
      <rect x="1325" y="295" width="90" height="28" rx="10" fill="#FF7139" stroke="#202020" strokeWidth="12" />
    </g>
  );
}

function WordTestSvg() {
  return (
    <g>
      <rect width="1600" height="1000" fill="#265496" />
      <circle cx="1160" cy="500" r="360" fill="#326EC2" />
      {/* Clipboard */}
      <rect
        x="930"
        y="220"
        width="460"
        height="580"
        rx="40"
        fill="#C5EF54"
        stroke="#202020"
        strokeWidth="16"
      />
      <rect x="975" y="280" width="370" height="475" rx="22" fill="#F6F3EA" stroke="#202020" strokeWidth="12" />
      <rect x="1080" y="185" width="160" height="65" rx="20" fill="#FF7139" stroke="#202020" strokeWidth="14" />
      {/* Checklist bars */}
      <circle cx="1040" cy="390" r="24" fill="#C5EF54" stroke="#202020" strokeWidth="8" />
      <rect x="1090" y="372" width="195" height="36" rx="14" fill="#68665F" />
      <circle cx="1040" cy="495" r="24" fill="#C5EF54" stroke="#202020" strokeWidth="8" />
      <rect x="1090" y="477" width="165" height="36" rx="14" fill="#68665F" />
      <circle cx="1040" cy="600" r="24" fill="#FF7139" stroke="#202020" strokeWidth="8" />
      <rect x="1090" y="582" width="180" height="36" rx="14" fill="#68665F" />
    </g>
  );
}

function ShortAnswerSvg() {
  return (
    <g>
      <defs>
        <linearGradient id="saCoverSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#94D2FA" />
          <stop offset="62%" stopColor="#EBF7FF" />
          <stop offset="100%" stopColor="#E4F5DE" />
        </linearGradient>
      </defs>
      <rect width="1600" height="1000" fill="url(#saCoverSky)" />
      {/* Sun & soft clouds */}
      <circle cx="1310" cy="190" r="110" fill="#FFE89C" opacity="0.72" />
      <g fill="#FFFFFF" opacity="0.88">
        <ellipse cx="260" cy="210" rx="120" ry="44" />
        <circle cx="220" cy="180" r="52" />
        <circle cx="290" cy="175" r="46" />
        <ellipse cx="1140" cy="300" rx="100" ry="36" />
        <circle cx="1110" cy="272" r="42" />
      </g>
      {/* Rolling pastel hills */}
      <ellipse cx="420" cy="980" rx="680" ry="260" fill="#A6DBA1" />
      <ellipse cx="1220" cy="1000" rx="660" ry="290" fill="#8ECF92" />
      {/* White question card */}
      <rect
        x="870"
        y="210"
        width="540"
        height="390"
        rx="48"
        fill="#FFFFFF"
        stroke="#B4DAF2"
        strokeWidth="16"
      />
      <rect x="1030" y="270" width="220" height="165" rx="34" fill="#EAF6FF" stroke="#BAE0FA" strokeWidth="10" />
      <circle cx="1140" cy="340" r="44" fill="#FF7139" />
      <path d="M 1140 296 Q 1165 268 1190 278 Q 1170 302 1140 296 Z" fill="#4CAF50" />
      <rect x="970" y="476" width="340" height="36" rx="18" fill="#1E2D3D" />
      <rect x="1040" y="530" width="200" height="24" rx="12" fill="#768A9E" opacity="0.6" />
      {/* Input card + Check button */}
      <rect
        x="870"
        y="632"
        width="540"
        height="190"
        rx="40"
        fill="#FFFFFF"
        stroke="#B4DAF2"
        strokeWidth="14"
      />
      <rect x="915" y="666" width="450" height="58" rx="18" fill="#F4F9FF" stroke="#A6CCE8" strokeWidth="8" />
      <rect x="915" y="742" width="450" height="54" rx="20" fill="#2F80ED" />
      <rect x="1060" y="760" width="160" height="18" rx="9" fill="#FFFFFF" opacity="0.92" />
    </g>
  );
}

function PullBlockSvg() {
  return (
    <g>
      <defs>
        <linearGradient id="bcCoverSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1B3F6B" />
          <stop offset="55%" stopColor="#3574B0" />
          <stop offset="100%" stopColor="#1E4670" />
        </linearGradient>
      </defs>
      <rect width="1600" height="1000" fill="url(#bcCoverSky)" />
      <ellipse cx="1140" cy="830" rx="340" ry="70" fill="#B97B39" stroke="#6E3F14" strokeWidth="14" />
      {/* Wooden tower stack */}
      <rect x="970" y="710" width="340" height="72" rx="14" fill="#E3B675" stroke="#7A4C1F" strokeWidth="12" />
      <rect x="970" y="618" width="340" height="72" rx="14" fill="#FFE070" stroke="#C9880C" strokeWidth="12" />
      <rect x="970" y="526" width="340" height="72" rx="14" fill="#D49E5A" stroke="#7A4C1F" strokeWidth="12" />
      <rect x="1030" y="434" width="340" height="72" rx="14" fill="#FFE580" stroke="#C9880C" strokeWidth="12" />
      <rect x="970" y="342" width="340" height="72" rx="14" fill="#E3B675" stroke="#7A4C1F" strokeWidth="12" />
      <rect x="970" y="250" width="340" height="72" rx="14" fill="#52D186" stroke="#186E3B" strokeWidth="12" />
      {/* Clue card top-left */}
      <rect x="820" y="120" width="600" height="90" rx="28" fill="#FFF8E8" stroke="#DEC79D" strokeWidth="12" />
      <rect x="950" y="152" width="340" height="26" rx="13" fill="#2A3A4A" opacity="0.78" />
      {/* Block highlights */}
      <rect x="1050" y="644" width="180" height="20" rx="10" fill="#4E3107" opacity="0.65" />
      <rect x="1110" y="460" width="180" height="20" rx="10" fill="#4E3107" opacity="0.65" />
    </g>
  );
}

function KartRaceSvg() {
  return (
    <g>
      <defs>
        <linearGradient id="krCoverSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1E78D6" />
          <stop offset="55%" stopColor="#69BDFF" />
          <stop offset="100%" stopColor="#C8EEFF" />
        </linearGradient>
      </defs>
      <rect width="1600" height="1000" fill="url(#krCoverSky)" />
      {/* Sun & Clouds */}
      <circle cx="1320" cy="180" r="95" fill="#FFF3B0" opacity="0.85" />
      <g fill="#FFFFFF" opacity="0.9">
        <ellipse cx="980" cy="175" rx="95" ry="34" />
        <circle cx="945" cy="150" r="42" />
        <circle cx="1010" cy="145" r="36" />
      </g>
      {/* Hills & Grass */}
      <ellipse cx="1150" cy="430" rx="680" ry="110" fill="#4ADE80" />
      <rect x="0" y="420" width="1600" height="580" fill="#22A94F" />
      {/* Perspective Road */}
      <polygon points="1090,420 1230,420 1590,1000 730,1000" fill="#373F4E" />
      {/* Red/White curbs */}
      <polygon points="1072,420 1090,420 730,1000 680,1000" fill="#EF4444" />
      <polygon points="1230,420 1248,420 1640,1000 1590,1000" fill="#EF4444" />
      {/* Dashed 3-lane dividers */}
      <polygon points="1136,440 1140,440 1030,960 1010,960" fill="#FFFFFF" opacity="0.9" />
      <polygon points="1182,440 1186,440 1310,960 1290,960" fill="#FFFFFF" opacity="0.9" />
      {/* Overhead 3-lane Answer Signboards */}
      <rect x="820" y="250" width="210" height="90" rx="22" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="10" />
      <rect x="1055" y="250" width="210" height="90" rx="22" fill="#10B981" stroke="#047857" strokeWidth="10" />
      <rect x="1290" y="250" width="210" height="90" rx="22" fill="#FEF08A" stroke="#CA8A04" strokeWidth="10" />
      <rect x="870" y="284" width="110" height="22" rx="11" fill="#334155" opacity="0.6" />
      <rect x="1105" y="284" width="110" height="22" rx="11" fill="#FFFFFF" opacity="0.9" />
      <rect x="1340" y="284" width="110" height="22" rx="11" fill="#713F12" opacity="0.6" />
      {/* Rival blue kart */}
      <rect x="1005" y="540" width="90" height="56" rx="18" fill="#2563EB" stroke="#0F172A" strokeWidth="10" />
      <circle cx="1050" cy="526" r="24" fill="#FDE047" stroke="#0F172A" strokeWidth="8" />
      {/* Player pink/red kart with turbo flames */}
      <polygon points="1115,895 1138,975 1160,895" fill="#38BDF8" />
      <polygon points="1162,895 1185,975 1208,895" fill="#38BDF8" />
      <rect x="1052" y="810" width="38" height="82" rx="12" fill="#111827" />
      <rect x="1232" y="810" width="38" height="82" rx="12" fill="#111827" />
      <rect x="1078" y="775" width="166" height="120" rx="34" fill="#EC4899" stroke="#1E293B" strokeWidth="12" />
      <rect x="1142" y="775" width="38" height="120" rx="8" fill="#FFFFFF" />
      <rect x="1070" y="795" width="182" height="28" rx="12" fill="#F472B6" stroke="#1E293B" strokeWidth="10" />
      <circle cx="1161" cy="738" r="44" fill="#FDE047" stroke="#1E293B" strokeWidth="12" />
    </g>
  );
}

function BossBattleSvg() {
  return (
    <g>
      <defs>
        <linearGradient id="psCoverBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#120B1F" />
          <stop offset="55%" stopColor="#26133B" />
          <stop offset="100%" stopColor="#3B0D24" />
        </linearGradient>
      </defs>
      <rect width="1600" height="1000" fill="url(#psCoverBg)" />
      {/* Citadel ring */}
      <circle cx="1140" cy="480" r="340" fill="none" stroke="#9333EA" strokeOpacity="0.35" strokeWidth="12" />
      <polygon points="720,760 1560,760 1600,1000 660,1000" fill="#1D132E" stroke="#A855F7" strokeOpacity="0.4" strokeWidth="8" />
      {/* Knight silhouette on left */}
      <g transform="translate(810 420)">
        <path d="M20 140 C-30 220 -20 320 0 360 L90 360 L90 140 Z" fill="#6D28D9" />
        <rect x="35" y="130" width="90" height="130" rx="16" fill="#94A3B8" stroke="#1E293B" strokeWidth="10" />
        <circle cx="80" cy="86" r="48" fill="#CBD5E1" stroke="#1E293B" strokeWidth="10" />
        <rect x="64" y="76" width="52" height="18" rx="9" fill="#38BDF8" />
        <polygon points="150,20 176,180 144,210 124,180" fill="#67E8F9" stroke="#0E7490" strokeWidth="8" />
      </g>
      {/* Energy clash slash */}
      <path d="M1010 380 Q1140 460 1190 610" fill="none" stroke="#FDE047" strokeWidth="18" strokeLinecap="round" opacity="0.85" />
      {/* Boss silhouette on right */}
      <g transform="translate(1150 280)">
        <circle cx="160" cy="240" r="190" fill="#DC2626" opacity="0.22" />
        <path d="M60 140 L100 50 L145 100 L175 30 L215 100 L260 50 L290 140 Z" fill="#27272A" stroke="#09090B" strokeWidth="10" />
        <rect x="62" y="130" width="224" height="240" rx="44" fill="#312E46" stroke="#09090B" strokeWidth="12" />
        <polygon points="96,178 150,198 140,218 96,204" fill="#FF4D6D" />
        <polygon points="252,178 198,198 208,218 252,204" fill="#FF4D6D" />
        <polygon points="174,258 204,296 174,334 144,296" fill="#C084FC" />
      </g>
      {/* Boss HP bar preview */}
      <rect x="1150" y="180" width="320" height="34" rx="12" fill="#0F0718" stroke="#F43F5E" strokeWidth="6" />
      <rect x="1164" y="191" width="210" height="12" rx="6" fill="#EF4444" />
    </g>
  );
}


