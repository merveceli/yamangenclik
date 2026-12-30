"use client";

import React from "react";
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

  if (game.image) {
    return (
      <img
        src={game.image}
        alt={game.title}
        className={mediaClass}
        style={{ objectPosition }}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
      />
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
