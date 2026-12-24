"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Coins,
  Info,
  Minus,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import {
  FREE_ITEM_IDS,
  MASCOT_CATEGORIES,
  MASCOT_ITEM_MAP,
  MASCOT_MANIFEST,
  isSlotBlockedByHelmet,
  type EquippedBySlot,
  type ItemOffset,
  type MascotItem,
  type MascotRarity,
  type MascotSlot,
  type OffsetsByItem,
} from "@/data/mascotShop";
import { playUiChime } from "@/lib/preferences";
import Mascot from "@/components/Mascot";
import "./MascotShop.css";

const RARITY_LABEL: Record<MascotRarity, string> = {
  common: "Yaygın",
  rare: "Nadir",
  legendary: "Efsane",
};

function getDailyFeaturedItem(): MascotItem {
  const specials = MASCOT_MANIFEST.filter(
    (i) => i.rarity === "legendary" && i.price > 0
  );
  const dayIndex = Math.floor(Date.now() / 86_400_000) % specials.length;
  return specials[dayIndex] ?? MASCOT_MANIFEST[1];
}

export interface MascotShopInitialData {
  totalPoints: number;
  spentPoints: number;
  availablePoints: number;
  mascotLevel: number;
  ownedIds: string[];
  equippedBySlot: EquippedBySlot;
  offsetsByItem: OffsetsByItem;
}

