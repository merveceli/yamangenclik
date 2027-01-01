"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  ClipboardCheck,
  Clock,
  FolderKanban,
  Gamepad2,
  LayoutGrid,
  Layers,
  Mic,
  PlusCircle,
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
import TeacherArcadeCreator, {
  type CreationMeta,
} from "@/components/TeacherArcadeCreator";
import TeacherMyActivities from "@/components/TeacherMyActivities";
import TeacherGameWorkspace from "@/components/TeacherGameWorkspace";
import type { ArcadeGamePack } from "@/lib/games/arcade-pack-shared";
import "./TeacherDashboardTabs.css";

export interface DashboardClassStat {
  id: string;
  name: string;
  classCode: string;
  gender: string;
  studentCount: number;
  totalPoints: number;
}

type PrimaryView = "create" | "activities";
type SecondaryView = "classes" | "logs" | "modules";

export default function TeacherDashboardTabs({
  teacherName,
  classStats,
  sessions,
  rosterTotals,
  loadError,
  initialPacks = [],
  initialSubmissionCounts = {},
}: {
  teacherName: string;
  classStats: DashboardClassStat[];
  sessions: StudentSessionRecord[];
  rosterTotals: { total5A: number; total5B: number };
  loadError: string | null;
  initialPacks?: ArcadeGamePack[];
  initialSubmissionCounts?: Record<string, number>;
}) {
  const [primaryView, setPrimaryView] = useState<PrimaryView>("create");
  const [secondaryView, setSecondaryView] = useState<SecondaryView>("classes");

  const [packs, setPacks] = useState<ArcadeGamePack[]>(initialPacks);
  const [submissionCounts] = useState<Record<string, number>>(
    initialSubmissionCounts
  );

  const [workspacePack, setWorkspacePack] = useState<ArcadeGamePack | null>(null);
  const [workspaceTab, setWorkspaceTab] = useState<"preview" | "edit" | "ai">(
    "preview"
  );
  const [creationMeta, setCreationMeta] = useState<CreationMeta | null>(null);

  const firstName = useMemo(
    () => teacherName.trim() || "Öğretmenim",
    [teacherName]
  );

  const handleCreated = (pack: ArcadeGamePack, meta: CreationMeta) => {
    setPacks((prev) => [pack, ...prev]);
    setCreationMeta(meta);
    setWorkspaceTab("preview");
    setWorkspacePack(pack);
  };

  const handleOpenWorkspace = (
    pack: ArcadeGamePack,
    tab: "preview" | "edit" | "ai"
  ) => {
    setCreationMeta(null);
    setWorkspaceTab(tab);
    setWorkspacePack(pack);
  };

  const handlePackUpdated = (updated: ArcadeGamePack) => {
    setPacks((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
    setWorkspacePack(updated);
  };

  return (
    <main className="yts-page">
      {/* A. Welcome Header */}
      <header className="yts-header">
        <div className="yts-welcome-block">
          <h1 className="yts-title">Hoş geldiniz, {firstName}</h1>
          <p className="yts-subtitle">
            İçeriği verin, sınıfı ve oyunu seçin; oluşturup önizleyin ve hazır
            olduğunda öğrencilerinize yayınlayın.
          </p>
        </div>

        <div className="yts-header-actions">
          <PWAInstallButton variant="dark" />
          <TeacherLogoutButton />
        </div>
      </header>

      {/* B. Primary Padlet Arcade Switch: Yeni Etkinlik Oluştur | Etkinliklerim */}
      <section aria-label="Etkinlik oluşturma ve yönetim">
        <div className="yts-workspace-head" style={{ marginBottom: 16 }}>
          <nav
            className="yts-secondary-tabs"
            aria-label="Ana görünüm"
            role="tablist"
          >
            <button
              type="button"
              role="tab"
              aria-selected={primaryView === "create"}
              className={`yts-tab-btn ${
                primaryView === "create" ? "is-active" : ""
              }`}
              onClick={() => setPrimaryView("create")}
            >
              <PlusCircle size={15} />
              <span>Yeni Etkinlik Oluştur</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={primaryView === "activities"}
              className={`yts-tab-btn ${
                primaryView === "activities" ? "is-active" : ""
              }`}
              onClick={() => setPrimaryView("activities")}
            >
              <FolderKanban size={15} />
              <span>Etkinliklerim ({packs.length})</span>
            </button>
          </nav>

          <Link href="/ogretmen/raporlar" className="yts-reports-link">
            <BarChart3 size={15} />
            <span>Sınıf Raporları</span>
          </Link>
        </div>

        {primaryView === "create" ? (
          <TeacherArcadeCreator
            classStats={classStats}
            onCreated={handleCreated}
          />
        ) : (
          <TeacherMyActivities
            packs={packs}
            submissionCounts={submissionCounts}
            classStats={classStats}
            onOpenWorkspace={handleOpenWorkspace}
            onGoCreate={() => setPrimaryView("create")}
            onPacksChange={setPacks}
          />
        )}
      </section>

      {/* C. Preserved Secondary Management Area */}
      <section
        className="yts-workspace"
        aria-label="Sınıf özeti ve yönetim araçları"
      >
        <div className="yts-workspace-head">
          <nav
            className="yts-secondary-tabs"
            aria-label="Yönetim görünümleri"
            role="tablist"
          >
            <button
              type="button"
              role="tab"
              aria-selected={secondaryView === "classes"}
              className={`yts-tab-btn ${
                secondaryView === "classes" ? "is-active" : ""
              }`}
              onClick={() => setSecondaryView("classes")}
            >
              <Users size={15} />
              <span>Sınıflarım</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={secondaryView === "logs"}
              className={`yts-tab-btn ${
                secondaryView === "logs" ? "is-active" : ""
              }`}
              onClick={() => setSecondaryView("logs")}
            >
              <Clock size={15} />
              <span>Giriş Logları</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={secondaryView === "modules"}
              className={`yts-tab-btn ${
                secondaryView === "modules" ? "is-active" : ""
              }`}
              onClick={() => setSecondaryView("modules")}
            >
              <LayoutGrid size={15} />
              <span>Tüm Modüller</span>
            </button>
          </nav>
        </div>

        {secondaryView === "classes" && (
          <div className="yts-secondary-body">
            <div className="yts-class-grid">
              {classStats.map((cls) => (
                <article key={cls.id} className="yts-class-card">
                  <div className="yts-class-meta">
                    <span className="yts-class-name">
                      {cls.classCode} · {cls.gender} Sınıfı
                    </span>
                    <div className="yts-class-number">
                      {cls.studentCount} öğrenci
                    </div>
                    <div className="yts-class-points">
                      Toplam puan: {cls.totalPoints.toLocaleString("tr-TR")}
                    </div>
                  </div>
                  <Link
                    href={`/ogretmen/siniflar?classId=${cls.id}`}
                    className="yts-manage-link"
                  >
                    <span>Sınıfı Yönet</span>
                    <ArrowRight size={15} />
                  </Link>
                </article>
              ))}
            </div>

            <TeacherTributeNote />
          </div>
        )}

        {secondaryView === "logs" && (
          <div className="yts-secondary-body">
            <div className="yts-log-intro">
              <h3 className="yts-sub-title">Haftalık Giriş ve Çıkış Kayıtları</h3>
              <p className="yts-section-desc">
                Pazartesi–Pazar tüm öğrenci giriş ve çıkış saatlerini sınıf veya
                gün filtresiyle inceleyin.
              </p>
            </div>
            <TeacherSessionsPanel
              sessions={sessions}
              roster={rosterTotals}
              loadError={loadError}
            />
          </div>
        )}

        {secondaryView === "modules" && (
          <div className="yts-secondary-body">
            <div className="yts-modules-grid">
              <Link href="/ogretmen/oyunlar" className="yts-mod-link">
                <Gamepad2 size={18} />
                <div>
                  <strong>Oyun ve Ödev Stüdyosu</strong>
                  <span>Çoklu oyun şablonları, ödev atama ve paylaşım</span>
                </div>
              </Link>
              <Link href="/ogretmen/yapay-zeka" className="yts-mod-link">
                <Sparkles size={18} />
                <div>
                  <strong>Yapay Zeka Stüdyosu</strong>
                  <span>A4 çalışma kağıdı, hikaye/diyalog ve sınıf analizi</span>
                </div>
              </Link>
              <Link href="/ogretmen/flash-kartlar" className="yts-mod-link">
                <Layers size={18} />
                <div>
                  <strong>Flash Kart Yönetimi</strong>
                  <span>Deste oluşturma, sınıf ataması ve performans takibi</span>
                </div>
              </Link>
              <Link href="/ogretmen/kelimeler" className="yts-mod-link">
                <BookOpen size={18} />
                <div>
                  <strong>Ortak Kelime Havuzu</strong>
                  <span>Toplu giriş, fotoğraf/PDF/Word tarama ve onay</span>
                </div>
              </Link>
              <Link href="/ogretmen/hizli-kelime" className="yts-mod-link">
                <PlusCircle size={18} />
                <div>
                  <strong>Hızlı Kelime Yayınla</strong>
                  <span>Alt bölüm (1A–1E) oluşturma, Word/PDF/Excel yükleme</span>
                </div>
              </Link>
              <Link href="/ogretmen/karma-quiz" className="yts-mod-link">
                <ClipboardCheck size={18} />
                <div>
                  <strong>Karma Quiz Oluştur</strong>
                  <span>Çoklu ünite ve alt bölüm seçerek dengeli quiz</span>
                </div>
              </Link>
              <Link href="/ogretmen/telaffuz" className="yts-mod-link">
                <Mic size={18} />
                <div>
                  <strong>Telaffuz Testi Kelimeleri</strong>
                  <span>Mikrofonlu telaffuz listesi ve Word aktarımı</span>
                </div>
              </Link>
              <Link href="/ogretmen/canli" className="yts-mod-link">
                <Radio size={18} />
                <div>
                  <strong>Canlı Sınıf Yarışması</strong>
                  <span>Takım yarışması başlatma ve anlık duyuru</span>
                </div>
              </Link>
              <Link href="/ogretmen/raporlar" className="yts-mod-link">
                <BarChart3 size={18} />
                <div>
                  <strong>Sınıf ve Öğrenci Raporları</strong>
                  <span>5A ve 5B ödev tamamlama ve katılım istatistikleri</span>
                </div>
              </Link>
              <Link href="/ogretmen/siniflar" className="yts-mod-link">
                <Users size={18} />
                <div>
                  <strong>Sınıf ve Öğrenci Yönetimi</strong>
                  <span>Excel/CSV/Word ile öğrenci ekleme ve şube listeleri</span>
                </div>
              </Link>
              <Link href="/ogretmen/etkinlikler" className="yts-mod-link">
                <ClipboardCheck size={18} />
                <div>
                  <strong>Etkinlikler ve Sınavlar</strong>
                  <span>Klasik ödev, kelime testi ve değerlendirme takibi</span>
                </div>
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* D. Preview, Inline Edit & AI Chat Workspace */}
      {workspacePack && (
        <TeacherGameWorkspace
          pack={workspacePack}
          classStats={classStats}
          creationMeta={creationMeta}
          initialTab={workspaceTab}
          onClose={() => {
            setWorkspacePack(null);
            setCreationMeta(null);
          }}
          onPackUpdated={handlePackUpdated}
        />
      )}
    </main>
  );
}
