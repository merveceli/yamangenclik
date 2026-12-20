"use client";

import Mascot from "@/components/Mascot";
import type { EquippedBySlot, OffsetsByItem } from "@/data/mascotShop";

export default function MascotLayerPreview({
  equipped,
  offsets,
  className = "",
}: {
  equipped: EquippedBySlot;
  offsets?: OffsetsByItem;
  className?: string;
}) {
  return <Mascot equipped={equipped} offsets={offsets} className={className} />;
}