export default function MascotShop({
  initialData,
}: {
  initialData: MascotShopInitialData;
}) {
  const router = useRouter();
  const [totalPoints, setTotalPoints] = useState(initialData.totalPoints);
  const [availablePoints, setAvailablePoints] = useState(
    initialData.availablePoints
  );
  const [ownedIds, setOwnedIds] = useState<string[]>(() =>
    Array.from(new Set([...FREE_ITEM_IDS, ...initialData.ownedIds]))
  );
  const [equippedBySlot, setEquippedBySlot] = useState<EquippedBySlot>(
    initialData.equippedBySlot
  );
  const [offsetsByItem, setOffsetsByItem] = useState<OffsetsByItem>(
    initialData.offsetsByItem
  );

  const [activeTab, setActiveTab] = useState<MascotSlot | "all">("all");
  const [previewItemId, setPreviewItemId] = useState<string | null>(null);
  const [confirmItem, setConfirmItem] = useState<MascotItem | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [bounce, setBounce] = useState(false);

  // Fine-tuning panel
  const [fineTuneOpen, setFineTuneOpen] = useState(false);
  const [fineTuneItemId, setFineTuneItemId] = useState<string | null>(null);

  const [displayBalance, setDisplayBalance] = useState(
    initialData.availablePoints
  );

  useEffect(() => {
    if (displayBalance === availablePoints) return;
    const diff = availablePoints - displayBalance;
    const step =
      diff > 0
        ? Math.max(1, Math.ceil(diff / 8))
        : Math.min(-1, Math.floor(diff / 8));
    const timer = window.setTimeout(() => {
      setDisplayBalance((prev) => prev + step);
    }, 24);
    return () => window.clearTimeout(timer);
  }, [displayBalance, availablePoints]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  const triggerBounce = () => {
    setBounce(false);
    window.requestAnimationFrame(() => setBounce(true));
    window.setTimeout(() => setBounce(false), 360);
  };

  const applyServerSnapshot = (data: {
    totalPoints?: number;
    availablePoints?: number;
    ownedIds?: string[];
    equippedBySlot?: EquippedBySlot;
    offsetsByItem?: OffsetsByItem;
  }) => {
    if (typeof data.totalPoints === "number") setTotalPoints(data.totalPoints);
    if (typeof data.availablePoints === "number")
      setAvailablePoints(data.availablePoints);
    if (Array.isArray(data.ownedIds)) setOwnedIds(data.ownedIds);
    if (data.equippedBySlot) setEquippedBySlot(data.equippedBySlot);
    if (data.offsetsByItem) setOffsetsByItem(data.offsetsByItem);
  };

  const sendMascotAction = async (
    payload: Record<string, unknown>,
    idForBusy: string
  ) => {
    setBusyId(idForBusy);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/student/mascot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? "İşlem kaydedilemedi.");
        return false;
      }
      applyServerSnapshot(data);
      router.refresh();
      return true;
    } catch {
      setErrorMsg("Sunucuya bağlanılamadı. Lütfen tekrar dene.");
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const handleBuy = async (item: MascotItem) => {
    const ok = await sendMascotAction(
      { action: "buy", itemId: item.id },
      item.id
    );
    if (ok) {
      setPreviewItemId(null);
      setConfirmItem(null);
      triggerBounce();
      playUiChime("buy");
      showToast(`${item.name} satın alındı ve baykuşuna giydirildi!`);
    }
  };

  const handleEquip = async (item: MascotItem) => {
    const ok = await sendMascotAction(
      { action: "equip", itemId: item.id },
      item.id
    );
    if (ok) {
      setPreviewItemId(null);
      triggerBounce();
      playUiChime("equip");
      showToast(`${item.name} kuşandı!`);
    }
  };

  const handleUnequip = async (slot: MascotSlot) => {
    const ok = await sendMascotAction({ action: "unequip", slot }, slot);
    if (ok) {
      if (previewItemId && MASCOT_ITEM_MAP[previewItemId]?.slot === slot) {
        setPreviewItemId(null);
      }
      playUiChime("tap");
    }
  };

  const handleOffset = async (itemId: string, next: ItemOffset) => {
    setOffsetsByItem((prev) => ({ ...prev, [itemId]: next }));
    await sendMascotAction(
      { action: "offset", itemId, offset: next },
      itemId
    );
  };

  const handleResetOffset = async (itemId: string) => {
    setOffsetsByItem((prev) => {
      const copy = { ...prev };
      delete copy[itemId];
      return copy;
    });
    await sendMascotAction({ action: "reset_offset", itemId }, itemId);
  };

  const effectiveEquipped: EquippedBySlot = useMemo(() => {
    if (!previewItemId) return equippedBySlot;
    const item = MASCOT_ITEM_MAP[previewItemId];
    if (!item) return equippedBySlot;
    return {
      ...equippedBySlot,
      [item.slot]: item.id,
    };
  }, [equippedBySlot, previewItemId]);

  const dailyItem = useMemo(() => getDailyFeaturedItem(), []);
  const filteredItems = useMemo(
    () =>
      activeTab === "all"
        ? MASCOT_MANIFEST
        : MASCOT_MANIFEST.filter((item) => item.slot === activeTab),
    [activeTab]
  );

  const equippedWearableIds = (
    ["sapka", "gozluk", "kiyafet", "kulaklik"] as const
  )
    .map((slot) => equippedBySlot[slot])
    .filter((id): id is string => Boolean(id));

  const activeFineTuneId =
    fineTuneItemId && equippedWearableIds.includes(fineTuneItemId)
      ? fineTuneItemId
      : equippedWearableIds[0] ?? null;

  const renderCardButton = (item: MascotItem) => {
    const isOwned = ownedIds.includes(item.id);
    const isEquipped = equippedBySlot[item.slot] === item.id;
    const isBusy = busyId === item.id;

    if (isEquipped) {
      return (
        <button
          type="button"
          disabled={isBusy}
          onClick={(e) => {
            e.stopPropagation();
            handleUnequip(item.slot);
          }}
          className="ms-btn ms-btn--equipped"
        >
          <Check size={15} />
          Takılı (Çıkar)
        </button>
      );
    }

    if (isOwned) {
      return (
        <button
          type="button"
          disabled={isBusy}
          onClick={(e) => {
            e.stopPropagation();
            handleEquip(item);
          }}
          className="ms-btn ms-btn--equip"
        >
          {isBusy ? "Kaydediliyor..." : "Giydir"}
        </button>
      );
    }

    const missing = item.price - availablePoints;
    if (missing > 0) {
      return (
        <button type="button" disabled className="ms-btn ms-btn--locked">
          {missing.toLocaleString("tr-TR")} P daha gerekli
        </button>
      );
    }

    return (
      <button
        type="button"
        disabled={isBusy}
        onClick={(e) => {
          e.stopPropagation();
          setConfirmItem(item);
        }}
        className="ms-btn ms-btn--buy"
      >
        Satın Al · {item.price} P
      </button>
    );
  };

  return (
    <div className="ms-root">
      {/* Header */}
      <header className="ms-header">
        <div className="ms-header-copy">
          <span className="ms-eyebrow">
            <Sparkles size={12} />
            Bilgelik Sembolü · Baykuş
          </span>
          <h1 className="ms-title">Baykuş Maskot Mağazası</h1>
          <p className="ms-subtitle">
            Oyunlardan kazandığın gerçek puanlarla şapka, gözlük, atkı,
            kulaklık ve arka plan al; baykuşunu tarzına göre giydir.
          </p>
        </div>

        <div className="ms-wallet">
          <div className="ms-balance-card">
            <div className="ms-balance-icon">
              <Coins size={18} />
            </div>
            <div>
              <div className="ms-balance-value">
                {displayBalance.toLocaleString("tr-TR")} P
              </div>
              <div className="ms-balance-label">Harcanabilir Puan</div>
            </div>
          </div>

          <div className="ms-total-chip">
            <span>Toplam: {totalPoints.toLocaleString("tr-TR")} P</span>
            <small>Skor tablosu puanın sabit kalır</small>
          </div>
        </div>
      </header>

      <div className="ms-fair-note">
        <Info size={16} />
        <span>
          Mağazada harcadığın puanlar <strong>skor tablosundaki sıralamanı
          ve sınıf puanını düşürmez</strong>. Tüm eşyaların Supabase
          hesabında saklanır ve arkadaşların maskotunu görebilir!
        </span>
      </div>

      {errorMsg && <div className="ms-error">{errorMsg}</div>}

      {/* Main 2-column grid */}
      <div className="ms-grid">
        {/* LEFT: Sticky Mascot Stage */}
        <aside className="ms-stage-card" aria-label="Baykuş maskot sahnesi">
          <div className="ms-stage-viewport">
            {previewItemId && <span className="ms-stage-badge">Önizleme</span>}
            <span className="ms-stage-level">
              Seviye {initialData.mascotLevel}
            </span>

            <div className="ms-stage-mascot-wrap">
              <Mascot
                equipped={effectiveEquipped}
                offsets={offsetsByItem}
                bounce={bounce}
                showBackground
              />
            </div>
          </div>

          {/* Slot Rows */}
          <div className="ms-slots">
            {MASCOT_CATEGORIES.map((cat) => {
              const blocked = isSlotBlockedByHelmet(cat.id, effectiveEquipped);
              const eqId = equippedBySlot[cat.id];
              const item = eqId ? MASCOT_ITEM_MAP[eqId] : null;

              return (
                <div key={cat.id} className="ms-slot-row">
                  <div className="ms-slot-left">
                    <div className="ms-slot-thumb">
                      {item && !blocked ? (
                        item.slot === "arkaplan" && item.bgCss ? (
                          <div
                            className="ms-slot-swatch"
                            style={{ background: item.bgCss }}
                          />
                        ) : (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img src={item.src} alt={item.name} />
                        )
                      ) : (
                        <span>{cat.label[0]}</span>
                      )}
                    </div>
                    <div className="ms-slot-meta">
                      <span className="ms-slot-cat">{cat.label}</span>
                      <span className="ms-slot-name">
                        {blocked
                          ? "Uzay kaskıyla kullanılamaz"
                          : item
                          ? item.name
                          : "Boş"}
                      </span>
                    </div>
                  </div>

                  {item && !blocked && (
                    <button
                      type="button"
                      className="ms-slot-remove"
                      onClick={() => handleUnequip(cat.id)}
                      aria-label={`${cat.label} çıkar`}
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Optional Fine-Tuning */}
          {equippedWearableIds.length > 0 && (
            <div>
              <button
                type="button"
                className="ms-tune-toggle"
                onClick={() => setFineTuneOpen((v) => !v)}
              >
                <SlidersHorizontal size={14} />
                {fineTuneOpen ? "İnce Ayarı Kapat" : "Aksesuar İnce Ayarı"}
              </button>

              {fineTuneOpen && activeFineTuneId && (
                <div className="ms-tune-panel">
                  <div className="ms-tune-pills">
                    {equippedWearableIds.map((id) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setFineTuneItemId(id)}
                        className={`ms-tune-pill${
                          activeFineTuneId === id ? " ms-tune-pill--active" : ""
                        }`}
                      >
                        {MASCOT_ITEM_MAP[id]?.name}
                      </button>
                    ))}
                  </div>

                  <div className="ms-tune-controls">
                    <div className="ms-tune-group">
                      <button
                        type="button"
                        className="ms-tune-btn"
                        aria-label="Sola kaydır"
                        onClick={() => {
                          const cur = offsetsByItem[activeFineTuneId] ?? {
                            dx: 0,
                            dy: 0,
                            scale: 1,
                          };
                          handleOffset(activeFineTuneId, {
                            ...cur,
                            dx: cur.dx - 12,
                          });
                        }}
                      >
                        <ArrowLeft size={15} />
                      </button>
                      <button
                        type="button"
                        className="ms-tune-btn"
                        aria-label="Yukarı kaydır"
                        onClick={() => {
                          const cur = offsetsByItem[activeFineTuneId] ?? {
                            dx: 0,
                            dy: 0,
                            scale: 1,
                          };
                          handleOffset(activeFineTuneId, {
                            ...cur,
                            dy: cur.dy - 12,
                          });
                        }}
                      >
                        <ArrowUp size={15} />
                      </button>
                      <button
                        type="button"
                        className="ms-tune-btn"
                        aria-label="Aşağı kaydır"
                        onClick={() => {
                          const cur = offsetsByItem[activeFineTuneId] ?? {
                            dx: 0,
                            dy: 0,
                            scale: 1,
                          };
                          handleOffset(activeFineTuneId, {
                            ...cur,
                            dy: cur.dy + 12,
                          });
                        }}
                      >
                        <ArrowDown size={15} />
                      </button>
                      <button
                        type="button"
                        className="ms-tune-btn"
                        aria-label="Sağa kaydır"
                        onClick={() => {
                          const cur = offsetsByItem[activeFineTuneId] ?? {
                            dx: 0,
                            dy: 0,
                            scale: 1,
                          };
                          handleOffset(activeFineTuneId, {
                            ...cur,
                            dx: cur.dx + 12,
                          });
                        }}
                      >
                        <ArrowRight size={15} />
                      </button>
                    </div>

                    <div className="ms-tune-group">
                      <button
                        type="button"
                        className="ms-tune-btn"
                        aria-label="Küçült"
                        onClick={() => {
                          const cur = offsetsByItem[activeFineTuneId] ?? {
                            dx: 0,
                            dy: 0,
                            scale: 1,
                          };
                          handleOffset(activeFineTuneId, {
                            ...cur,
                            scale: Math.max(0.85, cur.scale - 0.04),
                          });
                        }}
                      >
                        <Minus size={15} />
                      </button>
                      <button
                        type="button"
                        className="ms-tune-btn"
                        aria-label="Büyüt"
                        onClick={() => {
                          const cur = offsetsByItem[activeFineTuneId] ?? {
                            dx: 0,
                            dy: 0,
                            scale: 1,
                          };
                          handleOffset(activeFineTuneId, {
                            ...cur,
                            scale: Math.min(1.15, cur.scale + 0.04),
                          });
                        }}
                      >
                        <Plus size={15} />
                      </button>
                      <button
                        type="button"
                        className="ms-tune-btn"
                        aria-label="Sıfırla"
                        onClick={() => handleResetOffset(activeFineTuneId)}
                      >
                        <RotateCcw size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </aside>

        {/* RIGHT: Shop Catalog */}
        <section className="ms-shop-col" aria-label="Mağaza ürünleri">
          <div className="ms-tabs" role="tablist" aria-label="Eşya kategorileri">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "all"}
              onClick={() => setActiveTab("all")}
              className={`ms-tab${activeTab === "all" ? " ms-tab--active" : ""}`}
            >
              Tümü ({MASCOT_MANIFEST.length})
            </button>
            {MASCOT_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={activeTab === cat.id}
                onClick={() => setActiveTab(cat.id)}
                className={`ms-tab${
                  activeTab === cat.id ? " ms-tab--active" : ""
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Daily Featured */}
          <div
            className="ms-featured"
            onClick={() => setPreviewItemId(dailyItem.id)}
          >
            <div className="ms-featured-preview">
              <Mascot
                equipped={{
                  ...equippedBySlot,
                  [dailyItem.slot]: dailyItem.id,
                }}
                crop="head-body"
                showBackground
              />
            </div>
            <div className="ms-featured-body">
              <span className="ms-featured-tag">
                <Sparkles size={11} />
                Günün Öne Çıkanı
              </span>
              <h2 className="ms-featured-title">{dailyItem.name}</h2>
              <span className="ms-featured-meta">
                {RARITY_LABEL[dailyItem.rarity]} · Önizlemek için karta tıkla
              </span>
              <div className="ms-featured-action">
                {renderCardButton(dailyItem)}
              </div>
            </div>
          </div>

          {/* Item Grid */}
          <div className="ms-items-grid">
            {filteredItems.map((item) => {
              const isOwned = ownedIds.includes(item.id);
              const isPreview = previewItemId === item.id;
              const previewEq: EquippedBySlot =
                item.slot === "arkaplan"
                  ? { arkaplan: item.id }
                  : { arkaplan: equippedBySlot.arkaplan, [item.slot]: item.id };

              return (
                <article
                  key={item.id}
                  onClick={() => setPreviewItemId(item.id)}
                  className={`ms-item-card ms-item-card--${item.rarity}${
                    isPreview ? " ms-item-card--preview" : ""
                  }`}
                >
                  <div className="ms-item-visual">
                    <Mascot
                      equipped={previewEq}
                      crop={item.slot === "arkaplan" ? "full" : "head-body"}
                      showBackground
                    />
                    <span
                      className={`ms-rarity-pill ms-rarity-pill--${item.rarity}`}
                    >
                      {RARITY_LABEL[item.rarity]}
                    </span>
                    {isOwned && <span className="ms-owned-dot">Sahip</span>}
                  </div>

                  <div className="ms-item-info">
                    <h3 className="ms-item-name">{item.name}</h3>
                    <p className="ms-item-desc">
                      {item.description ??
                        (item.price === 0
                          ? "Ücretsiz başlangıç eşyası"
                          : `${item.price} Puan`)}
                    </p>
                  </div>

                  {renderCardButton(item)}
                </article>
              );
            })}
          </div>
        </section>
      </div>

      {/* Purchase Confirmation Modal */}
      {confirmItem && (
        <div
          className="ms-modal-backdrop"
          onClick={() => setConfirmItem(null)}
        >
          <div className="ms-modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="ms-modal-title">Satın Almayı Onayla</h2>
            <div className="ms-modal-preview">
              <Mascot
                equipped={{
                  ...equippedBySlot,
                  [confirmItem.slot]: confirmItem.id,
                }}
                crop="head-body"
                showBackground
              />
            </div>
            <p className="ms-modal-text">
              <strong>{confirmItem.name}</strong> eşyasını{" "}
              <strong>{confirmItem.price} puan</strong> karşılığında almak
              istiyor musun? (Kalan:{" "}
              <strong>
                {(availablePoints - confirmItem.price).toLocaleString("tr-TR")} P
              </strong>
              )
            </p>
            <div className="ms-modal-actions">
              <button
                type="button"
                className="ms-modal-cancel"
                onClick={() => setConfirmItem(null)}
              >
                Vazgeç
              </button>
              <button
                type="button"
                disabled={busyId === confirmItem.id}
                className="ms-btn ms-btn--buy"
                onClick={() => handleBuy(confirmItem)}
              >
                {busyId === confirmItem.id ? "Alınıyor..." : "Satın Al"}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="ms-toast">{toast}</div>}
    </div>
  );
}
