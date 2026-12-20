"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Sora, DM_Sans } from "next/font/google";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Minus,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Star,
  X,
} from "lucide-react";
import {
  MASCOT_CATEGORIES,
  MASCOT_ITEM_MAP,
  MASCOT_MANIFEST,
  MASCOT_STAGE_SIZE,
  isSlotBlockedByHelmet,
  type MascotItem,
  type MascotRarity,
  type MascotSlot,
} from "@/data/mascotShop";
import { useMascotShop } from "@/hooks/useMascotShop";
import Mascot, { type CalibrationTransform } from "@/components/Mascot";
import CalibrationPanel from "@/components/CalibrationPanel";

const sora = Sora({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-sora",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-dm-sans",
});

const RARITY_LABEL: Record<MascotRarity, string> = {
  common: "Yaygın",
  rare: "Nadir",
  legendary: "Efsane",
};

const RARITY_CARD_STYLE: Record<MascotRarity, string> = {
  common: "border-white/10",
  rare: "border-[#FF7139] shadow-[0_0_20px_rgba(108,92,231,0.3)]",
  legendary:
    "border-[#FF7139] shadow-[0_0_24px_rgba(255,184,77,0.35)] bg-gradient-to-b from-[#202020] to-[#202020]",
};

function getDailyFeaturedItem(): MascotItem {
  const legendary = MASCOT_MANIFEST.filter((i) => i.rarity === "legendary");
  const dayIndex = Math.floor(Date.now() / 86_400_000) % legendary.length;
  return legendary[dayIndex] ?? MASCOT_MANIFEST[0];
}

