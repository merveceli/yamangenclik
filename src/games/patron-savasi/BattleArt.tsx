"use client";

import type { BossPhaseId } from "./logic";

export type KnightPose = "idle" | "attack" | "hurt" | "victory" | "defeat";
export type BossPose = "idle" | "hit" | "attack" | "victory" | "defeat";

/**
 * Stylish indie-RPG knight illustration (sword + crest shield + flowing cape).
 * Structured with named SVG groups so CSS animations articulate the sword, shield, and cape.
 */
export function KnightSvg({ pose }: { pose: KnightPose }) {
  return (
    <svg
      viewBox="0 0 240 260"
      className={`ps-knight-svg ps-knight-svg--${pose}`}
      role="img"
      aria-label="Şövalye karakteri"
    >
      <defs>
        <linearGradient id="psArmor" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#d9e4f2" />
          <stop offset="48%" stopColor="#8fa3bd" />
          <stop offset="100%" stopColor="#46566e" />
        </linearGradient>
        <linearGradient id="psArmorDark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4d5c78" />
          <stop offset="100%" stopColor="#262c3d" />
        </linearGradient>
        <linearGradient id="psCape" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#7c3aed" />
          <stop offset="55%" stopColor="#4c1d95" />
          <stop offset="100%" stopColor="#2e1065" />
        </linearGradient>
        <linearGradient id="psGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="50%" stopColor="#eab308" />
          <stop offset="100%" stopColor="#92400e" />
        </linearGradient>
        <linearGradient id="psBlade" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="45%" stopColor="#a5f3fc" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>
        <linearGradient id="psShieldFace" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#312e81" />
          <stop offset="100%" stopColor="#1e1b4b" />
        </linearGradient>
        <filter id="psCyanGlow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="3.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Flowing Cape */}
      <g className="ps-k-cape">
        <path
          d="M92 96 C58 118 32 174 28 232 C58 218 82 224 106 238 C108 190 112 138 112 96 Z"
          fill="url(#psCape)"
          stroke="#1e1038"
          strokeWidth="3"
        />
        <path
          d="M84 112 C62 146 48 186 44 218"
          stroke="rgba(196,181,253,0.34)"
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
        />
      </g>

      {/* Legs & Armored Greaves */}
      <g className="ps-k-legs">
        <path d="M98 176 L88 234 L108 234 L116 180 Z" fill="url(#psArmorDark)" stroke="#1a2030" strokeWidth="2.5" />
        <path d="M126 176 L136 234 L156 234 L144 180 Z" fill="url(#psArmor)" stroke="#1a2030" strokeWidth="2.5" />
        {/* Boots */}
        <path d="M84 226 H112 L116 242 H80 Z" fill="#2c3547" stroke="#151924" strokeWidth="2.5" />
        <path d="M134 226 H162 L168 242 H132 Z" fill="#3a465c" stroke="#151924" strokeWidth="2.5" />
        {/* Knee trims */}
        <circle cx="101" cy="202" r="6" fill="url(#psGold)" stroke="#451a03" strokeWidth="1.5" />
        <circle cx="143" cy="202" r="6" fill="url(#psGold)" stroke="#451a03" strokeWidth="1.5" />
      </g>

      {/* Shield Arm (front-left) */}
      <g className="ps-k-shield">
        <path
          d="M66 124 L116 124 L112 178 C108 196 92 208 91 208 C90 208 74 196 70 178 Z"
          fill="url(#psShieldFace)"
          stroke="url(#psGold)"
          strokeWidth="6"
          strokeLinejoin="round"
        />
        <path
          d="M91 138 L98 154 L112 156 L100 166 L103 182 L91 174 L79 182 L82 166 L70 156 L84 154 Z"
          fill="url(#psGold)"
        />
        <path
          d="M72 132 L110 132"
          stroke="rgba(165,243,252,0.55)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </g>

      {/* Torso / Cuirass */}
      <g className="ps-k-torso">
        <path
          d="M88 102 L152 102 L148 178 L92 178 Z"
          fill="url(#psArmor)"
          stroke="#1a2232"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {/* Chest emblem sash */}
        <path
          d="M98 106 L142 106 L138 152 L120 166 L102 152 Z"
          fill="#3b2678"
          stroke="url(#psGold)"
          strokeWidth="2.5"
        />
        <polygon points="120,118 128,134 120,148 112,134" fill="#67e8f9" filter="url(#psCyanGlow)" />
        {/* Belt */}
        <rect x="90" y="166" width="60" height="14" rx="4" fill="#2e1f14" stroke="#18100a" strokeWidth="2" />
        <rect x="112" y="164" width="16" height="18" rx="3" fill="url(#psGold)" stroke="#451a03" strokeWidth="1.8" />
        {/* Layered Pauldrons */}
        <ellipse cx="86" cy="112" rx="18" ry="15" fill="url(#psArmor)" stroke="#1b2333" strokeWidth="2.5" />
        <ellipse cx="152" cy="112" rx="20" ry="16" fill="url(#psArmor)" stroke="#1b2333" strokeWidth="2.5" />
        <path d="M138 106 C148 102 162 104 166 112" stroke="url(#psGold)" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      </g>

      {/* Enchanted Broadsword Arm (right side pointing toward boss) */}
      <g className="ps-k-sword">
        {/* Armored forearm */}
        <path d="M150 116 L176 138 L166 148 L142 126 Z" fill="url(#psArmor)" stroke="#182030" strokeWidth="2.5" />
        {/* Gauntlet */}
        <circle cx="172" cy="142" r="10" fill="url(#psGold)" stroke="#451a03" strokeWidth="2" />
        {/* Sword hilt & crossguard */}
        <g transform="translate(172 142) rotate(-42)">
          <rect x="-5" y="4" width="10" height="24" rx="3" fill="#4c1d95" stroke="#1e1038" strokeWidth="2" />
          <circle cx="0" cy="30" r="6" fill="url(#psGold)" stroke="#451a03" strokeWidth="1.8" />
          <path d="M-20 -2 L20 -2 L16 6 L-16 6 Z" fill="url(#psGold)" stroke="#451a03" strokeWidth="2" />
          {/* Glowing blade */}
          <path
            d="M-8 -2 L-6 -96 L0 -116 L6 -96 L8 -2 Z"
            fill="url(#psBlade)"
            stroke="#0e7490"
            strokeWidth="2.2"
            filter="url(#psCyanGlow)"
          />
          <line x1="0" y1="-8" x2="0" y2="-102" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      </g>

      {/* Helmet & Glowing Visor */}
      <g className="ps-k-head">
        {/* Heroic Plume */}
        <path
          d="M112 36 C86 12 62 28 58 46 C76 40 94 42 108 50 Z"
          fill="#a855f7"
          stroke="#2e1065"
          strokeWidth="2.5"
        />
        <path
          d="M108 38 C94 22 76 26 68 38"
          stroke="#e9d5ff"
          strokeWidth="2.5"
          fill="none"
          strokeLinecap="round"
        />
        {/* Helmet Dome */}
        <path
          d="M90 66 C90 36 150 36 150 66 L152 102 C142 110 128 112 120 112 C112 112 98 110 88 102 Z"
          fill="url(#psArmor)"
          stroke="#182030"
          strokeWidth="3"
        />
        {/* Gold crest ridge */}
        <path d="M120 38 L120 68" stroke="url(#psGold)" strokeWidth="6" strokeLinecap="round" />
        {/* Visor slit */}
        <path
          d="M96 74 L148 70 L146 92 L98 92 Z"
          fill="#0f172a"
          stroke="#1e293b"
          strokeWidth="2"
        />
        {/* Glowing cyan knight eyes */}
        <g className="ps-k-eyes" filter="url(#psCyanGlow)">
          <rect x="114" y="79" width="11" height="5" rx="2.5" fill="#67e8f9" />
          <rect x="132" y="77" width="11" height="5" rx="2.5" fill="#67e8f9" />
        </g>
        {/* Side rivet */}
        <circle cx="96" cy="84" r="3" fill="url(#psGold)" />
      </g>
    </svg>
  );
}

