"use client";

import { useMemo, useState } from "react";
import "./TeacherSessionsPanel.css";

export interface StudentSessionRecord {
  id: string;
  student_id: string;
  student_no: string;
  full_name: string;
  class_name: string;
  gender: string;
  login_at: string;
  logout_at: string | null;
}

interface ClassRosterTotals {
  total5A: number;
  total5B: number;
}

interface TeacherSessionsPanelProps {
  sessions: StudentSessionRecord[];
  roster: ClassRosterTotals;
  loadError?: string | null;
}

const ISTANBUL_TZ = "Europe/Istanbul";

function getIstanbulDateKey(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: ISTANBUL_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value ?? "";
  const month = parts.find((p) => p.type === "month")?.value ?? "";
  const day = parts.find((p) => p.type === "day")?.value ?? "";
  return `${year}-${month}-${day}`;
}

function formatTurkishDateAndDay(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: ISTANBUL_TZ,
    day: "numeric",
    month: "long",
    weekday: "long",
  }).format(date);
}

function formatTurkishTime(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: ISTANBUL_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

function getTodayKey(): string {
  return getIstanbulDateKey(new Date().toISOString());
}

export default function TeacherSessionsPanel({
  sessions,
  roster,
  loadError,
}: TeacherSessionsPanelProps) {
  const [classFilter, setClassFilter] = useState<"ALL" | "5A" | "5B">("ALL");
  const [dateFilter, setDateFilter] = useState<string>("");

  // Sessions filtered by date (used for class summary so counts match selected date)
  const dateFilteredSessions = useMemo(() => {
    if (!dateFilter) return sessions;
    return sessions.filter((s) => getIstanbulDateKey(s.login_at) === dateFilter);
  }, [sessions, dateFilter]);

  // Sessions filtered by both class and date (used for the logs table)
  const filteredSessions = useMemo(() => {
    if (classFilter === "ALL") return dateFilteredSessions;
    return dateFilteredSessions.filter((s) => s.class_name === classFilter);
  }, [dateFilteredSessions, classFilter]);

  // Compute summary metrics
  const summary = useMemo(() => {
    const uniqueAll = new Set<string>();
    const activeAll = new Set<string>();
    const unique5A = new Set<string>();
    const active5A = new Set<string>();
    const unique5B = new Set<string>();
    const active5B = new Set<string>();

    for (const s of dateFilteredSessions) {
      uniqueAll.add(s.student_id);
      if (!s.logout_at) activeAll.add(s.student_id);

      if (s.class_name === "5A") {
        unique5A.add(s.student_id);
        if (!s.logout_at) active5A.add(s.student_id);
      } else if (s.class_name === "5B") {
        unique5B.add(s.student_id);
        if (!s.logout_at) active5B.add(s.student_id);
      }
    }

    const totalRoster = roster.total5A + roster.total5B;

    return {
      totalStudents: totalRoster,
      loggedInAll: uniqueAll.size,
      activeAll: activeAll.size,
      pctAll:
        totalRoster > 0 ? Math.min(100, Math.round((uniqueAll.size / totalRoster) * 100)) : 0,

      loggedIn5A: unique5A.size,
      active5A: active5A.size,
      pct5A:
        roster.total5A > 0
          ? Math.min(100, Math.round((unique5A.size / roster.total5A) * 100))
          : 0,

      loggedIn5B: unique5B.size,
      active5B: active5B.size,
      pct5B:
        roster.total5B > 0
          ? Math.min(100, Math.round((unique5B.size / roster.total5B) * 100))
          : 0,
    };
  }, [dateFilteredSessions, roster]);

  const dateScopeLabel = dateFilter
    ? `${formatTurkishDateAndDay(`${dateFilter}T12:00:00Z`)} için`
    : "Tüm tarihler için";

  return (
    <div className="tsp-root">
      {/* Sınıf Özeti */}
      <section className="tsp-section" aria-label="Sınıf Özeti">
        <div className="tsp-section-header">
          <div className="tsp-title-group">
            <span className="tsp-eyebrow">Anlık Katılım</span>
            <h2 className="tsp-title">Sınıf Özeti</h2>
            <p className="tsp-subtitle">
              {dateScopeLabel} sisteme giriş yapan ve aktif olan öğrenci sayıları.
            </p>
          </div>
        </div>

        <div className="tsp-summary-grid">
          {/* Total */}
          <div className="tsp-stat-card tsp-stat-card--dark">
            <div className="tsp-stat-top">
              <span className="tsp-stat-badge tsp-stat-badge--dark">Toplam Öğrenci</span>
              <span className="tsp-active-pill tsp-active-pill--dark">
                <span className="tsp-active-dot tsp-active-dot--lime" />
                {summary.activeAll} aktif
              </span>
            </div>
            <div className="tsp-stat-value-row">
              <span className="tsp-stat-value">{summary.loggedInAll}</span>
              <span className="tsp-stat-denom">/ {summary.totalStudents}</span>
            </div>
            <div className="tsp-stat-meta">
              <div className="tsp-stat-caption">
                <span>Sisteme giriş yapan (tekil)</span>
                <span>%{summary.pctAll}</span>
              </div>
              <div className="tsp-progress-track tsp-progress-track--dark">
                <div
                  className="tsp-progress-fill tsp-progress-fill--lime"
                  style={{ width: `${summary.pctAll}%` }}
                />
              </div>
            </div>
          </div>

          {/* 5A Kız */}
          <div className="tsp-stat-card">
            <div className="tsp-stat-top">
              <span className="tsp-stat-badge tsp-stat-badge--5a">5A (Kız)</span>
              <span className="tsp-active-pill">
                <span className="tsp-active-dot" />
                {summary.active5A} aktif
              </span>
            </div>
            <div className="tsp-stat-value-row">
              <span className="tsp-stat-value">{summary.loggedIn5A}</span>
              <span className="tsp-stat-denom">/ {roster.total5A}</span>
            </div>
            <div className="tsp-stat-meta">
              <div className="tsp-stat-caption">
                <span>Giriş yapan öğrenci</span>
                <span>%{summary.pct5A}</span>
              </div>
              <div className="tsp-progress-track">
                <div
                  className="tsp-progress-fill tsp-progress-fill--orange"
                  style={{ width: `${summary.pct5A}%` }}
                />
              </div>
            </div>
          </div>

          {/* 5B Erkek */}
          <div className="tsp-stat-card">
            <div className="tsp-stat-top">
              <span className="tsp-stat-badge tsp-stat-badge--5b">5B (Erkek)</span>
              <span className="tsp-active-pill">
                <span className="tsp-active-dot" />
                {summary.active5B} aktif
              </span>
            </div>
            <div className="tsp-stat-value-row">
              <span className="tsp-stat-value">{summary.loggedIn5B}</span>
              <span className="tsp-stat-denom">/ {roster.total5B}</span>
            </div>
            <div className="tsp-stat-meta">
              <div className="tsp-stat-caption">
                <span>Giriş yapan öğrenci</span>
                <span>%{summary.pct5B}</span>
              </div>
              <div className="tsp-progress-track">
                <div
                  className="tsp-progress-fill"
                  style={{ width: `${summary.pct5B}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Öğrenci Giriş–Çıkış Kayıtları */}
      <section className="tsp-section" aria-label="Öğrenci Giriş–Çıkış Kayıtları">
        <div className="tsp-section-header">
          <div className="tsp-title-group">
            <span className="tsp-eyebrow">Oturum Takibi</span>
            <h2 className="tsp-title">Öğrenci Giriş–Çıkış Kayıtları</h2>
            <p className="tsp-subtitle">
              Her öğrencinin tarih, gün adı, giriş ve çıkış saatleri listelenir.
            </p>
          </div>
        </div>

        {loadError && (
          <div className="tsp-notice" role="alert">
            Oturum tablosu okunamadı: {loadError}. Lütfen{" "}
            <code>supabase/migrations/20261223_student_sessions.sql</code> migration dosyasının
            Supabase üzerinde çalıştırıldığından emin olun.
          </div>
        )}

        {/* Filters */}
        <div className="tsp-filters">
          <div className="tsp-filter-group" role="group" aria-label="Sınıf filtresi">
            <span className="tsp-filter-label">Sınıf:</span>
            <button
              type="button"
              className={`tsp-filter-btn ${classFilter === "ALL" ? "tsp-filter-btn--active" : ""}`}
              onClick={() => setClassFilter("ALL")}
            >
              Tümü
            </button>
            <button
              type="button"
              className={`tsp-filter-btn ${classFilter === "5A" ? "tsp-filter-btn--active" : ""}`}
              onClick={() => setClassFilter("5A")}
            >
              5A (Kız)
            </button>
            <button
              type="button"
              className={`tsp-filter-btn ${classFilter === "5B" ? "tsp-filter-btn--active" : ""}`}
              onClick={() => setClassFilter("5B")}
            >
              5B (Erkek)
            </button>
          </div>

          <div className="tsp-filter-group" role="group" aria-label="Tarih filtresi">
            <span className="tsp-filter-label">Tarih:</span>
            <input
              type="date"
              className="tsp-date-input"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Tarih seçin"
            />
            <button
              type="button"
              className={`tsp-filter-btn ${dateFilter === getTodayKey() ? "tsp-filter-btn--active" : ""}`}
              onClick={() => setDateFilter(getTodayKey())}
            >
              Bugün
            </button>
            {dateFilter && (
              <button
                type="button"
                className="tsp-filter-btn"
                onClick={() => setDateFilter("")}
              >
                Tüm Tarihler
              </button>
            )}
          </div>
        </div>

        {/* Table */}
        <div className="tsp-table-wrap">
          {filteredSessions.length === 0 ? (
            <div className="tsp-empty">
              Seçili filtrelere uygun öğrenci giriş–çıkış kaydı bulunamadı.
            </div>
          ) : (
            <table className="tsp-table">
              <thead>
                <tr>
                  <th>Okul No</th>
                  <th>Ad Soyad</th>
                  <th>Sınıf</th>
                  <th>Tarih ve Gün</th>
                  <th>Giriş Saati</th>
                  <th>Çıkış Saati</th>
                </tr>
              </thead>
              <tbody>
                {filteredSessions.map((session) => {
                  const is5A = session.class_name === "5A";
                  return (
                    <tr key={session.id}>
                      <td className="tsp-student-no">{session.student_no}</td>
                      <td className="tsp-student-name">{session.full_name}</td>
                      <td>
                        <span
                          className={`tsp-class-chip ${
                            is5A ? "tsp-class-chip--5a" : "tsp-class-chip--5b"
                          }`}
                        >
                          {session.class_name} · {session.gender}
                        </span>
                      </td>
                      <td className="tsp-date-cell">
                        {formatTurkishDateAndDay(session.login_at)}
                      </td>
                      <td className="tsp-time">{formatTurkishTime(session.login_at)}</td>
                      <td>
                        {session.logout_at ? (
                          <span className="tsp-time">
                            {formatTurkishTime(session.logout_at)}
                          </span>
                        ) : (
                          <span className="tsp-logout-badge">
                            <span className="tsp-active-dot" />
                            Aktif
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="tsp-count-note">
          <span>Gösterilen kayıt: {filteredSessions.length}</span>
          <span>Toplam yüklenen oturum: {sessions.length}</span>
        </div>
      </section>
    </div>
  );
}