export default function MascotShop({
  initialBalance,
}: {
  initialBalance?: number;
}) {
  const {
    state,
    previewItemId,
    setPreviewItemId,
    effectiveEquipped,
    equipItem,
    unequipSlot,
    buyItem,
    setItemOffset,
    resetItemOffset,
  } = useMascotShop(initialBalance);

  const [activeTab, setActiveTab] = useState<MascotSlot | "all">("all");
  const [confirmItem, setConfirmItem] = useState<MascotItem | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [bounce, setBounce] = useState(false);
  const [displayBalance, setDisplayBalance] = useState(state.balance);

  // Student fine-tuning mode (default OFF)
  const [fineTuneOpen, setFineTuneOpen] = useState(false);
  const [fineTuneItemId, setFineTuneItemId] = useState<string | null>(null);

  // Developer calibration mode (#kalibre)
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [calSelectedId, setCalSelectedId] = useState<string>(
    MASCOT_MANIFEST[0].id
  );
  const [calTransforms, setCalTransforms] = useState<
    Record<string, CalibrationTransform>
  >(() =>
    Object.fromEntries(
      MASCOT_MANIFEST.map((item) => [
        item.id,
        { x: item.x, y: item.y, scale: item.scale },
      ])
    )
  );
  const [history, setHistory] = useState<
    Record<string, CalibrationTransform>[]
  >([]);
  const [redoStack, setRedoStack] = useState<
    Record<string, CalibrationTransform>[]
  >([]);

  // Pointer tracking for calibration drag & pinch
  const stageRef = useRef<HTMLDivElement | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{
    dist: number;
    scale: number;
    midX: number;
    midY: number;
    itemX: number;
    itemY: number;
  } | null>(null);
  const dragStartRef = useRef<{
    ptrX: number;
    ptrY: number;
    itemX: number;
    itemY: number;
  } | null>(null);

  useEffect(() => {
    const checkHash = () => {
      setIsCalibrating(window.location.hash === "#kalibre");
    };
    checkHash();
    window.addEventListener("hashchange", checkHash);
    return () => window.removeEventListener("hashchange", checkHash);
  }, []);

  // Animate star balance counter
  useEffect(() => {
    if (displayBalance === state.balance) return;
    const diff = state.balance - displayBalance;
    const step = diff > 0 ? Math.max(1, Math.ceil(diff / 8)) : Math.min(-1, Math.floor(diff / 8));
    const timer = window.setTimeout(() => {
      setDisplayBalance((prev) => prev + step);
    }, 24);
    return () => window.clearTimeout(timer);
  }, [displayBalance, state.balance]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  const triggerBounce = () => {
    setBounce(false);
    window.requestAnimationFrame(() => setBounce(true));
    window.setTimeout(() => setBounce(false), 360);
  };

  const pushCalTransform = (id: string, next: CalibrationTransform) => {
    setHistory((prev) => [...prev.slice(-24), calTransforms]);
    setRedoStack([]);
    setCalTransforms((prev) => ({ ...prev, [id]: next }));
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    setRedoStack((prev) => [...prev, calTransforms]);
    setHistory((prev) => prev.slice(0, -1));
    setCalTransforms(previous);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setHistory((prev) => [...prev, calTransforms]);
    setRedoStack((prev) => prev.slice(0, -1));
    setCalTransforms(next);
  };

  // Pointer Events for calibration stage
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isCalibrating || !stageRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const t = calTransforms[calSelectedId] ?? { x: 800, y: 800, scale: 0.6 };

    if (pointersRef.current.size === 1) {
      dragStartRef.current = {
        ptrX: e.clientX,
        ptrY: e.clientY,
        itemX: t.x,
        itemY: t.y,
      };
      pinchStartRef.current = null;
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartRef.current = {
        dist: Math.max(1, dist),
        scale: t.scale,
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2,
        itemX: t.x,
        itemY: t.y,
      };
      dragStartRef.current = null;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isCalibrating || !stageRef.current) return;
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const rect = stageRef.current.getBoundingClientRect();
    const pxToStage = MASCOT_STAGE_SIZE / Math.max(1, rect.width);

    if (pointersRef.current.size === 1 && dragStartRef.current) {
      const dx = (e.clientX - dragStartRef.current.ptrX) * pxToStage;
      const dy = (e.clientY - dragStartRef.current.ptrY) * pxToStage;
      const cur = calTransforms[calSelectedId] ?? { x: 800, y: 800, scale: 0.6 };
      setCalTransforms((prev) => ({
        ...prev,
        [calSelectedId]: {
          ...cur,
          x: Math.round(dragStartRef.current!.itemX + dx),
          y: Math.round(dragStartRef.current!.itemY + dy),
        },
      }));
    } else if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const ratio = dist / pinchStartRef.current.dist;
      const newScale = Number(
        Math.max(0.15, Math.min(1.6, pinchStartRef.current.scale * ratio)).toFixed(3)
      );
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const dx = (midX - pinchStartRef.current.midX) * pxToStage;
      const dy = (midY - pinchStartRef.current.midY) * pxToStage;
      setCalTransforms((prev) => ({
        ...prev,
        [calSelectedId]: {
          x: Math.round(pinchStartRef.current!.itemX + dx),
          y: Math.round(pinchStartRef.current!.itemY + dy),
          scale: newScale,
        },
      }));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size === 0) {
      if (dragStartRef.current || pinchStartRef.current) {
        setHistory((prev) => [...prev.slice(-24), calTransforms]);
        setRedoStack([]);
      }
      dragStartRef.current = null;
      pinchStartRef.current = null;
    }
  };

  const dailyItem = useMemo(() => getDailyFeaturedItem(), []);
  const filteredItems = useMemo(
    () =>
      activeTab === "all"
        ? MASCOT_MANIFEST
        : MASCOT_MANIFEST.filter((item) => item.slot === activeTab),
    [activeTab]
  );

  // Equipped items list for student fine-tuning
  const equippedIds = Object.values(state.equippedBySlot).filter(
    Boolean
  ) as string[];
  const activeFineTuneId =
    fineTuneItemId && equippedIds.includes(fineTuneItemId)
      ? fineTuneItemId
      : equippedIds[0] ?? null;

  const stageEquipped = isCalibrating
    ? {
        ...effectiveEquipped,
        [MASCOT_ITEM_MAP[calSelectedId]?.slot ?? "sapka"]: calSelectedId,
      }
    : effectiveEquipped;

  const renderCardButton = (item: MascotItem) => {
    const isOwned = state.ownedIds.includes(item.id);
    const isEquipped = state.equippedBySlot[item.slot] === item.id;

    if (isEquipped) {
      return (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            unequipSlot(item.slot);
          }}
          className="w-full py-2.5 rounded-xl bg-[#C5EF54]/20 border border-[#C5EF54] text-[#C5EF54] text-sm font-semibold"
        >
          Takılı
        </button>
      );
    }

    if (isOwned) {
      return (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            equipItem(item.id);
            triggerBounce();
          }}
          className="w-full py-2.5 rounded-xl bg-[#FF7139] hover:bg-[#5B4BD6] text-white text-sm font-semibold transition-colors"
        >
          Tak
        </button>
      );
    }

    const missing = item.price - state.balance;
    if (missing > 0) {
      return (
        <button
          type="button"
          disabled
          className="w-full py-2.5 rounded-xl bg-white/5 text-slate-400 text-sm font-medium cursor-not-allowed"
        >
          {missing} yıldız daha lazım
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setConfirmItem(item);
        }}
        className="w-full py-2.5 rounded-xl bg-[#FF7139] hover:bg-[#F2A73B] text-[#202020] text-sm font-bold transition-colors"
      >
        Satın al · {item.price}
      </button>
    );
  };

  return (
    <div
      className={`${sora.variable} ${dmSans.variable} min-h-screen bg-[#202020] text-white font-[family-name:var(--font-dm-sans)] p-4 md:p-6 rounded-3xl`}
    >
      <style jsx global>{`
        @keyframes mascotBounce {
          0%,
          100% {
            transform: translateY(0);
          }
          45% {
            transform: translateY(-10px) scale(1.02);
          }
        }
      `}</style>

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="font-[family-name:var(--font-sora)] text-2xl md:text-3xl font-bold tracking-tight">
            Maskot Mağazası
          </h1>
          <p className="text-sm text-slate-300 mt-0.5">
            Baykuşunu tarzına göre giydir ve sahneye çık.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-[#202020] border border-[#FF7139]/40 px-4 py-2.5 rounded-2xl shadow-lg">
          <Star className="w-5 h-5 text-[#FF7139] fill-[#FF7139]" />
          <span className="font-[family-name:var(--font-sora)] text-lg font-bold tabular-nums">
            {displayBalance}
          </span>
          <span className="text-xs text-slate-300">yıldız</span>
        </div>
      </div>

      {/* Main 2-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT: Sticky Mascot Stage */}
        <div className="lg:col-span-5 lg:sticky lg:top-6 bg-[#202020] border border-white/10 rounded-3xl p-5 flex flex-col">
          <div
            ref={stageRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{ touchAction: isCalibrating ? "none" : "auto" }}
            className="relative w-full min-h-[360px] md:min-h-[420px] flex items-center justify-center rounded-2xl bg-[#202020]/70 overflow-hidden"
          >
            {/* Soft radial glow */}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(108,92,231,0.38),transparent_68%)]"
            />

            {/* Preview badge */}
            {previewItemId && !isCalibrating && (
              <span className="absolute top-3 left-3 z-20 px-3 py-1 rounded-full bg-[#FF7139] text-[#202020] text-xs font-bold">
                Önizleme
              </span>
            )}

            {/* Mascot */}
            <div className="relative z-10 w-[82%] max-w-[380px]">
              <Mascot
                equipped={stageEquipped}
                offsets={isCalibrating ? undefined : state.offsetsByItem}
                calibrationOverrides={isCalibrating ? calTransforms : undefined}
                selectedItemId={isCalibrating ? calSelectedId : null}
                bounce={bounce}
              />
            </div>

            {/* Platform & shadow */}
            <div
              aria-hidden="true"
              className="absolute bottom-4 left-1/2 -translate-x-1/2 w-[62%] h-6 rounded-full bg-black/40 blur-md"
            />
            <div
              aria-hidden="true"
              className="absolute bottom-3 left-1/2 -translate-x-1/2 w-[56%] h-3 rounded-full bg-gradient-to-r from-[#2E3585] via-[#FF7139]/60 to-[#2E3585] border border-white/15"
            />
          </div>

          {/* 4 Slot Rows */}
          <div className="mt-4 space-y-2">
            {MASCOT_CATEGORIES.map((cat) => {
              const blocked = isSlotBlockedByHelmet(cat.id, stageEquipped);
              const equippedId = state.equippedBySlot[cat.id];
              const item = equippedId ? MASCOT_ITEM_MAP[equippedId] : null;

              return (
                <div
                  key={cat.id}
                  className="flex items-center justify-between gap-3 bg-[#202020]/70 border border-white/5 rounded-xl px-3 py-2"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-[#202020] border border-white/10 overflow-hidden shrink-0 flex items-center justify-center">
                      {item && !blocked ? (
                        <img
                          src={item.src}
                          alt={item.name}
                          className="w-7 h-7 object-contain"
                        />
                      ) : (
                        <span className="text-[10px] text-slate-500">
                          {cat.label[0]}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] text-slate-400">
                        {cat.label}
                      </div>
                      <div className="text-sm font-medium truncate text-slate-100">
                        {blocked
                          ? "Kaskla kullanılamaz"
                          : item
                          ? item.name
                          : "Boş"}
                      </div>
                    </div>
                  </div>

                  {item && !blocked && (
                    <button
                      type="button"
                      onClick={() => unequipSlot(cat.id)}
                      aria-label={`${cat.label} çıkar`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Student fine-tuning toggle (optional, default OFF) */}
          {!isCalibrating && equippedIds.length > 0 && (
            <div className="mt-3">
              <button
                type="button"
                onClick={() => setFineTuneOpen((v) => !v)}
                className="w-full py-2 px-3 rounded-xl bg-[#202020]/80 hover:bg-[#202020] border border-white/10 text-xs font-medium text-slate-200 flex items-center justify-center gap-2"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                {fineTuneOpen ? "İnce ayarı kapat" : "İnce ayar"}
              </button>

              {fineTuneOpen && activeFineTuneId && (
                <div
                  className="mt-2 p-3 rounded-xl bg-[#202020] border border-white/10 space-y-2.5"
                  onKeyDown={(e) => {
                    const cur = state.offsetsByItem[activeFineTuneId] ?? {
                      dx: 0,
                      dy: 0,
                      scale: 1,
                    };
                    if (e.key === "ArrowLeft") {
                      e.preventDefault();
                      setItemOffset(activeFineTuneId, { ...cur, dx: cur.dx - 8 });
                    } else if (e.key === "ArrowRight") {
                      e.preventDefault();
                      setItemOffset(activeFineTuneId, { ...cur, dx: cur.dx + 8 });
                    } else if (e.key === "ArrowUp") {
                      e.preventDefault();
                      setItemOffset(activeFineTuneId, { ...cur, dy: cur.dy - 8 });
                    } else if (e.key === "ArrowDown") {
                      e.preventDefault();
                      setItemOffset(activeFineTuneId, { ...cur, dy: cur.dy + 8 });
                    } else if (e.key === "+" || e.key === "=") {
                      e.preventDefault();
                      setItemOffset(activeFineTuneId, {
                        ...cur,
                        scale: cur.scale + 0.03,
                      });
                    } else if (e.key === "-") {
                      e.preventDefault();
                      setItemOffset(activeFineTuneId, {
                        ...cur,
                        scale: cur.scale - 0.03,
                      });
                    }
                  }}
                >
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {equippedIds.map((id) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setFineTuneItemId(id)}
                        className={`px-2.5 py-1 rounded-lg text-xs shrink-0 ${
                          activeFineTuneId === id
                            ? "bg-[#FF7139] text-white font-semibold"
                            : "bg-[#202020] text-slate-300"
                        }`}
                      >
                        {MASCOT_ITEM_MAP[id]?.name}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="Sola kaydır"
                        onClick={() => {
                          const cur = state.offsetsByItem[activeFineTuneId] ?? {
                            dx: 0,
                            dy: 0,
                            scale: 1,
                          };
                          setItemOffset(activeFineTuneId, {
                            ...cur,
                            dx: cur.dx - 12,
                          });
                        }}
                        className="p-2 rounded-lg bg-[#202020] hover:bg-[#D95727]"
                      >
                        <ArrowLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Yukarı kaydır"
                        onClick={() => {
                          const cur = state.offsetsByItem[activeFineTuneId] ?? {
                            dx: 0,
                            dy: 0,
                            scale: 1,
                          };
                          setItemOffset(activeFineTuneId, {
                            ...cur,
                            dy: cur.dy - 12,
                          });
                        }}
                        className="p-2 rounded-lg bg-[#202020] hover:bg-[#D95727]"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Aşağı kaydır"
                        onClick={() => {
                          const cur = state.offsetsByItem[activeFineTuneId] ?? {
                            dx: 0,
                            dy: 0,
                            scale: 1,
                          };
                          setItemOffset(activeFineTuneId, {
                            ...cur,
                            dy: cur.dy + 12,
                          });
                        }}
                        className="p-2 rounded-lg bg-[#202020] hover:bg-[#D95727]"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Sağa kaydır"
                        onClick={() => {
                          const cur = state.offsetsByItem[activeFineTuneId] ?? {
                            dx: 0,
                            dy: 0,
                            scale: 1,
                          };
                          setItemOffset(activeFineTuneId, {
                            ...cur,
                            dx: cur.dx + 12,
                          });
                        }}
                        className="p-2 rounded-lg bg-[#202020] hover:bg-[#D95727]"
                      >
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="Küçült"
                        onClick={() => {
                          const cur = state.offsetsByItem[activeFineTuneId] ?? {
                            dx: 0,
                            dy: 0,
                            scale: 1,
                          };
                          setItemOffset(activeFineTuneId, {
                            ...cur,
                            scale: cur.scale - 0.04,
                          });
                        }}
                        className="p-2 rounded-lg bg-[#202020] hover:bg-[#D95727]"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Büyüt"
                        onClick={() => {
                          const cur = state.offsetsByItem[activeFineTuneId] ?? {
                            dx: 0,
                            dy: 0,
                            scale: 1,
                          };
                          setItemOffset(activeFineTuneId, {
                            ...cur,
                            scale: cur.scale + 0.04,
                          });
                        }}
                        className="p-2 rounded-lg bg-[#202020] hover:bg-[#D95727]"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Sıfırla"
                        onClick={() => resetItemOffset(activeFineTuneId)}
                        className="p-2 rounded-lg bg-[#202020] hover:bg-[#D95727] text-slate-300"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Developer Calibration Panel (#kalibre) */}
          {isCalibrating && (
            <CalibrationPanel
              selectedId={calSelectedId}
              onSelectId={setCalSelectedId}
              transforms={calTransforms}
              onChangeTransform={pushCalTransform}
              onUndo={handleUndo}
              onRedo={handleRedo}
              canUndo={history.length > 0}
              canRedo={redoStack.length > 0}
            />
          )}
        </div>

        {/* RIGHT: Shop */}
        <div className="lg:col-span-7 space-y-5">
          {/* Category tabs */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("all")}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
                activeTab === "all"
                  ? "bg-[#FF7139] text-white"
                  : "bg-[#202020] text-slate-300 hover:text-white"
              }`}
            >
              Tümü
            </button>
            {MASCOT_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveTab(cat.id)}
                className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
                  activeTab === cat.id
                    ? "bg-[#FF7139] text-white"
                    : "bg-[#202020] text-slate-300 hover:text-white"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Daily Featured Card */}
          <div
            onClick={() => setPreviewItemId(dailyItem.id)}
            className="cursor-pointer rounded-3xl bg-gradient-to-r from-[#202020] to-[#202020] border-2 border-[#FF7139] shadow-[0_0_28px_rgba(255,184,77,0.28)] p-5 flex flex-col sm:flex-row items-center gap-5"
          >
            <div className="w-36 h-36 rounded-2xl bg-[#202020]/80 overflow-hidden shrink-0">
              <Mascot
                equipped={{ [dailyItem.slot]: dailyItem.id }}
                crop="head-body"
              />
            </div>
            <div className="flex-1 text-center sm:text-left space-y-2">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#FF7139]/20 text-[#FF7139] text-xs font-semibold">
                Günün ürünü
              </span>
              <h2 className="font-[family-name:var(--font-sora)] text-xl font-bold">
                {dailyItem.name}
              </h2>
              <p className="text-xs text-slate-300">
                {RARITY_LABEL[dailyItem.rarity]}
              </p>
              <div className="max-w-[220px] mx-auto sm:mx-0 pt-1">
                {renderCardButton(dailyItem)}
              </div>
            </div>
          </div>

          {/* 3-Column Item Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredItems.map((item) => {
              const isPreviewing = previewItemId === item.id;
              return (
                <div
                  key={item.id}
                  onClick={() => setPreviewItemId(item.id)}
                  className={`cursor-pointer rounded-2xl bg-[#202020] border p-3.5 flex flex-col gap-3 transition-transform hover:-translate-y-0.5 ${
                    RARITY_CARD_STYLE[item.rarity]
                  } ${isPreviewing ? "ring-2 ring-[#C5EF54]" : ""}`}
                >
                  <div className="relative aspect-square rounded-xl bg-[#202020]/80 overflow-hidden">
                    <Mascot
                      equipped={{ [item.slot]: item.id }}
                      crop="head-body"
                    />
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-[#202020]/85 text-[11px] font-medium text-slate-200">
                      {RARITY_LABEL[item.rarity]}
                    </span>
                  </div>

                  <div className="flex-1 flex flex-col justify-between gap-2.5">
                    <h3 className="font-[family-name:var(--font-sora)] text-sm font-semibold truncate">
                      {item.name}
                    </h3>
                    {renderCardButton(item)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* In-page Purchase Confirmation Modal */}
      {confirmItem && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#202020] border border-white/15 p-6 space-y-4 shadow-2xl">
            <h2 className="font-[family-name:var(--font-sora)] text-lg font-bold">
              Satın almayı onayla
            </h2>
            <p className="text-sm text-slate-200">
              <span className="font-semibold text-white">{confirmItem.name}</span>{" "}
              eşyasını{" "}
              <span className="font-semibold text-[#FF7139]">
                {confirmItem.price} yıldız
              </span>{" "}
              karşılığında almak istiyor musun?
            </p>
            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setConfirmItem(null)}
                className="flex-1 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-sm font-semibold"
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={() => {
                  const ok = buyItem(confirmItem.id);
                  if (ok) {
                    triggerBounce();
                    showToast(`${confirmItem.name} satın alındı ve takıldı.`);
                  }
                  setConfirmItem(null);
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#FF7139] hover:bg-[#F2A73B] text-[#202020] text-sm font-bold"
              >
                Satın al
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-2xl bg-[#C5EF54] text-[#202020] text-sm font-bold shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