/**
 * Large, imposing indie-RPG boss: Grammar Goblin / Kelime Canavarı.
 * Visual cracks, eye color, and raging aura evolve dynamically across HP phases!
 */
export function GoblinBossSvg({ pose, bossPhase }: { pose: BossPose; bossPhase: BossPhaseId }) {
  const isDamaged = bossPhase === "damaged" || bossPhase === "enraged" || bossPhase === "critical";
  const isEnraged = bossPhase === "enraged" || bossPhase === "critical";
  const isCritical = bossPhase === "critical";

  const eyeColor = isCritical ? "#ff2d55" : isEnraged ? "#ff5252" : isDamaged ? "#fb923c" : "#c084fc";
  const coreColor = isCritical ? "#ff2d55" : isEnraged ? "#ef4444" : "#a855f7";

  return (
    <svg
      viewBox="0 0 300 300"
      className={`ps-boss-svg ps-boss-svg--${pose} ps-boss-svg--phase-${bossPhase}`}
      role="img"
      aria-label="Grammar Goblin boss karakteri"
    >
      <defs>
        <linearGradient id="psBossSkin" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={isEnraged ? "#4d2f52" : "#3d5a46"} />
          <stop offset="55%" stopColor={isEnraged ? "#331a38" : "#263b2d"} />
          <stop offset="100%" stopColor="#16141f" />
        </linearGradient>
        <linearGradient id="psBossCloak" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3b0764" />
          <stop offset="65%" stopColor="#1f0b2e" />
          <stop offset="100%" stopColor="#0d0614" />
        </linearGradient>
        <linearGradient id="psBossArmor" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#52525b" />
          <stop offset="50%" stopColor="#27272a" />
          <stop offset="100%" stopColor="#09090b" />
        </linearGradient>
        <linearGradient id="psStaffGem" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f5d0fe" />
          <stop offset="45%" stopColor={coreColor} />
          <stop offset="100%" stopColor="#581c87" />
        </linearGradient>
        <radialGradient id="psBossAuraGrad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={coreColor} stopOpacity={isCritical ? "0.52" : isEnraged ? "0.36" : "0.22"} />
          <stop offset="100%" stopColor={coreColor} stopOpacity="0" />
        </radialGradient>
        <filter id="psBossGlow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="4.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Boss Ambient Energy Halo */}
      <circle className="ps-b-aura" cx="158" cy="156" r={isCritical ? 128 : isEnraged ? 116 : 98} fill="url(#psBossAuraGrad)" />

      {/* Orbiting Stolen Grammar Runes */}
      <g className="ps-b-runes" fontFamily="var(--font-bricolage), sans-serif" fontWeight="800" fill={eyeColor}>
        <text x="62" y="92" fontSize="22" opacity="0.72" filter="url(#psBossGlow)">?</text>
        <text x="238" y="88" fontSize="18" opacity="0.62" filter="url(#psBossGlow)">A</text>
        <text x="246" y="198" fontSize="16" opacity="0.58" filter="url(#psBossGlow)">-ing</text>
      </g>

      {/* Enraged Lightning Shards */}
      {isEnraged && (
        <g className="ps-b-rage-sparks" stroke={eyeColor} strokeWidth="3" fill="none" strokeLinecap="round" filter="url(#psBossGlow)">
          <polyline points="90,52 104,76 92,90" />
          <polyline points="222,50 208,74 222,88" />
          <polyline points="236,136 254,148 242,164" />
        </g>
      )}

      {/* Tattered Arcane Cloak */}
      <g className="ps-b-cloak">
        <path
          d="M114 114 C166 96 226 118 246 184 L264 268 L224 252 L202 276 L176 258 L142 278 L112 248 C108 202 108 152 114 114 Z"
          fill="url(#psBossCloak)"
          stroke="#0f0518"
          strokeWidth="3.5"
        />
      </g>

      {/* Heavy Legs & Clawed Boots */}
      <g className="ps-b-legs">
        <path d="M124 218 L110 272 L144 272 L154 220 Z" fill="url(#psBossArmor)" stroke="#0b0812" strokeWidth="3" />
        <path d="M174 218 L188 272 L224 272 L206 220 Z" fill="url(#psBossArmor)" stroke="#0b0812" strokeWidth="3" />
        <path d="M100 264 H146 L142 280 H92 Z" fill="#18181b" stroke="#09090b" strokeWidth="2.5" />
        <path d="M184 264 H232 L236 280 H180 Z" fill="#18181b" stroke="#09090b" strokeWidth="2.5" />
      </g>

      {/* War Staff / Rune Club (left side aimed toward knight) */}
      <g className="ps-b-staff">
        <g transform="translate(86 168) rotate(-22)">
          <rect x="-7" y="-58" width="14" height="168" rx="6" fill="#2b1c12" stroke="#120b06" strokeWidth="3" />
          {/* Spiked collar */}
          <path d="M-22 -46 L22 -46 L18 -32 L-18 -32 Z" fill="url(#psBossArmor)" stroke="#09090b" strokeWidth="2.5" />
          <polygon points="-24,-40 -34,-50 -16,-48" fill="#a1a1aa" />
          <polygon points="24,-40 34,-50 16,-48" fill="#a1a1aa" />
          {/* Glowing crystal orb */}
          <polygon
            points="0,-96 22,-72 16,-46 -16,-46 -22,-72"
            fill="url(#psStaffGem)"
            stroke="#f5d0fe"
            strokeWidth="2.2"
            filter="url(#psBossGlow)"
          />
          <polygon points="0,-84 10,-68 0,-56 -10,-68" fill="rgba(255,255,255,0.45)" />
        </g>
        {/* Clawed grip hand */}
        <circle cx="96" cy="184" r="14" fill="url(#psBossSkin)" stroke="#111118" strokeWidth="2.8" />
      </g>

      {/* Massive Hunched Torso & Spiked Armor */}
      <g className="ps-b-torso">
        <path
          d="M104 114 L218 112 L228 222 L112 224 Z"
          fill="url(#psBossSkin)"
          stroke="#101218"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        {/* Iron chestplate */}
        <path
          d="M112 126 L208 124 L212 188 L162 214 L116 188 Z"
          fill="url(#psBossArmor)"
          stroke="#09090b"
          strokeWidth="3"
        />
        {/* Glowing rune core inside chest */}
        <polygon
          points="162,138 182,162 162,190 142,162"
          fill={coreColor}
          stroke="#f5d0fe"
          strokeWidth="2"
          filter="url(#psBossGlow)"
        />
        <polygon points="162,148 172,162 162,178 152,162" fill="#ffffff" opacity="0.58" />

        {/* Armor cracks revealed at Damaged / Enraged / Critical phases */}
        {isDamaged && (
          <g stroke={eyeColor} strokeWidth="2.6" fill="none" strokeLinecap="round" filter="url(#psBossGlow)">
            <polyline points="122,140 136,154 128,172" />
            <polyline points="198,136 186,156 196,178" />
            {isEnraged && <polyline points="148,186 160,202 174,194" />}
          </g>
        )}

        {/* Spiked Shoulder Pauldrons */}
        <g>
          <path
            d="M84 118 C88 86 130 88 134 124 C118 134 94 134 84 118 Z"
            fill="url(#psBossArmor)"
            stroke="#09090b"
            strokeWidth="3"
          />
          <polygon points="94,96 80,68 108,88" fill="#71717a" stroke="#18181b" strokeWidth="2" />
          <path
            d="M196 122 C202 84 246 86 248 122 C232 138 206 138 196 122 Z"
            fill="url(#psBossArmor)"
            stroke="#09090b"
            strokeWidth="3"
          />
          <polygon points="236,96 254,68 222,88" fill="#71717a" stroke="#18181b" strokeWidth="2" />
        </g>

        {/* Right arm with heavy gauntlet */}
        <path d="M218 130 L248 178 L228 196 L202 152 Z" fill="url(#psBossSkin)" stroke="#0f1117" strokeWidth="3" />
        <circle cx="236" cy="192" r="15" fill="url(#psBossArmor)" stroke="#09090b" strokeWidth="2.8" />
      </g>

      {/* Goblin Head, Long Pointed Ears, Horned Crown & Glowing Eyes */}
      <g className="ps-b-head">
        {/* Pointed goblin ears */}
        <path d="M124 88 L72 64 L108 104 Z" fill="url(#psBossSkin)" stroke="#111118" strokeWidth="3" />
        <path d="M196 88 L252 62 L212 106 Z" fill="url(#psBossSkin)" stroke="#111118" strokeWidth="3" />
        {/* Head */}
        <path
          d="M114 82 C114 48 206 48 206 82 L202 126 C188 138 132 138 118 126 Z"
          fill="url(#psBossSkin)"
          stroke="#101218"
          strokeWidth="3.5"
        />
        {/* Jagged Dark Crown & Horns */}
        <path
          d="M112 72 L120 34 L142 58 L160 24 L178 58 L200 34 L208 72 Z"
          fill="url(#psBossArmor)"
          stroke="#09090b"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <polygon points="160,36 168,54 160,64 152,54" fill={coreColor} filter="url(#psBossGlow)" />

        {/* Angry brow */}
        <path d="M122 86 L152 96" stroke="#0c0e14" strokeWidth="5" strokeLinecap="round" />
        <path d="M198 86 L168 96" stroke="#0c0e14" strokeWidth="5" strokeLinecap="round" />

        {/* Menacing Glowing Eyes */}
        <g filter="url(#psBossGlow)">
          <polygon points="126,94 150,100 144,108 126,104" fill={eyeColor} />
          <polygon points="194,94 170,100 176,108 194,104" fill={eyeColor} />
        </g>

        {/* Fanged Scowl */}
        <path d="M132 122 Q160 112 188 122" stroke="#0b0c12" strokeWidth="4" fill="none" strokeLinecap="round" />
        <polygon points="138,120 144,112 148,119" fill="#f4f4f5" />
        <polygon points="172,119 176,112 182,120" fill="#f4f4f5" />
      </g>
    </svg>
  );
}

