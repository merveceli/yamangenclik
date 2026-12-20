"use client";

import { useCallback, useEffect, useState } from "react";
import {
  FREE_ITEM_IDS,
  MASCOT_ITEM_MAP,
  MASCOT_STAGE_SIZE,
  type EquippedBySlot,
  type ItemOffset,
  type MascotSlot,
  type OffsetsByItem,
} from "@/data/mascotShop";

const STORAGE_KEY = "mascotShopState_v2";
const MAX_OFFSET_PX = Math.round(MASCOT_STAGE_SIZE * 0.08); // ±128px (±8%)
const MIN_SCALE_MULT = 0.85;
const MAX_SCALE_MULT = 1.15;

export interface MascotShopState {
  balance: number;
  ownedIds: string[];
  equippedBySlot: EquippedBySlot;
  offsetsByItem: OffsetsByItem;
}

const DEFAULT_STATE: MascotShopState = {
  balance: 120,
  ownedIds: [...FREE_ITEM_IDS],
  equippedBySlot: {},
  offsetsByItem: {},
};

function clampOffset(offset: ItemOffset): ItemOffset {
  let dx = Math.max(-MAX_OFFSET_PX, Math.min(MAX_OFFSET_PX, offset.dx));
  let dy = Math.max(-MAX_OFFSET_PX, Math.min(MAX_OFFSET_PX, offset.dy));
  let scale = Math.max(MIN_SCALE_MULT, Math.min(MAX_SCALE_MULT, offset.scale));

  // Gentle snap to center
  if (Math.abs(dx) < 8) dx = 0;
  if (Math.abs(dy) < 8) dy = 0;
  if (Math.abs(scale - 1) < 0.02) scale = 1;

  return {
    dx: Math.round(dx),
    dy: Math.round(dy),
    scale: Number(scale.toFixed(3)),
  };
}

function loadState(initialBalance?: number): MascotShopState {
  if (typeof window === "undefined") {
    return {
      ...DEFAULT_STATE,
      balance: initialBalance ?? DEFAULT_STATE.balance,
    };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_STATE,
        balance: initialBalance ?? DEFAULT_STATE.balance,
      };
    }
    const parsed = JSON.parse(raw) as Partial<MascotShopState>;
    return {
      balance:
        typeof parsed.balance === "number"
          ? parsed.balance
          : (initialBalance ?? DEFAULT_STATE.balance),
      ownedIds: Array.isArray(parsed.ownedIds)
        ? Array.from(new Set([...FREE_ITEM_IDS, ...parsed.ownedIds]))
        : [...FREE_ITEM_IDS],
      equippedBySlot:
        parsed.equippedBySlot && typeof parsed.equippedBySlot === "object"
          ? parsed.equippedBySlot
          : {},
      offsetsByItem:
        parsed.offsetsByItem && typeof parsed.offsetsByItem === "object"
          ? parsed.offsetsByItem
          : {},
    };
  } catch {
    return {
      ...DEFAULT_STATE,
      balance: initialBalance ?? DEFAULT_STATE.balance,
    };
  }
}

export function useMascotShop(initialBalance?: number) {
  const [state, setState] = useState<MascotShopState>(() =>
    loadState(initialBalance)
  );
  const [previewItemId, setPreviewItemId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage errors
    }
  }, [state]);

  const effectiveEquipped: EquippedBySlot = (() => {
    if (!previewItemId) return state.equippedBySlot;
    const item = MASCOT_ITEM_MAP[previewItemId];
    if (!item) return state.equippedBySlot;
    return {
      ...state.equippedBySlot,
      [item.slot]: item.id,
    };
  })();

  const equipItem = useCallback((itemId: string) => {
    const item = MASCOT_ITEM_MAP[itemId];
    if (!item) return;
    setPreviewItemId(null);
    setState((prev) => ({
      ...prev,
      equippedBySlot: {
        ...prev.equippedBySlot,
        [item.slot]: item.id,
      },
    }));
  }, []);

  const unequipSlot = useCallback((slot: MascotSlot) => {
    setPreviewItemId((prevId) => {
      if (!prevId) return null;
      const item = MASCOT_ITEM_MAP[prevId];
      return item?.slot === slot ? null : prevId;
    });
    setState((prev) => {
      const next = { ...prev.equippedBySlot };
      delete next[slot];
      return { ...prev, equippedBySlot: next };
    });
  }, []);

  const buyItem = useCallback((itemId: string): boolean => {
    const item = MASCOT_ITEM_MAP[itemId];
    if (!item) return false;
    let success = false;
    setState((prev) => {
      if (prev.ownedIds.includes(item.id) || prev.balance < item.price) {
        return prev;
      }
      success = true;
      return {
        ...prev,
        balance: prev.balance - item.price,
        ownedIds: [...prev.ownedIds, item.id],
        equippedBySlot: {
          ...prev.equippedBySlot,
          [item.slot]: item.id,
        },
      };
    });
    if (success) setPreviewItemId(null);
    return success;
  }, []);

  const setItemOffset = useCallback((itemId: string, offset: ItemOffset) => {
    const clamped = clampOffset(offset);
    setState((prev) => ({
      ...prev,
      offsetsByItem: {
        ...prev.offsetsByItem,
        [itemId]: clamped,
      },
    }));
  }, []);

  const resetItemOffset = useCallback((itemId: string) => {
    setState((prev) => {
      const next = { ...prev.offsetsByItem };
      delete next[itemId];
      return { ...prev, offsetsByItem: next };
    });
  }, []);

  return {
    state,
    previewItemId,
    setPreviewItemId,
    effectiveEquipped,
    equipItem,
    unequipSlot,
    buyItem,
    setItemOffset,
    resetItemOffset,
  };
}
