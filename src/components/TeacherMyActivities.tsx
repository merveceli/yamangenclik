"use client";

import { useMemo, useState } from "react";
import {
  Copy,
  Edit3,
  Eye,
  Globe,
  Lock,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import type { DashboardClassStat } from "@/components/TeacherDashboardTabs";
import {
  getArcadeModeLabel,
  getArcadePackItemCount,
  type ArcadeGamePack,
} from "@/lib/games/arcade-pack-shared";
import "./TeacherMyActivities.css";

function formatDateTr(iso: string): string {
  try {
    return new Intl.DateTimeFormat("tr-TR", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

function resolveClassLabel(
  targetClassIds: string[],
  classStats: DashboardClassStat[]
): string {
  if (!targetClassIds || targetClassIds.length === 0) return "Her İki Sınıf";
  const labels = targetClassIds
    .map((id) => classStats.find((c) => c.id === id))
    .filter((c): c is DashboardClassStat => Boolean(c))
    .map((c) => (c.classCode === "5A" ? "5-A" : c.classCode === "5B" ? "5-B" : c.name));
  if (labels.length === 0) return "Her İki Sınıf";
  if (labels.length >= 2 && labels.includes("5-A") && labels.includes("5-B")) {
    return "Her İki Sınıf";
  }
  return labels.join(", ");
}

export default function TeacherMyActivities({
  packs,
  submissionCounts,
  classStats,
  onOpenWorkspace,
  onGoCreate,
  onPacksChange,
}: {
  packs: ArcadeGamePack[];
  submissionCounts: Record<string, number>;
  classStats: DashboardClassStat[];
  onOpenWorkspace: (pack: ArcadeGamePack, initialTab: "preview" | "edit" | "ai") => void;
  onGoCreate: () => void;
  onPacksChange: (updater: (prev: ArcadeGamePack[]) => ArcadeGamePack[]) => void;
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft">("all");
  const [classFilter, setClassFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "title">("newest");

  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const availableTypes = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of packs) {
      map.set(p.payload.gameSlug, getArcadeModeLabel(p.payload.gameSlug));
    }
    return Array.from(map.entries());
  }, [packs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = packs.filter((p) => {
      if (statusFilter === "published" && !p.isPublished) return false;
      if (statusFilter === "draft" && p.isPublished) return false;
      if (typeFilter !== "all" && p.payload.gameSlug !== typeFilter) return false;
      if (classFilter !== "all") {
        if (classFilter === "both") {
          if (p.targetClassIds.length === 1) return false;
        } else {
          // Match specific class ID (or packs assigned to all classes)
          if (
            p.targetClassIds.length > 0 &&
            !p.targetClassIds.includes(classFilter)
          ) {
            return false;
          }
        }
      }
      if (q) {
        const hay = `${p.title} ${p.payload.topic ?? ""} ${getArcadeModeLabel(
          p.payload.gameSlug
        )}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === "title") return a.title.localeCompare(b.title, "tr");
      const da = Date.parse(a.createdAt) || 0;
      const db = Date.parse(b.createdAt) || 0;
      return sortBy === "oldest" ? da - db : db - da;
    });

    return list;
  }, [packs, search, statusFilter, classFilter, typeFilter, sortBy]);

  const handleTogglePublish = async (pack: ArcadeGamePack) => {
    if (busyId) return;
    setBusyId(pack.id);
    setActionError(null);
    try {
      const res = await fetch("/api/teacher/games", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: pack.id,
          isPublished: !pack.isPublished,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        pack?: ArcadeGamePack;
        error?: string;
      };
      if (!res.ok || !data.pack) {
        setActionError(data.error ?? "Yayın durumu güncellenemedi.");
        return;
      }
      onPacksChange((prev) =>
        prev.map((item) => (item.id === pack.id ? data.pack! : item))
      );
    } catch {
      setActionError("Sunucuya ulaşılamadı. Tekrar deneyin.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDuplicate = async (pack: ArcadeGamePack) => {
    if (busyId) return;
    setBusyId(pack.id);
    setActionError(null);
    try {
      const res = await fetch("/api/teacher/games", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ duplicateFromId: pack.id }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        pack?: ArcadeGamePack;
        error?: string;
      };
      if (!res.ok || !data.pack) {
        setActionError(data.error ?? "Etkinlik kopyalanamadı.");
        return;
      }
      onPacksChange((prev) => [data.pack!, ...prev]);
    } catch {
      setActionError("Sunucuya ulaşılamadı. Tekrar deneyin.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (busyId) return;
    setBusyId(id);
    setActionError(null);
    try {
      const res = await fetch(
        `/api/teacher/games?id=${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok) {
        setActionError(data.error ?? "Etkinlik silinemedi.");
        return;
      }
      setConfirmDeleteId(null);
      onPacksChange((prev) => prev.filter((item) => item.id !== id));
    } catch {
      setActionError("Sunucuya ulaşılamadı. Tekrar deneyin.");
    } finally {
      setBusyId(null);
    }
  };

  const pubCount = packs.filter((p) => p.isPublished).length;
  const draftCount = packs.length - pubCount;

  return (
    <section className="tma-wrap" aria-label="Etkinliklerim">
      <div className="tma-toolbar">
        <div className="tma-search-box">
          <Search size={16} className="tma-search-icon" />
          <input
            type="text"
            className="tma-search-input"
            placeholder="Etkinlik adı, konu veya oyun türü ara..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className="tma-select"
          aria-label="Yayın durumu filtresi"
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as "all" | "published" | "draft")
          }
        >
          <option value="all">Tüm Durumlar</option>
          <option value="published">Yayında</option>
          <option value="draft">Taslak</option>
        </select>

        <select
          className="tma-select"
          aria-label="Sınıf filtresi"
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
        >
          <option value="all">Tüm Sınıflar</option>
          {classStats.map((c) => (
            <option key={c.id} value={c.id}>
              {c.classCode === "5A" ? "5-A" : c.classCode === "5B" ? "5-B" : c.name}
            </option>
          ))}
          <option value="both">Her İki Sınıf</option>
        </select>

        <select
          className="tma-select"
          aria-label="Oyun türü filtresi"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
        >
          <option value="all">Tüm Oyun Türleri</option>
          {availableTypes.map(([slug, label]) => (
            <option key={slug} value={slug}>
              {label}
            </option>
          ))}
        </select>

        <select
          className="tma-select"
          aria-label="Sıralama"
          value={sortBy}
          onChange={(e) =>
            setSortBy(e.target.value as "newest" | "oldest" | "title")
          }
        >
          <option value="newest">En Yeni</option>
          <option value="oldest">En Eski</option>
          <option value="title">Ada Göre</option>
        </select>
      </div>

      <div className="tma-summary">
        <span>
          {filtered.length} etkinlik gösteriliyor · {pubCount} yayında ·{" "}
          {draftCount} taslak
        </span>
      </div>

      {actionError && (
        <div className="tma-error" role="alert">
          {actionError}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="tma-empty">
          <h3>
            {packs.length === 0
              ? "Henüz etkinlik oluşturmadınız"
              : "Filtreye uygun etkinlik bulunamadı"}
          </h3>
          <p>
            {packs.length === 0
              ? "Yeni Etkinlik Oluştur sekmesinden birkaç saniyede ilk oyununuzu hazırlayıp önizleyebilirsiniz."
              : "Arama veya filtre seçimlerini temizleyip tekrar deneyin."}
          </p>
          {packs.length === 0 && (
            <button
              type="button"
              className="tma-btn tma-btn--primary"
              onClick={onGoCreate}
            >
              <Plus size={16} /> İlk Etkinliği Oluştur
            </button>
          )}
        </div>
      ) : (
        <div className="tma-grid">
          {filtered.map((pack) => {
            const busy = busyId === pack.id;
            const confirming = confirmDeleteId === pack.id;
            const itemCount = getArcadePackItemCount(pack.payload);
            const subs = submissionCounts[pack.id] ?? 0;
            const modeLabel = getArcadeModeLabel(pack.payload.gameSlug);
            const classLabel = resolveClassLabel(pack.targetClassIds, classStats);

            return (
              <article
                key={pack.id}
                className={`tma-card ${pack.isPublished ? "" : "is-draft"}`}
              >
                <div className="tma-card-head">
                  <div className="tma-status-line">
                    <span className="tma-status-text">
                      <span
                        className={`tma-status-dot ${
                          pack.isPublished ? "is-pub" : "is-draft"
                        }`}
                      />
                      {pack.isPublished ? "Yayında" : "Taslak"}
                    </span>
                    <span style={{ color: "#6b6355", fontWeight: 600 }}>
                      {formatDateTr(pack.createdAt)}
                    </span>
                  </div>

                  <h3 className="tma-card-title">{pack.title}</h3>
                  {pack.payload.topic && (
                    <p className="tma-card-topic">{pack.payload.topic}</p>
                  )}

                  <div className="tma-card-meta">
                    {modeLabel} · {classLabel} · {itemCount} öğe
                    {subs > 0 ? ` · ${subs} katılım` : ""}
                  </div>
                </div>

                <div className="tma-actions">
                  <button
                    type="button"
                    className="tma-btn"
                    disabled={busy}
                    onClick={() => onOpenWorkspace(pack, "preview")}
                  >
                    <Eye size={14} /> Önizle
                  </button>
                  <button
                    type="button"
                    className="tma-btn"
                    disabled={busy}
                    onClick={() => onOpenWorkspace(pack, "edit")}
                  >
                    <Edit3 size={14} /> Düzenle
                  </button>
                  <button
                    type="button"
                    className={`tma-btn ${
                      pack.isPublished ? "" : "tma-btn--publish"
                    }`}
                    disabled={busy}
                    onClick={() => void handleTogglePublish(pack)}
                  >
                    {pack.isPublished ? (
                      <>
                        <Lock size={14} /> Gizle
                      </>
                    ) : (
                      <>
                        <Globe size={14} /> Yayınla
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    className="tma-btn"
                    disabled={busy}
                    title="Taslak olarak kopyala"
                    aria-label={`${pack.title} kopyala`}
                    onClick={() => void handleDuplicate(pack)}
                  >
                    <Copy size={14} /> Kopyala
                  </button>

                  {confirming ? (
                    <>
                      <button
                        type="button"
                        className="tma-btn tma-btn--danger"
                        disabled={busy}
                        onClick={() => void handleDelete(pack.id)}
                      >
                        Evet, Sil
                      </button>
                      <button
                        type="button"
                        className="tma-btn"
                        disabled={busy}
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        Vazgeç
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="tma-btn tma-btn--danger"
                      disabled={busy}
                      title="Etkinliği sil"
                      aria-label={`${pack.title} sil`}
                      onClick={() => setConfirmDeleteId(pack.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