/**
 * Dramatic glowing energy slash wave launched by the knight's broadsword.
 */
export function SlashWaveSvg() {
  return (
    <svg viewBox="0 0 180 140" className="ps-slash-vfx" aria-hidden="true">
      <defs>
        <linearGradient id="psSlashGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="45%" stopColor="#67e8f9" />
          <stop offset="100%" stopColor="#a855f7" />
        </linearGradient>
      </defs>
      <path
        d="M24 14 C112 18 158 58 148 126 C126 78 88 46 24 38 Z"
        fill="url(#psSlashGrad)"
      />
      <path
        d="M12 52 C84 52 124 80 124 128 C102 92 66 72 12 68 Z"
        fill="rgba(255,255,255,0.82)"
      />
    </svg>
  );
}

/**
 * Menacing crimson-violet shockwave fired by the Grammar Goblin boss.
 */
export function BossBlastSvg() {
  return (
    <svg viewBox="0 0 200 100" className="ps-blast-vfx" aria-hidden="true">
      <defs>
        <linearGradient id="psBlastGrad" x1="1" y1="0.5" x2="0" y2="0.5">
          <stop offset="0%" stopColor="#f5d0fe" />
          <stop offset="35%" stopColor="#c084fc" />
          <stop offset="75%" stopColor="#ef4444" />
          <stop offset="100%" stopColor="#7f1d1d" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon
        points="194,48 136,16 146,38 78,12 96,42 18,48 96,58 74,88 146,62 136,84"
        fill="url(#psBlastGrad)"
      />
      <polygon points="184,48 118,34 62,48 118,62" fill="rgba(255,255,255,0.75)" />
    </svg>
  );
}
