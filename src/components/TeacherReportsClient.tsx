"use client";

import { useMemo, useState } from "react";
import { ClipboardCheck, LogIn, Search, Users } from "lucide-react";
import "./TeacherReportsClient.css";

export interface TeacherReportRow {
  id: string;
  className: "5A" | "5B" | string;
  gender: string;
  schoolNumber: string;
  fullName: string;
  totalPoints: number;
  stars: number;
  mascotLevel: number;
  completedHomeworkCount: number;
  totalAssignedHomeworkCount: number;
  completedFlashcardCount: number;
  totalLoginCount: number;
  lastLoginAt: string | null;
}

type ClassTab = "5A" | "5B" | "ALL";
type SortKey = "homework" | "logins" | "points" | "school_no";

function formatShortDateTime(iso: string | null): string {
  if (!iso) return "Henüz giriş yok";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Henüz giriş yok";
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export default function TeacherReportsClient({
  rows,
}: {
  rows: TeacherReportRow[];
}) {
  const [activeTab, setActiveTab] = useState<ClassTab>("5A");
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("homework");

  const counts = useMemo(() => {
    let c5a = 0;
    let c5b = 0;
    for (const r of rows) {
      if (r.className === "5A") c5a += 1;
      else if (r.className === "5B") c5b += 1;
    }
    return { c5a, c5b, all: rows.length };
  }, [rows]);

  const tabRows = useMemo(() => {
    if (activeTab === "ALL") return rows;
    return rows.filter((r) => r.className === activeTab);
  }, [rows, activeTab]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("tr-TR");
    const list = tabRows.filter((r) => {
      if (!q) return true;
      return (
        r.fullName.toLocaleLowerCase("tr-TR").includes(q) ||
        r.schoolNumber.toLocaleLowerCase("tr-TR").includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortKey === "homework") {
        return (
          b.completedHomeworkCount - a.completedHomeworkCount ||
          b.totalLoginCount - a.totalLoginCount ||
          a.fullName.localeCompare(b.fullName, "tr-TR")
        );
      }
      if (sortKey === "logins") {
        return (
          b.totalLoginCount - a.totalLoginCount ||
          b.completedHomeworkCount - a.completedHomeworkCount ||
          a.fullName.localeCompare(b.fullName, "tr-TR")
        );
      }
      if (sortKey === "points") {
        return b.totalPoints - a.totalPoints || a.fullName.localeCompare(b.fullName, "tr-TR");
      }
      return (
        a.schoolNumber.localeCompare(b.schoolNumber, "tr-TR", { numeric: true }) ||
        a.fullName.localeCompare(b.fullName, "tr-TR")
      );
    });
  }, [tabRows, search, sortKey]);

  const kpis = useMemo(() => {
    const studentCount = tabRows.length;
    const totalHomeworks = tabRows.reduce((s, r) => s + r.completedHomeworkCount, 0);
    const totalLogins = tabRows.reduce((s, r) => s + r.totalLoginCount, 0);
    const activeStudents = tabRows.filter((r) => r.totalLoginCount > 0).length;
    const avgHomeworks =
      studentCount > 0 ? (totalHomeworks / studentCount).toFixed(1) : "0.0";
    return {
      studentCount,
      totalHomeworks,
      totalLogins,
      activeStudents,
      avgHomeworks,
    };
  }, [tabRows]);

  const tabTitle =
    activeTab === "5A"
      ? "5A Sınıfı Raporu"
      : activeTab === "5B"
      ? "5B Sınıfı Raporu"
      : "Tüm Sınıflar Raporu (5A + 5B)";

  return (
    <div className="trc-root">
      {/* 5A / 5B Class Tabs */}
      <div className="trc-tabs" role="tablist" aria-label="Sınıf seçimi">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "5A"}
          className={`trc-tab trc-tab--5a ${activeTab === "5A" ? "trc-tab--active" : ""}`}
          onClick={() => setActiveTab("5A")}
        >
          <Users size={16} />
          5A Sınıfı
          <span className="trc-tab-count">{counts.c5a}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "5B"}
          className={`trc-tab trc-tab--5b ${activeTab === "5B" ? "trc-tab--active" : ""}`}
          onClick={() => setActiveTab("5B")}
        >
          <Users size={16} />
          5B Sınıfı
          <span className="trc-tab-count">{counts.c5b}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "ALL"}
          className={`trc-tab ${activeTab === "ALL" ? "trc-tab--active" : ""}`}
          onClick={() => setActiveTab("ALL")}
        >
          Tüm Sınıflar
          <span className="trc-tab-count">{counts.all}</span>
        </button>
      </div>

      {/* KPI Cards */}
      <section className="trc-kpi-grid" aria-label="Sınıf özeti">
        <div className="trc-kpi trc-kpi--dark">
          <span className="trc-kpi-label">Öğrenci Sayısı</span>
          <span className="trc-kpi-value">{kpis.studentCount}</span>
          <span className="trc-kpi-sub">{kpis.activeStudents} öğrenci giriş yaptı</span>
        </div>

        <div className="trc-kpi">
          <span className="trc-kpi-label">Tamamlanan Ödev</span>
          <span className="trc-kpi-value">{kpis.totalHomeworks}</span>
          <span className="trc-kpi-sub">Öğrenci başına ort. {kpis.avgHomeworks}</span>
        </div>

        <div className="trc-kpi">
          <span className="trc-kpi-label">Toplam Katılım / Giriş</span>
          <span className="trc-kpi-value">{kpis.totalLogins}</span>
          <span className="trc-kpi-sub">Haftanın 7 günü dahil oturum sayısı</span>
        </div>

        <div className="trc-kpi">
          <span className="trc-kpi-label">Aktif Katılım Oranı</span>
          <span className="trc-kpi-value">
            %{kpis.studentCount > 0 ? Math.round((kpis.activeStudents / kpis.studentCount) * 100) : 0}
          </span>
          <span className="trc-kpi-sub">En az 1 kez giriş yapan öğrenciler</span>
        </div>
      </section>

      {/* Main Report Table */}
      <section className="trc-card">
        <div className="trc-card-head">
          <div>
            <h2 className="trc-card-title">
              {tabTitle} ({filteredRows.length} Öğrenci)
            </h2>
            <p className="trc-card-sub">
              Her öğrencinin tamamlanan ödev sayısı ve toplam katılım/giriş sayısı ana sütun olarak gösterilir.
            </p>
          </div>

          <div className="trc-controls">
            <div className="trc-search-wrap">
              <Search size={15} className="trc-search-icon" />
              <input
                type="search"
                className="trc-input"
                placeholder="Öğrenci adı veya okul no ara..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              className="trc-select"
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
              aria-label="Sıralama ölçütü"
            >
              <option value="homework">Sırala: Tamamlanan Ödev</option>
              <option value="logins">Sırala: Katılım / Giriş</option>
              <option value="school_no">Sırala: Okul No</option>
              <option value="points">Sırala: Puan</option>
            </select>
          </div>
        </div>

        <div className="trc-table-wrap">
          {filteredRows.length === 0 ? (
            <div className="trc-empty">
              Seçili sınıf veya arama kriterine uygun öğrenci bulunamadı.
            </div>
          ) : (
            <table className="trc-table">
              <thead>
                <tr>
                  <th>Okul No</th>
                  <th>Ad Soyad</th>
                  <th>Sınıf</th>
                  <th className="trc-col-primary">Tamamlanan Ödev Sayısı</th>
                  <th className="trc-col-primary">Toplam Katılım / Giriş</th>
                  <th>Puan</th>
                  <th>Yıldız</th>
                  <th>Maskot</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row) => {
                  const is5A = row.className === "5A";
                  return (
                    <tr key={row.id}>
                      <td className="trc-student-no">{row.schoolNumber}</td>
                      <td className="trc-student-name">{row.fullName}</td>
                      <td>
                        <span
                          className={`trc-class-chip ${
                            is5A ? "trc-class-chip--5a" : "trc-class-chip--5b"
                          }`}
                        >
                          {row.className} · {row.gender}
                        </span>
                      </td>
                      <td className="trc-metric-cell">
                        <span
                          className={`trc-metric-badge ${
                            row.completedHomeworkCount > 0
                              ? "trc-metric-badge--hw"
                              : "trc-metric-badge--hw-zero"
                          }`}
                        >
                          <ClipboardCheck size={14} />
                          {row.completedHomeworkCount}
                          {row.totalAssignedHomeworkCount > 0
                            ? ` / ${row.totalAssignedHomeworkCount}`
                            : ""}{" "}
                          ödev
                        </span>
                        {row.completedFlashcardCount > 0 && (
                          <span className="trc-metric-meta">
                            +{row.completedFlashcardCount} flash kart seti tamamlandı
                          </span>
                        )}
                      </td>
                      <td className="trc-metric-cell">
                        <span
                          className={`trc-metric-badge ${
                            row.totalLoginCount > 0
                              ? "trc-metric-badge--login"
                              : "trc-metric-badge--login-zero"
                          }`}
                        >
                          <LogIn size={14} />
                          {row.totalLoginCount} giriş
                        </span>
                        <span className="trc-metric-meta">
                          Son: {formatShortDateTime(row.lastLoginAt)}
                        </span>
                      </td>
                      <td style={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                        {row.totalPoints}
                      </td>
                      <td style={{ fontWeight: 700, color: "#b45309", fontVariantNumeric: "tabular-nums" }}>
                        {row.stars}
                      </td>
                      <td style={{ fontWeight: 600, color: "#68665f" }}>
                        Seviye {row.mascotLevel}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
