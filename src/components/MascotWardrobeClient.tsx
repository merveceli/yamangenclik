"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, Star, Lock, Check } from "lucide-react";

export interface MascotItem {
  id: string;
  name: string;
  category: string;
  unlock_level: number;
  cost_stars: number;
  asset_key: string;
}

export interface StudentMascotUnlock {
  item_id: string;
  is_equipped: boolean;
}

const ITEM_EMOJI: Record<string, string> = {
  grad_cap: "🎓",
  star_glasses: "🕶️",
  london_bg: "🎡",
  gold_badge: "🏅",
};

export default function MascotWardrobeClient({
  mascotLevel,
  mascotXp,
  stars,
  items,
  unlocks,
}: {
  mascotLevel: number;
  mascotXp: number;
  stars: number;
  items: MascotItem[];
  unlocks: StudentMascotUnlock[];
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const unlockMap = new Map(unlocks.map((u) => [u.item_id, u.is_equipped]));
  const equippedItems = items.filter((i) => unlockMap.get(i.id));
  const nextLevelXp = mascotLevel * 100;
  const xpPct = Math.min(100, Math.round(((mascotXp % 100) / 100) * 100));

  async function handleAction(
    itemId: string,
    action: "unlock" | "equip" | "unequip"
  ) {
    setBusyId(itemId);
    setErr(null);
    try {
      const res = await fetch("/api/student/mascot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, action }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error ?? "İşlem başarısız.");
        return;
      }
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="bg-white rounded-3xl p-6 border border-[#DDD7C8] shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-[#202020] to-[#202020] flex items-center justify-center text-5xl relative shadow-inner">
            🦉
            {equippedItems.length > 0 && (
              <span className="absolute -top-2 -right-2 text-2xl">
                {ITEM_EMOJI[equippedItems[0].asset_key] ?? "✨"}
              </span>
            )}
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFFDF7] text-[#202020] text-xs font-extrabold mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              Maskot Seviye {mascotLevel}
            </div>
            <div className="text-xs font-bold text-slate-500">
              Sonraki seviye için XP: {mascotXp} / {nextLevelXp}
            </div>
            <div className="w-48 h-2.5 rounded-full bg-slate-100 mt-1.5 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#202020] to-[#202020]"
                style={{ width: `${xpPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="px-4 py-2 rounded-2xl bg-amber-50 text-amber-800 font-extrabold text-sm inline-flex items-center gap-1.5">
          <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
          {stars} Yıldızın Var
        </div>
      </div>

      {err && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs font-bold text-rose-700">
          {err}
        </div>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {items.map((item) => {
          const isUnlocked = unlockMap.has(item.id);
          const isEquipped = Boolean(unlockMap.get(item.id));
          const levelOk = mascotLevel >= item.unlock_level;

          return (
            <div
              key={item.id}
              className={`rounded-2xl p-4 border-2 flex flex-col justify-between gap-3 ${
                isEquipped
                  ? "border-[#DDD7C8] bg-[#FFFDF7]/50"
                  : "border-slate-100 bg-slate-50/60"
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="text-3xl">
                  {ITEM_EMOJI[item.asset_key] ?? "🎁"}
                </span>
                <div>
                  <div className="font-extrabold text-sm text-slate-900">
                    {item.name}
                  </div>
                  <div className="text-[11px] font-bold text-slate-500">
                    Seviye {item.unlock_level} · {item.cost_stars} ⭐
                  </div>
                </div>
              </div>

              {isUnlocked ? (
                <button
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() =>
                    handleAction(item.id, isEquipped ? "unequip" : "equip")
                  }
                  className={`w-full py-2 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer ${
                    isEquipped
                      ? "bg-[#FFFDF7] text-white"
                      : "bg-white border border-slate-200 text-slate-700 hover:border-[#DDD7C8]"
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  {isEquipped ? "Takılı (Çıkar)" : "Tak"}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busyId === item.id || !levelOk}
                  onClick={() => handleAction(item.id, "unlock")}
                  className="w-full py-2 rounded-xl bg-amber-400 hover:bg-amber-500 disabled:opacity-50 text-slate-900 text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  {!levelOk && <Lock className="w-3.5 h-3.5" />}
                  {levelOk
                    ? `Kilidi Aç (${item.cost_stars} ⭐)`
                    : `Seviye ${item.unlock_level} Gerekli`}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
