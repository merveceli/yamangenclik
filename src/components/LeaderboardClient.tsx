"use client";

import { useMemo, useState } from "react";
import {
  Award,
  Crown,
  Eye,
  LayoutGrid,
  List,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  X,
} from "lucide-react";
import Mascot from "@/components/Mascot";
import {
  MASCOT_CATEGORIES,
  MASCOT_ITEM_MAP,
  type EquippedBySlot,
  type OffsetsByItem,
} from "@/data/mascotShop";
import type { StudentBadge } from "@/lib/badges";
import "./LeaderboardClient.css";

export interface LeaderboardStudent {
  id: string;
  firstName: string;
  lastName: string;
  className: "5A" | "5B";
  gender: string;
  totalPoints: number;
  stars: number;
  mascotLevel: number;
  equipped: EquippedBySlot;
  offsets?: OffsetsByItem;
  badges: StudentBadge[];
}

export interface ClassComparisonStats {
  className: "5A" | "5B";
  label: string;
  count: number;
  totalPoints: number;
  averagePoints: number;
}

interface LeaderboardClientProps {
  students: LeaderboardStudent[];
  activeStudentId: string;
  stats5A: ClassComparisonStats;
  stats5B: ClassComparisonStats;
}

type LeaderboardTab = "ALL" | "5A" | "5B";
type ViewMode = "list" | "gallery";

