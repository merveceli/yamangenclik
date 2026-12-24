"use client";

import { useState } from "react";
import {
  MASCOT_BASE_SRC,
  MASCOT_BASE_Z,
  MASCOT_ITEM_MAP,
  MASCOT_STAGE_SIZE,
  getBackgroundCss,
  isSlotBlockedByHelmet,
  type EquippedBySlot,
  type MascotItem,
  type OffsetsByItem,
} from "@/data/mascotShop";
import "./Mascot.css";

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
  showBackground?: boolean;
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
      className={`yg-mascot-layer${
        isSelected ? " yg-mascot-layer--selected" : ""
      }`}
    >
      {failed ? (
        <div aria-label={alt} className="yg-mascot-fallback" />
      ) : (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={src}
          alt={alt}
          draggable={false}
          onError={() => setFailed(true)}
          className="yg-mascot-img"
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
  showBackground = false,
  className = "",
}: MascotProps) {
  const activeItems: MascotItem[] = [];

  (["sapka", "gozluk", "kulaklik", "kiyafet"] as const).forEach((slot) => {
    if (isSlotBlockedByHelmet(slot, equipped)) return;
    const itemId = equipped[slot];
    if (!itemId) return;
    const item = MASCOT_ITEM_MAP[itemId];
    if (item && item.src) activeItems.push(item);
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
      className={`yg-mascot${bounce ? " yg-mascot--bounce" : ""}${
        className ? ` ${className}` : ""
      }`}
    >
      {showBackground && (
        <div
          className="yg-mascot-bg"
          aria-hidden="true"
          style={{ background: getBackgroundCss(equipped) }}
        />
      )}

      <div
        className={`yg-mascot-inner${
          crop === "head-body" ? " yg-mascot-inner--crop" : ""
        }`}
      >
        {behindItems.map(renderItem)}

        <MascotLayerImage
          src={MASCOT_BASE_SRC}
          alt="Bilge Baykuş Maskotu"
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
