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
  className,
  style,
  isSelected,
}: {
  src: string;
  alt: string;
  className: string;
  style?: React.CSSProperties;
  isSelected?: boolean;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div
      style={style}
      className={`yg-mascot-layer ${className}${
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
    const offset = offsets?.[item.id];

    const hasCustomAdjustment =
      Boolean(cal) ||
      Boolean(
        offset && (offset.dx !== 0 || offset.dy !== 0 || offset.scale !== 1)
      );

    let layerStyle: React.CSSProperties | undefined;
    if (hasCustomAdjustment) {
      const calDeltaX = cal ? ((cal.x - item.x) / MASCOT_STAGE_SIZE) * 100 : 0;
      const calDeltaY = cal ? ((cal.y - item.y) / MASCOT_STAGE_SIZE) * 100 : 0;
      const calScaleFactor =
        cal && item.scale > 0 ? cal.scale / item.scale : 1;

      const offsetDeltaX = ((offset?.dx ?? 0) / MASCOT_STAGE_SIZE) * 100;
      const offsetDeltaY = ((offset?.dy ?? 0) / MASCOT_STAGE_SIZE) * 100;
      const offsetScaleFactor = offset?.scale ?? 1;

      const tx = (item.tx ?? 0) + calDeltaX + offsetDeltaX;
      const ty = (item.ty ?? 0) + calDeltaY + offsetDeltaY;
      const s = (item.fitScale ?? 1) * calScaleFactor * offsetScaleFactor;

      layerStyle = {
        zIndex: item.z,
        ["--tx" as string]: `${tx.toFixed(2)}%`,
        ["--ty" as string]: `${ty.toFixed(2)}%`,
        ["--s" as string]: `${s.toFixed(3)}`,
      };
    } else {
      layerStyle = { zIndex: item.z };
    }

    return (
      <MascotLayerImage
        key={item.id}
        src={item.src}
        alt={item.name}
        isSelected={selectedItemId === item.id}
        className={`yg-mascot-layer--${item.slot} yg-mascot-item--${item.id}`}
        style={layerStyle}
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
          className="yg-mascot-layer--base"
          style={{ zIndex: MASCOT_BASE_Z }}
        />

        {frontItems.map(renderItem)}
      </div>
    </div>
  );
}
