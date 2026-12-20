"use client";

import React from "react";

interface MascotSvgProps {
  hatId?: string;
  glassesId?: string;
  headphonesId?: string;
  outfitId?: string;
  popKey?: number;
}

/**
 * Tekil aksesuar illüstrasyonu (kartlar ve onay penceresi için).
 * Tutarlı çizgi kalınlığı (strokeWidth=2.5) ve düz vektör stili.
 */
export function AccessorySvg({
  id,
  className = "w-20 h-20",
}: {
  id: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {renderAccessoryIcon(id)}
    </svg>
  );
}

function renderAccessoryIcon(id: string) {
  switch (id) {
    // ŞAPKALAR
    case "sapka-bere":
      return (
        <g stroke="#202020" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 62 C22 36, 78 36, 78 62 Z" fill="#FF7139" />
          <rect x="18" y="60" width="64" height="14" rx="7" fill="#5243C2" />
          <circle cx="50" cy="34" r="7" fill="#FF7139" />
        </g>
      );
    case "sapka-kep":
      return (
        <g stroke="#202020" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="50,24 86,42 50,58 14,42" fill="#2A306F" />
          <path d="M30 49 V66 C30 72, 70 72, 70 66 V49" fill="#DDD7C8" />
          <line x1="78" y1="45" x2="78" y2="70" stroke="#FF7139" strokeWidth="3" />
          <circle cx="78" cy="72" r="4" fill="#FF7139" />
        </g>
      );
    case "sapka-kask":
      return (
        <g stroke="#202020" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 66 C20 30, 80 30, 80 66 Z" fill="#9AA1C8" />
          <rect x="28" y="42" width="44" height="18" rx="9" fill="#C5EF54" />
          <line x1="50" y1="22" x2="50" y2="33" stroke="#FF7139" strokeWidth="3" />
          <circle cx="50" cy="20" r="4" fill="#FF7139" />
        </g>
      );
    case "sapka-tac":
      return (
        <g stroke="#202020" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="18,70 18,34 36,50 50,26 64,50 82,34 82,70" fill="#FF7139" />
          <rect x="18" y="64" width="64" height="10" rx="4" fill="#E59A28" />
          <circle cx="50" cy="48" r="4" fill="#FF7139" />
          <circle cx="32" cy="56" r="3" fill="#C5EF54" />
          <circle cx="68" cy="56" r="3" fill="#C5EF54" />
        </g>
      );

    // GÖZLÜKLER
    case "gozluk-yuvarlak":
      return (
        <g stroke="#202020" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="33" cy="52" r="14" fill="#F6F3EA" fillOpacity="0.85" />
          <circle cx="67" cy="52" r="14" fill="#F6F3EA" fillOpacity="0.85" />
          <path d="M47 52 H53" />
          <path d="M14 48 L19 52" />
          <path d="M86 48 L81 52" />
        </g>
      );
    case "gozluk-gunes":
      return (
        <g stroke="#202020" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="16" y="40" width="28" height="22" rx="6" fill="#202020" />
          <rect x="56" y="40" width="28" height="22" rx="6" fill="#202020" />
          <path d="M44 48 H56" />
          <line x1="22" y1="46" x2="30" y2="46" stroke="#9AA1C8" strokeWidth="2" />
          <line x1="62" y1="46" x2="70" y2="46" stroke="#9AA1C8" strokeWidth="2" />
        </g>
      );
    case "gozluk-neon":
      return (
        <g stroke="#202020" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 42 H86 L80 62 H56 L50 54 L44 62 H20 Z" fill="#C5EF54" />
          <line x1="22" y1="48" x2="40" y2="48" stroke="#F6F3EA" strokeWidth="2" />
        </g>
      );
    case "gozluk-siber":
      return (
        <g stroke="#202020" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="14" y="38" width="72" height="24" rx="10" fill="#FF7139" />
          <rect x="22" y="44" width="56" height="12" rx="6" fill="#FF7139" />
          <circle cx="34" cy="50" r="3" fill="#202020" />
          <circle cx="66" cy="50" r="3" fill="#202020" />
        </g>
      );

    // KULAKLIKLAR
    case "kulaklik-klasik":
      return (
        <g stroke="#202020" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 54 C22 24, 78 24, 78 54" strokeWidth="5" stroke="#DDD7C8" />
          <rect x="14" y="48" width="14" height="24" rx="7" fill="#FF7139" />
          <rect x="72" y="48" width="14" height="24" rx="7" fill="#FF7139" />
        </g>
      );
    case "kulaklik-spor":
      return (
        <g stroke="#202020" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 54 C22 24, 78 24, 78 54" strokeWidth="5" stroke="#C5EF54" />
          <rect x="14" y="48" width="14" height="24" rx="7" fill="#202020" />
          <rect x="72" y="48" width="14" height="24" rx="7" fill="#202020" />
          <circle cx="21" cy="60" r="3" fill="#C5EF54" />
          <circle cx="79" cy="60" r="3" fill="#C5EF54" />
        </g>
      );
    case "kulaklik-oyuncu":
      return (
        <g stroke="#202020" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 54 C22 24, 78 24, 78 54" strokeWidth="5" stroke="#FF7139" />
          <rect x="13" y="46" width="16" height="26" rx="6" fill="#2A306F" />
          <rect x="71" y="46" width="16" height="26" rx="6" fill="#2A306F" />
          <path d="M21 72 Q26 82 44 82" stroke="#FF7139" strokeWidth="3" />
          <circle cx="46" cy="82" r="3.5" fill="#FF7139" />
        </g>
      );
    case "kulaklik-kristal":
      return (
        <g stroke="#202020" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 54 C22 24, 78 24, 78 54" strokeWidth="5" stroke="#FF7139" />
          <polygon points="12,56 20,42 28,56 20,72" fill="#C5EF54" />
          <polygon points="72,56 80,42 88,56 80,72" fill="#C5EF54" />
        </g>
      );

    // KIYAFETLER
    case "kiyafet-tisort":
      return (
        <g stroke="#202020" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M28 28 L14 40 L24 50 L30 44 V76 H70 V44 L76 50 L86 40 L72 28 L60 32 H40 Z" fill="#FF7139" />
          <path d="M40 28 Q50 36 60 28" fill="none" stroke="#F6F3EA" strokeWidth="2.5" />
        </g>
      );
    case "kiyafet-kapuson":
      return (
        <g stroke="#202020" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M28 28 L14 42 L24 54 L30 48 V78 H70 V48 L76 54 L86 42 L72 28 Z" fill="#C5EF54" />
          <rect x="38" y="56" width="24" height="14" rx="4" fill="#218F74" />
          <line x1="45" y1="32" x2="45" y2="46" stroke="#F6F3EA" />
          <line x1="55" y1="32" x2="55" y2="46" stroke="#F6F3EA" />
        </g>
      );
    case "kiyafet-ceket":
      return (
        <g stroke="#202020" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M28 28 L14 42 L24 54 L30 48 V78 H70 V48 L76 54 L86 42 L72 28 Z" fill="#2A306F" />
          <line x1="50" y1="32" x2="50" y2="78" stroke="#FF7139" strokeWidth="3" />
          <rect x="34" y="42" width="10" height="6" rx="2" fill="#FF7139" />
        </g>
      );
    case "kiyafet-pelerin":
      return (
        <g stroke="#202020" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M32 28 L16 78 H84 L68 28 Z" fill="#FF7139" />
          <path d="M36 28 L50 40 L64 28" fill="#FF7139" />
          <circle cx="50" cy="48" r="7" fill="#FF7139" />
        </g>
      );

    default:
      return null;
  }
}

