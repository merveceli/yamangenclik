"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BookText,
  Camera,
  ClipboardCheck,
  Clock,
  Gamepad2,
  LayoutGrid,
  Layers,
  Mic,
  Radio,
  Sparkles,
  Users,
} from "lucide-react";
import TeacherLogoutButton from "@/components/TeacherLogoutButton";
import TeacherSessionsPanel, {
  type StudentSessionRecord,
} from "@/components/TeacherSessionsPanel";
import TeacherTributeNote from "@/components/TeacherTributeNote";
import PWAInstallButton from "@/components/PWAInstallButton";
import "./TeacherDashboardTabs.css";

export interface DashboardClassStat {
  id: string;
  name: string;
  classCode: string;
  gender: string;
  studentCount: number;
  totalPoints: number;
}

type DashboardTab = "summary" | "logs" | "modules";

export default function TeacherDashboardTabs({
  teacherName,
  classStats,
  sessions,
  rosterTotals,
  loadError,
}: {
  teacherName: string;
  classStats: DashboardClassStat[];
  sessions: StudentSessionRecord[];
  rosterTotals: { total5A: number; total5B: number };
  loadError: string | null;
}) {
  const [activeTab, setActiveTab] = useState<DashboardTab>("summary");

  return (
    <main className="tdt-page">
      {/* Compact Welcome Header */}
      <header className="tdt-header">
        <div>
          <h1 className="tdt-title">Öğretmen Yönetim Paneli</h1>
          <p className="tdt-welcome">
            Hoş geldiniz, <strong>{teacherName}</strong>
          </p>
        </div>
        <div className="tdt-header-actions">
          <PWAInstallButton variant="dark" />
          <TeacherLogoutButton />
        </div>
      </header>

      {/* Single-Section Tab Bar */}
      <nav className="tdt-tabs" aria-label="Panel bölümleri" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "summary"}
          className={`tdt-tab-btn ${activeTab === "summary" ? "is-active" : ""}`}
          onClick={() => setActiveTab("summary")}
        >
          <Sparkles size={16} />
          <span>Özet</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "logs"}
          className={`tdt-tab-btn ${activeTab === "logs" ? "is-active" : ""}`}
          onClick={() => setActiveTab("logs")}
        >
          <Clock size={16} />
          <span>Giriş Logları</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "modules"}
          className={`tdt-tab-btn ${activeTab === "modules" ? "is-active" : ""}`}
          onClick={() => setActiveTab("modules")}
        >
          <LayoutGrid size={16} />
          <span>Tüm Modüller</span>
        </button>
      </nav>

      {/* TAB 1: SUMMARY & CLASSES */}
      {activeTab === "summary" && (
        <section className="tdt-panel" aria-label="Özet ve sınıf durumu">
          <div className="tdt-section-head">
            <h2 className="tdt-section-title">Sınıf Durumu &amp; Hızlı Başlangıç</h2>
            <p className="tdt-section-hint">
              5A ve 5B sınıflarının mevcudunu görebilir, tek dokunuşla öğrenci
              yönetimine veya fotoğraf taramaya geçebilirsiniz.
            </p>
          </div>

          <div className="tdt-class-grid">
            {classStats.map((cls) => (
              <article key={cls.id} className="tdt-class-card">
                <div>
                  <span className="tdt-class-pill">
                    {cls.classCode} · {cls.gender} Sınıfı
                  </span>
                  <div className="tdt-class-count">{cls.studentCount} Öğrenci</div>
                  <div className="tdt-class-points">
                    Toplam Sınıf Puanı: {cls.totalPoints}
                  </div>
                </div>
                <Link
                  href={`/ogretmen/siniflar?classId=${cls.id}`}
                  className="tdt-manage-btn"
                >
                  Yönet
                  <ArrowRight size={15} />
                </Link>
              </article>
            ))}
          </div>

          <section className="tdt-ai-banner">
            <div className="tdt-ai-copy">
              <div className="tdt-ai-kicker">
                <Sparkles size={15} />
                Yeni Yapay Zeka Araçları
              </div>
              <h3 className="tdt-ai-title">
                Fotoğraftan kelime, sınav ve hikaye üretin — tek tek yazmayın!
              </h3>
              <p className="tdt-ai-desc">
                Ders kitabı fotoğrafı yükleyin, yazdırılabilir A4 çalışma kağıdı
                veya flash kart destesini saniyeler içinde oluşturun.
              </p>
            </div>
            <div className="tdt-ai-actions">
              <Link
                href="/ogretmen/kelimeler"
                className="tdt-cta-btn tdt-cta-btn--orange"
              >
                <Camera size={16} />
                Fotoğraftan Kelime Tara
              </Link>
              <Link
                href="/ogretmen/yapay-zeka"
                className="tdt-cta-btn tdt-cta-btn--lime"
              >
                <Sparkles size={16} />
                AI Stüdyosunu Aç
              </Link>
            </div>
          </section>

          <TeacherTributeNote />
        </section>
      )}

      {/* TAB 2: STUDENT LOGIN LOGS (Mon–Sun incl. Sat/Sun) */}
      {activeTab === "logs" && (
        <section className="tdt-panel" aria-label="Öğrenci giriş logları">
          <div className="tdt-section-head">
            <h2 className="tdt-section-title">Haftalık Giriş / Çıkış Logları</h2>
            <p className="tdt-section-hint">
              Pazartesi–Pazar (Cumartesi ve Pazar dahil) tüm öğrenci giriş ve
              çıkış saatlerini sınıf veya gün filtresiyle inceleyebilirsiniz.
            </p>
          </div>

          <TeacherSessionsPanel
            sessions={sessions}
            roster={rosterTotals}
            loadError={loadError}
          />
        </section>
      )}

      {/* TAB 3: ALL MODULES GRID */}
      {activeTab === "modules" && (
        <section className="tdt-panel" aria-label="Tüm öğretmen araçları">
          <div className="tdt-section-head">
            <h2 className="tdt-section-title">Tüm Modüller</h2>
            <p className="tdt-section-hint">
              İhtiyacınız olan yönetim aracına dokunarak doğrudan ilgili ekranı
              açabilirsiniz.
            </p>
          </div>

          <div className="tdt-modules-grid">
            <Link
              href="/ogretmen/oyunlar"
              className="tdt-mod-card tdt-mod-card--orange"
            >
              <Gamepad2 size={28} color="#D44E18" />
              <h3 className="tdt-mod-title">Oyun &amp; Ödev Stüdyosu</h3>
              <p className="tdt-mod-desc">
                Tek içerikten çoklu oyun şablonu üret, 5A/5B sınıflarına ödev ata
                ve WhatsApp&apos;tan duyur.
              </p>
            </Link>

            <Link
              href="/ogretmen/yapay-zeka"
              className="tdt-mod-card tdt-mod-card--dark"
            >
              <Sparkles size={28} color="#C5EF54" />
              <h3 className="tdt-mod-title">Yapay Zeka Stüdyosu</h3>
              <p className="tdt-mod-desc">
                Fotoğraftan A4 sınav/çalışma kağıdı, hikaye/diyalog üretici ve
                akıllı sınıf analizi.
              </p>
            </Link>

            <Link href="/ogretmen/flash-kartlar" className="tdt-mod-card">
              <Layers size={28} color="#F26E35" />
              <h3 className="tdt-mod-title">Flash Kart Yönetimi</h3>
              <p className="tdt-mod-desc">
                Deste oluştur, ünite veya fotoğraftan kelime ekle ve 5A/5B
                sınıflarına ata.
              </p>
            </Link>

            <Link href="/ogretmen/kelimeler" className="tdt-mod-card">
              <BookText size={28} color="#202020" />
              <h3 className="tdt-mod-title">Ortak Kelime Havuzu &amp; AI</h3>
              <p className="tdt-mod-desc">
                Toplu kelime girişi, anlam/fonetik üretimi ve onay kuyruğu.
              </p>
            </Link>

            <Link
              href="/ogretmen/telaffuz"
              className="tdt-mod-card tdt-mod-card--green"
            >
              <Mic size={28} color="#3F6212" />
              <h3 className="tdt-mod-title">Telaffuz Testi Kelimeleri</h3>
              <p className="tdt-mod-desc">
                Öğrencilerin mikrofonlu telaffuz listesini 5 üniteden belirle.
              </p>
            </Link>

            <Link href="/ogretmen/canli" className="tdt-mod-card">
              <Radio size={28} color="#E11D48" />
              <h3 className="tdt-mod-title">Canlı Sınıf Yarışması</h3>
              <p className="tdt-mod-desc">
                Takım yarışması başlat, anlık bildirim gönder ve WhatsApp&apos;tan
                duyur.
              </p>
            </Link>

            <Link href="/ogretmen/raporlar" className="tdt-mod-card">
              <BarChart3 size={28} color="#202020" />
              <h3 className="tdt-mod-title">Sınıf &amp; Öğrenci Raporları</h3>
              <p className="tdt-mod-desc">
                5A ve 5B sekmeleriyle tamamlanan ödev ve giriş sayılarını incele.
              </p>
            </Link>

            <Link href="/ogretmen/siniflar" className="tdt-mod-card">
              <Users size={28} color="#202020" />
              <h3 className="tdt-mod-title">Sınıf &amp; Öğrenci Yönetimi</h3>
              <p className="tdt-mod-desc">
                Excel/CSV ile öğrenci yükle, 5A ve 5B listelerini düzenle.
              </p>
            </Link>

            <Link href="/ogretmen/etkinlikler" className="tdt-mod-card">
              <ClipboardCheck size={28} color="#059669" />
              <h3 className="tdt-mod-title">Etkinlikler &amp; Sınavlar</h3>
              <p className="tdt-mod-desc">
                Ödev, kelime testi, sınav oluşturma ve otomatik değerlendirme.
              </p>
            </Link>
          </div>
        </section>
      )}
    </main>
  );
}
