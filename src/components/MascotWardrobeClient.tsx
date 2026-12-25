"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  Coins,
  Lock,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import Mascot from "@/components/Mascot";
import {
  FREE_ITEM_IDS,
  MASCOT_CATEGORIES,
  MASCOT_ITEM_MAP,
  MASCOT_MANIFEST,
  type EquippedBySlot,
  type MascotRarity,
  type MascotSlot,
  type OffsetsByItem,
} from "@/data/mascotShop";

const RARITY_LABEL: Record<MascotRarity, string> = {
  common: "Klasik",
  rare: "Nadir",
  legendary: "Efsanevi",
};

interface MascotWardrobeClientProps {
  mascotLevel: number;
  mascotXp: number;
  totalPoints: number;
  spentPoints: number;
  initialOwnedIds: string[];
  initialEquipped: EquippedBySlot;
  initialOffsets: OffsetsByItem;
}

export default function MascotWardrobeClient({
  mascotLevel,
  mascotXp,
  totalPoints,
  spentPoints: initialSpentPoints,
  initialOwnedIds,
  initialEquipped,
  initialOffsets,
}: MascotWardrobeClientProps) {
  const router = useRouter();
  const [activeSlot, setActiveSlot] = useState<MascotSlot>("sapka");
  const [ownedIds, setOwnedIds] = useState<string[]>(() =>
    Array.from(
      new Set([
        ...FREE_ITEM_IDS,
        ...initialOwnedIds.filter((id) => id in MASCOT_ITEM_MAP),
      ])
    )
  );
  const [equippedBySlot, setEquippedBySlot] =
    useState<EquippedBySlot>(initialEquipped);
  const [spentPoints, setSpentPoints] = useState<number>(initialSpentPoints);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const availablePoints = Math.max(0, totalPoints - spentPoints);
  const safeLevel = Math.max(1, mascotLevel);
  const xpIntoLevel = Math.max(0, mascotXp % 100);
  const xpNeeded = 100 - xpIntoLevel;
  const xpPct = Math.min(100, xpIntoLevel);

  const ownedSet = useMemo(() => new Set(ownedIds), [ownedIds]);
  const slotItems = useMemo(
    () => MASCOT_MANIFEST.filter((item) => item.slot === activeSlot),
    [activeSlot]
  );

  const equippedCount = useMemo(
    () => Object.values(equippedBySlot).filter(Boolean).length,
    [equippedBySlot]
  );

  async function handleAction(
    itemId: string,
    slot: MascotSlot,
    action: "buy" | "equip" | "unequip"
  ) {
    setBusyId(itemId);
    setErr(null);
    setNotice(null);

    try {
      const res = await fetch("/api/student/mascot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, itemId, slot }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error ?? "İşlem tamamlanamadı.");
        return;
      }

      if (Array.isArray(data.ownedIds)) setOwnedIds(data.ownedIds);
      if (data.equippedBySlot && typeof data.equippedBySlot === "object") {
        setEquippedBySlot(data.equippedBySlot);
      }
      if (typeof data.spentPoints === "number") {
        setSpentPoints(data.spentPoints);
      }

      const itemName = MASCOT_ITEM_MAP[itemId]?.name ?? "Eşya";
      if (action === "buy") {
        setNotice(`${itemName} alındı ve maskota takıldı.`);
      } else if (action === "equip") {
        setNotice(`${itemName} maskota takıldı.`);
      } else {
        setNotice(`${itemName} çıkarıldı.`);
      }

      router.refresh();
    } catch {
      setErr("Bağlantı hatası oluştu. Lütfen tekrar dene.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="bg-white rounded-3xl p-5 sm:p-6 border border-[#DDD7C8] shadow-sm space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="w-28 h-28 sm:w-32 sm:h-32 shrink-0 rounded-2xl overflow-hidden border border-[#DDD7C8] shadow-sm">
            <Mascot
              equipped={equippedBySlot}
              offsets={initialOffsets}
              showBackground
              bounce={Boolean(notice)}
              className="w-full h-full"
            />
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-[#6E6759]">
              <span className="inline-flex items-center gap-1.5 text-[#202020]">
                <Sparkles className="w-4 h-4 text-[#FF7139]" />
                Maskot Seviye {safeLevel}
              </span>
              <span aria-hidden="true">·</span>
              <span>{ownedIds.length} eşya açık</span>
              <span aria-hidden="true">·</span>
              <span>{equippedCount} eşya takılı</span>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between gap-4 text-xs font-bold text-slate-600">
                <span>Seviye ilerlemesi</span>
                <span className="text-[#202020] font-extrabold">
                  {xpIntoLevel} / 100 XP
                </span>
              </div>
              <div className="w-full sm:w-64 h-2.5 rounded-full bg-[#EFE9DA] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#FF7139] transition-all duration-300"
                  style={{ width: `${xpPct}%` }}
                />
              </div>
              <p className="text-[11px] font-semibold text-slate-500">
                Toplam {mascotXp} XP · Sonraki seviyeye {xpNeeded} XP kaldı.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="px-4 py-2.5 rounded-2xl bg-[#FFF6E5] border border-[#F0D9AE] text-[#7A4A0B] font-extrabold text-sm inline-flex items-center gap-2">
            <Coins className="w-4 h-4 text-[#D97706]" />
            <span>{availablePoints} Puan</span>
          </div>
          <Link
            href="/maskot-magazasi"
            className="px-4 py-2.5 rounded-2xl bg-[#202020] hover:bg-[#333333] text-[#FFFDF7] font-extrabold text-sm inline-flex items-center gap-2 transition-colors"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Tam Mağaza</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* Slot Filter Tabs */}
      <div
        className="flex flex-wrap gap-2 border-b border-[#EFE9DA] pb-3"
        role="tablist"
        aria-label="Maskot eşya kategorileri"
      >
        {MASCOT_CATEGORIES.map((cat) => {
          const active = activeSlot === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveSlot(cat.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer touch-manipulation ${
                active
                  ? "bg-[#202020] text-[#FFFDF7]"
                  : "bg-[#F6F2E8] text-[#5C564A] hover:bg-[#EBE4D3]"
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {err && (
        <div
          role="alert"
          className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs font-bold text-rose-700"
        >
          {err}
        </div>
      )}

      {notice && !err && (
        <div
          role="status"
          className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-bold text-emerald-800"
        >
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {slotItems.map((item) => {
          const isOwned = ownedSet.has(item.id) || item.price === 0;
          const isEquipped = equippedBySlot[item.slot] === item.id;
          const canAfford = availablePoints >= item.price;
          const isBusy = busyId === item.id;

          return (
            <article
              key={item.id}
              className={`rounded-2xl p-3.5 border flex flex-col justify-between gap-3 transition-colors ${
                isEquipped
                  ? "border-[#202020] bg-[#FBF7EC]"
                  : "border-[#E5DFD0] bg-[#FFFDF7]"
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 shrink-0 rounded-xl border border-[#E5DFD0] bg-white overflow-hidden flex items-center justify-center">
                  {item.slot === "arkaplan" ? (
                    <span
                      className="w-full h-full block"
                      style={{ background: item.bgCss }}
                      aria-hidden="true"
                    />
                  ) : (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={item.src}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 object-contain"
                    />
                  )}
                </div>

                <div className="min-w-0">
                  <div className="font-extrabold text-sm text-[#202020] truncate">
                    {item.name}
                  </div>
                  <div className="text-[11px] font-bold text-[#6E6759]">
                    {RARITY_LABEL[item.rarity]} ·{" "}
                    {item.price === 0 ? "Ücretsiz" : `${item.price} puan`}
                  </div>
                </div>
              </div>

              {isOwned ? (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() =>
                    handleAction(
                      item.id,
                      item.slot,
                      isEquipped ? "unequip" : "equip"
                    )
                  }
                  className={`w-full py-2.5 px-3 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer touch-manipulation disabled:opacity-60 ${
                    isEquipped
                      ? "bg-[#202020] text-[#FFFDF7] hover:bg-[#3A3A3A]"
                      : "bg-white border border-[#CFC7B5] text-[#202020] hover:bg-[#F3EEE2]"
                  }`}
                >
                  {isEquipped && <Check className="w-3.5 h-3.5" />}
                  {isBusy
                    ? "Güncelleniyor..."
                    : isEquipped
                    ? "Takılı · Çıkar"
                    : "Maskota Tak"}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isBusy || !canAfford}
                  onClick={() => handleAction(item.id, item.slot, "buy")}
                  className="w-full py-2.5 px-3 rounded-xl bg-[#FF7139] hover:bg-[#E85E27] disabled:bg-[#E6E0D2] disabled:text-[#787163] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer touch-manipulation"
                >
                  {!canAfford && <Lock className="w-3.5 h-3.5" />}
                  {isBusy
                    ? "Alınıyor..."
                    : canAfford
                    ? `Satın Al (${item.price} puan)`
                    : `${item.price - availablePoints} puan eksik`}
                </button>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
