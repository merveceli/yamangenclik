"use client";

import { useState } from "react";
import {
  MASCOT_BASE_SRC,
  MASCOT_BASE_Z,
  MASCOT_ITEM_MAP,
  MASCOT_STAGE_SIZE,
  isSlotBlockedByHelmet,
  type EquippedBySlot,
  type MascotItem,
  type OffsetsByItem,
} from "@/data/mascotShop";

export interface CalibrationTransform {
  x: number;
  y: number;
  scale: number;
}

export interface MascotProps {
  equipped: EquippedBySlot;
  offsets?: OffsetsByItem;
  calibrationOverrides?: Record<string, CalibrationTransform>;
  selectedItemId?: string | null;
  crop?: "full" | "head-body";
  bounce?: boolean;
  className?: string;
}

function MascotLayerImage({
  src,
  alt,
  style,
  isSelected,
}: {
  src: string;
  alt: string;
  style: React.CSSProperties;
  isSelected?: boolean;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div
      style={style}
      className={`pointer-events-none select-none ${
        isSelected
          ? "ring-2 ring-[#FF7139] ring-offset-2 ring-offset-transparent rounded-xl"
          : ""
      }`}
    >
      {failed ? (
        <div
          aria-label={alt}
          className="w-full h-full rounded-2xl bg-slate-600/35 border border-slate-500/40"
        />
      ) : (
        <img
          src={src}
          alt={alt}
          draggable={false}
          onError={() => setFailed(true)}
          className="w-full h-full object-contain block"
        />
      )}
    </div>
  );
}

export default function Mascot({
  equipped,
  offsets,
  calibrationOverrides,
  selectedItemId,
  crop = "full",
  bounce = false,
  className = "",
}: MascotProps) {
  const activeItems: MascotItem[] = [];

  (["sapka", "gozluk", "kulaklik", "kiyafet"] as const).forEach((slot) => {
    if (isSlotBlockedByHelmet(slot, equipped)) return;
    const itemId = equipped[slot];
    if (!itemId) return;
    const item = MASCOT_ITEM_MAP[itemId];
    if (item) activeItems.push(item);
  });

  const sortedItems = [...activeItems].sort((a, b) => a.z - b.z);
  const behindItems = sortedItems.filter((item) => item.z < MASCOT_BASE_Z);
  const frontItems = sortedItems.filter((item) => item.z > MASCOT_BASE_Z);

  const renderItem = (item: MascotItem) => {
    const cal = calibrationOverrides?.[item.id];
    const baseX = cal?.x ?? item.x;
    const baseY = cal?.y ?? item.y;
    const baseScale = cal?.scale ?? item.scale;

    const offset = offsets?.[item.id];
    const finalX = baseX + (offset?.dx ?? 0);
    const finalY = baseY + (offset?.dy ?? 0);
    const finalScale = baseScale * (offset?.scale ?? 1);

    const sizePct = finalScale * 100;
    const leftPct = (finalX / MASCOT_STAGE_SIZE) * 100;
    const topPct = (finalY / MASCOT_STAGE_SIZE) * 100;

    return (
      <MascotLayerImage
        key={item.id}
        src={item.src}
        alt={item.name}
        isSelected={selectedItemId === item.id}
        style={{
          position: "absolute",
          left: `${leftPct}%`,
          top: `${topPct}%`,
          width: `${sizePct}%`,
          height: `${sizePct}%`,
          transform: "translate(-50%, -50%)",
          zIndex: item.z,
        }}
      />
    );
  };

  return (
    <div
      className={`relative aspect-square w-full overflow-hidden ${
        bounce ? "motion-safe:animate-[mascotBounce_320ms_ease-out]" : ""
      } ${className}`}
    >
      <div
        className={`relative w-full h-full ${
          crop === "head-body" ? "scale-[1.18] translate-y-[4%]" : ""
        }`}
      >
        {behindItems.map(renderItem)}

        <MascotLayerImage
          src={MASCOT_BASE_SRC}
          alt="Maskot"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            zIndex: MASCOT_BASE_Z,
          }}
        />

        {frontItems.map(renderItem)}
      </div>
    </div>
  );
}