/**
 * Katmanlı SVG Maskot Sahnesi (en az 280px yükseklik).
 * Z-sırası:
 * 1. Gövde (body)
 * 2. Kıyafet (kiyafet)
 * 3. Kafa (head)
 * 4. Gözlük (gozluk)
 * 5. Şapka (sapka)
 * 6. Kulaklık (kulaklik)
 */
export default function MascotSvg({
  hatId,
  glassesId,
  headphonesId,
  outfitId,
  popKey = 0,
}: MascotSvgProps) {
  return (
    <div className="relative flex flex-col items-center justify-center w-full">
      {/* Yumuşak Spot Işığı */}
      <div
        className="absolute top-4 w-56 h-56 rounded-full pointer-events-none"
        style={{
          background:
            "radial-gradient(circle, rgba(108,92,231,0.38) 0%, rgba(108,92,231,0) 70%)",
        }}
      />

      {/* Animasyonlu Maskot SVG (min-h-[280px]) */}
      <div
        key={popKey}
        className={`relative z-10 w-[240px] h-[280px] sm:w-[260px] sm:h-[290px] ${
          popKey > 0 ? "animate-mascot-pop" : "animate-mascot-breathe"
        }`}
      >
        <svg
          viewBox="0 0 260 290"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full"
          role="img"
          aria-label="Maskot karakter önizlemesi"
        >
          {/* 1. GÖVDE KATMANI */}
          <g id="layer-body" stroke="#202020" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            {/* Ayaklar */}
            <ellipse cx="102" cy="258" rx="14" ry="8" fill="#FF7139" />
            <ellipse cx="158" cy="258" rx="14" ry="8" fill="#FF7139" />
            {/* Gövde */}
            <rect x="74" y="150" width="112" height="104" rx="48" fill="#FF7139" />
            {/* Göbek */}
            <ellipse cx="130" cy="208" rx="34" ry="38" fill="#9AA1C8" fillOpacity="0.35" stroke="none" />
            {/* Kanatlar */}
            <path d="M74 176 C52 184, 52 224, 74 232 Z" fill="#5243C2" />
            <path d="M186 176 C208 184, 208 224, 186 232 Z" fill="#5243C2" />
          </g>

          {/* 2. KIYAFET KATMANI (Sabit gövde bağlantı noktası) */}
          {outfitId && (
            <g id="layer-outfit" transform="translate(80, 146) scale(1)">
              {renderOutfitOnMascot(outfitId)}
            </g>
          )}

          {/* 3. KAFA KATMANI */}
          <g id="layer-head" stroke="#202020" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            {/* Kulak tutamları */}
            <polygon points="82,78 72,54 98,68" fill="#5243C2" />
            <polygon points="178,78 188,54 162,68" fill="#5243C2" />
            {/* Kafa */}
            <rect x="70" y="64" width="120" height="102" rx="46" fill="#FF7139" />
            {/* Gözler */}
            <circle cx="104" cy="112" r="18" fill="#F6F3EA" />
            <circle cx="156" cy="112" r="18" fill="#F6F3EA" />
            <circle cx="107" cy="112" r="8" fill="#202020" />
            <circle cx="159" cy="112" r="8" fill="#202020" />
            <circle cx="110" cy="108" r="3" fill="#F6F3EA" stroke="none" />
            <circle cx="162" cy="108" r="3" fill="#F6F3EA" stroke="none" />
            {/* Gaga */}
            <polygon points="122,126 138,126 130,140" fill="#FF7139" />
          </g>

          {/* 4. GÖZLÜK KATMANI (Sabit göz bağlantı noktası) */}
          {glassesId && (
            <g id="layer-glasses" transform="translate(75, 60) scale(1.1)">
              {renderAccessoryIcon(glassesId)}
            </g>
          )}

          {/* 5. ŞAPKA KATMANI (Sabit tepe bağlantı noktası) */}
          {hatId && (
            <g id="layer-hat" transform="translate(75, 4) scale(1.1)">
              {renderAccessoryIcon(hatId)}
            </g>
          )}

          {/* 6. KULAKLIK KATMANI (Sabit kulak bağlantı noktası) */}
          {headphonesId && (
            <g id="layer-headphones" transform="translate(62, 42) scale(1.36)">
              {renderAccessoryIcon(headphonesId)}
            </g>
          )}
        </svg>
      </div>

      {/* Yuvarlak Platform */}
      <div
        className="w-52 h-7 -mt-4 rounded-full border border-[#DDD7C8]"
        style={{
          background:
            "linear-gradient(90deg, rgba(42,48,111,0.7) 0%, rgba(108,92,231,0.5) 50%, rgba(42,48,111,0.7) 100%)",
        }}
      />
    </div>
  );
}