export default function LeaderboardClient({
  students,
  activeStudentId,
  stats5A,
  stats5B,
}: LeaderboardClientProps) {
  const [tab, setTab] = useState<LeaderboardTab>("ALL");
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [selectedStudent, setSelectedStudent] =
    useState<LeaderboardStudent | null>(null);

  const list5A = useMemo(
    () => students.filter((s) => s.className === "5A"),
    [students]
  );
  const list5B = useMemo(
    () => students.filter((s) => s.className === "5B"),
    [students]
  );

  const visibleStudents = useMemo(() => {
    if (tab === "5A") return list5A;
    if (tab === "5B") return list5B;
    return students;
  }, [tab, students, list5A, list5B]);

  const myIndex = visibleStudents.findIndex((s) => s.id === activeStudentId);
  const me = myIndex >= 0 ? visibleStudents[myIndex] : null;
  const studentAhead = myIndex > 0 ? visibleStudents[myIndex - 1] : null;
  const pointsToAhead =
    me && studentAhead
      ? Math.max(1, studentAhead.totalPoints - me.totalPoints + 1)
      : 0;

  const selectedRank = selectedStudent
    ? students.findIndex((s) => s.id === selectedStudent.id) + 1
    : 0;

  const totalSum = stats5A.totalPoints + stats5B.totalPoints;
  const totalPct5A =
    totalSum > 0 ? Math.round((stats5A.totalPoints / totalSum) * 100) : 50;
  const totalPct5B = totalSum > 0 ? 100 - totalPct5A : 50;

  const avgSum = stats5A.averagePoints + stats5B.averagePoints;
  const avgPct5A =
    avgSum > 0 ? Math.round((stats5A.averagePoints / avgSum) * 100) : 50;
  const avgPct5B = avgSum > 0 ? 100 - avgPct5A : 50;

  let leaderText = "Puanlar eşit";
  let leaderModifier = "";
  if (stats5A.totalPoints > stats5B.totalPoints) {
    leaderText = `5A Önde (+${(
      stats5A.totalPoints - stats5B.totalPoints
    ).toLocaleString("tr-TR")} P)`;
    leaderModifier = "lb-leader-pill--5a";
  } else if (stats5B.totalPoints > stats5A.totalPoints) {
    leaderText = `5B Önde (+${(
      stats5B.totalPoints - stats5A.totalPoints
    ).toLocaleString("tr-TR")} P)`;
    leaderModifier = "lb-leader-pill--5b";
  }

  const tabTitle =
    viewMode === "gallery"
      ? "Sınıf Arkadaşlarının Maskotları"
      : tab === "5A"
      ? "5A Sınıfı (Kızlar) Sıralaması"
      : tab === "5B"
      ? "5B Sınıfı (Erkekler) Sıralaması"
      : "Genel Sıralama";

  return (
    <div className="lb-root">
      <header className="lb-header">
        <span className="lb-eyebrow">
          <Trophy size={13} />
          Canlı Rekabet &amp; Maskot Galerisi
        </span>
        <h1 className="lb-title">Sınıflar Arası Skor Tablosu</h1>
        <p className="lb-subtitle">
          Bir arkadaşının ismine tıklayarak giydirdiği baykuş maskotunu,
          puanını ve rozetlerini inceleyebilirsin.
        </p>
      </header>

      {/* 5A vs 5B Comparison Card & Bars */}
      <section className="lb-vs-card" aria-label="Sınıf Karşılaştırması">
        <div className="lb-vs-top">
          <h2 className="lb-vs-title">5A (Kızlar) vs 5B (Erkekler)</h2>
          <span className={`lb-leader-pill ${leaderModifier}`}>
            <Crown size={14} />
            {leaderText}
          </span>
        </div>

        <div className="lb-vs-grid">
          <div className="lb-class-box lb-class-box--5a">
            <div className="lb-class-head">
              <span className="lb-class-label">
                <Users size={13} />
                {stats5A.label}
              </span>
              {stats5A.totalPoints > stats5B.totalPoints && <Crown size={20} />}
            </div>
            <div className="lb-class-total">
              {stats5A.totalPoints.toLocaleString("tr-TR")} P
            </div>
            <div className="lb-class-metrics">
              <span>{stats5A.count} öğrenci</span>
              <span>
                Ortalama: {stats5A.averagePoints.toLocaleString("tr-TR")} P
              </span>
            </div>
          </div>

          <div className="lb-vs-badge" aria-hidden="true">
            VS
          </div>

          <div className="lb-class-box lb-class-box--5b">
            <div className="lb-class-head">
              <span className="lb-class-label">
                <Users size={13} />
                {stats5B.label}
              </span>
              {stats5B.totalPoints > stats5A.totalPoints && <Crown size={20} />}
            </div>
            <div className="lb-class-total">
              {stats5B.totalPoints.toLocaleString("tr-TR")} P
            </div>
            <div className="lb-class-metrics">
              <span>{stats5B.count} öğrenci</span>
              <span>
                Ortalama: {stats5B.averagePoints.toLocaleString("tr-TR")} P
              </span>
            </div>
          </div>
        </div>

        <div className="lb-bars">
          <div className="lb-bar-block">
            <div className="lb-bar-labels">
              <span>Toplam Puan · 5A %{totalPct5A}</span>
              <span>5B %{totalPct5B}</span>
            </div>
            <div className="lb-bar-track">
              <div
                className="lb-bar-5a"
                style={{ width: `${totalPct5A}%` }}
              />
              <div
                className="lb-bar-5b"
                style={{ width: `${totalPct5B}%` }}
              />
            </div>
          </div>

          <div className="lb-bar-block">
            <div className="lb-bar-labels">
              <span>
                Ortalama Puan · 5A (
                {stats5A.averagePoints.toLocaleString("tr-TR")} P)
              </span>
              <span>
                5B ({stats5B.averagePoints.toLocaleString("tr-TR")} P)
              </span>
            </div>
            <div className="lb-bar-track">
              <div className="lb-bar-5a" style={{ width: `${avgPct5A}%` }} />
              <div className="lb-bar-5b" style={{ width: `${avgPct5B}%` }} />
            </div>
          </div>
        </div>
      </section>

      {/* Tabs + View Toggle */}
      <div className="lb-controls-row">
        <div className="lb-tabs" role="tablist" aria-label="Sıralama sekmeleri">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "ALL"}
            className={`lb-tab ${tab === "ALL" ? "lb-tab--active" : ""}`}
            onClick={() => setTab("ALL")}
          >
            Genel Sıralama
            <span className="lb-tab-count">{students.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "5A"}
            className={`lb-tab ${tab === "5A" ? "lb-tab--active" : ""}`}
            onClick={() => setTab("5A")}
          >
            5A Sınıfı
            <span className="lb-tab-count">{list5A.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "5B"}
            className={`lb-tab ${tab === "5B" ? "lb-tab--active" : ""}`}
            onClick={() => setTab("5B")}
          >
            5B Sınıfı
            <span className="lb-tab-count">{list5B.length}</span>
          </button>
        </div>

        <div className="lb-view-switch" role="group" aria-label="Görünüm modu">
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={`lb-view-btn${
              viewMode === "list" ? " lb-view-btn--active" : ""
            }`}
          >
            <List size={15} />
            Liste
          </button>
          <button
            type="button"
            onClick={() => setViewMode("gallery")}
            className={`lb-view-btn${
              viewMode === "gallery" ? " lb-view-btn--active" : ""
            }`}
          >
            <LayoutGrid size={15} />
            Maskotlar
          </button>
        </div>
      </div>

      {/* Main Panel */}
      <section className="lb-panel" aria-label={tabTitle}>
        <div className="lb-panel-head">
          <h2 className="lb-panel-title">
            {viewMode === "gallery" ? (
              <Sparkles size={18} />
            ) : (
              <Trophy size={18} />
            )}
            {tabTitle}
          </h2>
          <span className="lb-readonly-hint">
            <ShieldCheck size={14} />
            Salt Okunur Profiller
          </span>
        </div>

        {me && (
          <div className="lb-my-banner">
            <span className="lb-my-rank">
              Bu listedeki sıran: {myIndex + 1}. / {visibleStudents.length}
            </span>
            <span className="lb-my-hint">
              {studentAhead
                ? `Bir üst sıraya çıkmak için ${pointsToAhead.toLocaleString(
                    "tr-TR"
                  )} puan daha kazan!`
                : "Harika! Bu listenin zirvesindesin!"}
            </span>
          </div>
        )}

        {visibleStudents.length === 0 ? (
          <div className="lb-empty">Bu listede henüz kayıtlı öğrenci yok.</div>
        ) : viewMode === "gallery" ? (
          <div className="lb-gallery">
            {visibleStudents.map((s, idx) => {
              const isMe = s.id === activeStudentId;
              const is5A = s.className === "5A";
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedStudent(s)}
                  className={`lb-gallery-card${
                    isMe ? " lb-gallery-card--me" : ""
                  }`}
                >
                  <div className="lb-gallery-stage">
                    <Mascot
                      equipped={s.equipped}
                      offsets={s.offsets}
                      crop="head-body"
                      showBackground
                    />
                    <span className="lb-gallery-rank">#{idx + 1}</span>
                    {isMe && <span className="lb-gallery-me">Sen</span>}
                  </div>
                  <div className="lb-gallery-body">
                    <div className="lb-gallery-name">
                      {s.firstName} {s.lastName}
                    </div>
                    <div className="lb-gallery-meta">
                      <span
                        className={`lb-class-badge ${
                          is5A ? "lb-class-badge--5a" : "lb-class-badge--5b"
                        }`}
                      >
                        {s.className}
                      </span>
                      <span className="lb-gallery-pts">
                        {s.totalPoints.toLocaleString("tr-TR")} P
                      </span>
                    </div>
                    <div className="lb-gallery-badges">
                      {s.badges.length > 0 ? (
                        s.badges.slice(0, 4).map((b) => (
                          <span key={b.id} title={b.label}>
                            {b.icon}
                          </span>
                        ))
                      ) : (
                        <span className="lb-gallery-nobadge">Yeni Başlangıç</span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="lb-list">
            {visibleStudents.map((s, idx) => {
              const isMe = s.id === activeStudentId;
              const is5A = s.className === "5A";
              const rankClass =
                idx === 0
                  ? "lb-rank--1"
                  : idx === 1
                  ? "lb-rank--2"
                  : idx === 2
                  ? "lb-rank--3"
                  : "";

              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedStudent(s)}
                  className={`lb-row lb-row--clickable ${
                    isMe ? "lb-row--me" : ""
                  }`}
                  aria-label={`${s.firstName} ${s.lastName} maskot profilini görüntüle`}
                >
                  <div className={`lb-rank ${rankClass}`}>{idx + 1}</div>

                  <div className="lb-avatar" title={`${s.firstName} maskotu`}>
                    <Mascot
                      equipped={s.equipped}
                      offsets={s.offsets}
                      crop="head-body"
                      showBackground
                    />
                  </div>

                  <div className="lb-student-info">
                    <div className="lb-student-name">
                      <span>
                        {s.firstName} {s.lastName}
                      </span>
                      {isMe && <span className="lb-me-tag">Sen</span>}
                    </div>
                    <div className="lb-student-sub">
                      <span>Seviye {s.mascotLevel}</span>
                      <span>·</span>
                      <span>{s.badges.length} rozet</span>
                      <span className="lb-inspect-hint">
                        <Eye size={12} /> Profili Gör
                      </span>
                    </div>
                  </div>

                  <span
                    className={`lb-class-badge ${
                      is5A ? "lb-class-badge--5a" : "lb-class-badge--5b"
                    }`}
                  >
                    {s.className} · {s.gender}
                  </span>

                  <div className="lb-score">
                    {s.totalPoints.toLocaleString("tr-TR")}
                    <span className="lb-score-unit">P</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Read-Only Student Mascot Profile Modal (STRICTLY NO MESSAGING/COMMENTS) */}
      {selectedStudent && (
        <div
          className="lb-modal-backdrop"
          onClick={() => setSelectedStudent(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`${selectedStudent.firstName} ${selectedStudent.lastName} profili`}
        >
          <div className="lb-modal" onClick={(e) => e.stopPropagation()}>
            <div className="lb-modal-head">
              <span className="lb-readonly-pill">
                <ShieldCheck size={13} />
                Salt Okunur Profil
              </span>
              <button
                type="button"
                className="lb-modal-close"
                onClick={() => setSelectedStudent(null)}
                aria-label="Kapat"
              >
                <X size={18} />
              </button>
            </div>

            <div className="lb-modal-stage">
              <Mascot
                equipped={selectedStudent.equipped}
                offsets={selectedStudent.offsets}
                showBackground
              />
              <span className="lb-modal-rank-badge">
                Genel Sıra #{selectedRank}
              </span>
            </div>

            <div className="lb-modal-identity">
              <h3 className="lb-modal-name">
                {selectedStudent.firstName} {selectedStudent.lastName}
              </h3>
              <div className="lb-modal-tags">
                <span
                  className={`lb-class-badge ${
                    selectedStudent.className === "5A"
                      ? "lb-class-badge--5a"
                      : "lb-class-badge--5b"
                  }`}
                >
                  {selectedStudent.className} · {selectedStudent.gender}
                </span>
                <span className="lb-modal-level">
                  Seviye {selectedStudent.mascotLevel}
                </span>
              </div>
            </div>

            <div className="lb-modal-stats">
              <div className="lb-modal-stat">
                <span className="lb-modal-stat-val">
                  {selectedStudent.totalPoints.toLocaleString("tr-TR")} P
                </span>
                <span className="lb-modal-stat-lbl">Toplam Puan</span>
              </div>
              <div className="lb-modal-stat">
                <span className="lb-modal-stat-val">
                  {selectedStudent.badges.length}
                </span>
                <span className="lb-modal-stat-lbl">Rozet</span>
              </div>
            </div>

            {/* Equipped Items */}
            <div className="lb-modal-section">
              <h4 className="lb-modal-sec-title">
                <Sparkles size={14} />
                Kuşandığı Eşyalar
              </h4>
              <div className="lb-modal-items">
                {MASCOT_CATEGORIES.map((cat) => {
                  const eqId = selectedStudent.equipped[cat.id];
                  const item = eqId ? MASCOT_ITEM_MAP[eqId] : null;
                  if (!item) return null;
                  return (
                    <span key={cat.id} className="lb-modal-item-chip">
                      <strong>{cat.label}:</strong> {item.name}
                    </span>
                  );
                })}
                {Object.keys(selectedStudent.equipped).length === 0 && (
                  <span className="lb-modal-muted">
                    Henüz özel aksesuar kuşanmamış.
                  </span>
                )}
              </div>
            </div>

            {/* Badges */}
            <div className="lb-modal-section">
              <h4 className="lb-modal-sec-title">
                <Award size={14} />
                Kazandığı Rozetler
              </h4>
              {selectedStudent.badges.length === 0 ? (
                <p className="lb-modal-muted">
                  Henüz rozet kazanılmamış. Oyun oynayarak ilk rozetini aç!
                </p>
              ) : (
                <div className="lb-badges-grid">
                  {selectedStudent.badges.map((badge) => (
                    <div
                      key={badge.id}
                      className={`lb-badge-card lb-badge-card--${badge.tone}`}
                      title={badge.description}
                    >
                      <span className="lb-badge-icon">{badge.icon}</span>
                      <span className="lb-badge-name">{badge.label}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