function renderOutfitOnMascot(id: string) {
  switch (id) {
    case "kiyafet-tisort":
      return (
        <g stroke="#202020" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 22 H92 V96 C92 104, 8 104, 8 96 Z" fill="#C5EF54" />
          <path d="M34 22 Q50 36 66 22" fill="none" stroke="#F6F3EA" strokeWidth="3" />
        </g>
      );
    case "kiyafet-kapuson":
      return (
        <g stroke="#202020" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 22 H94 V96 C94 104, 6 104, 6 96 Z" fill="#2A306F" />
          <rect x="30" y="62" width="40" height="22" rx="6" fill="#202020" />
          <line x1="42" y1="26" x2="42" y2="48" stroke="#F6F3EA" strokeWidth="2.5" />
          <line x1="58" y1="26" x2="58" y2="48" stroke="#F6F3EA" strokeWidth="2.5" />
        </g>
      );
    case "kiyafet-ceket":
      return (
        <g stroke="#202020" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 22 H94 V96 C94 104, 6 104, 6 96 Z" fill="#202020" />
          <line x1="50" y1="22" x2="50" y2="100" stroke="#FF7139" strokeWidth="3.5" />
          <rect x="24" y="42" width="16" height="8" rx="3" fill="#FF7139" />
        </g>
      );
    case "kiyafet-pelerin":
      return (
        <g stroke="#202020" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22 L-6 102 H106 L88 22 Z" fill="#FF7139" />
          <circle cx="50" cy="46" r="9" fill="#FF7139" />
        </g>
      );
    default:
      return null;
  }
}
