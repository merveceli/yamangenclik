"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  BookText,
  ChevronRight,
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

type SecondaryView = "classes" | "logs" | "modules";

interface ActivityTemplate {
  id: string;
  title: string;
  kicker: string;
  description: string;
  href: string;
  tone: "orange" | "lime" | "ink" | "sage" | "sand" | "rose";
  icon: typeof Gamepad2;
  visualKind: "game" | "cards" | "homework" | "worksheet" | "words" | "live";
  buildHref: (topic: string, selectedClass: DashboardClassStat | null) => string;
}

const SAMPLE_TOPICS = [
  "Unit 5 – Health",
  "Daily Routines",
  "School Life",
  "My Town",
] as const;

const ACTIVITY_TEMPLATES: ActivityTemplate[] = [
  {
    id: "game",
    title: "Oyun Etkinliği",
    kicker: "Oyun Stüdyosu",
    description:
      "Köstebek Yakala, Balon Patlat, Hafıza, Eşleştirme veya Quiz oyunu oluşturun.",
    href: "/ogretmen/oyunlar",
    tone: "orange",
    icon: Gamepad2,
    visualKind: "game",
    buildHref: (topic, cls) => {
      const qs = new URLSearchParams();
      if (topic) qs.set("topic", topic);
      if (cls) qs.set("class", cls.classCode);
      const query = qs.toString();
      return query ? `/ogretmen/oyunlar?${query}` : "/ogretmen/oyunlar";
    },
  },
  {
    id: "flashcard",
    title: "Flash Kart Destesi",
    kicker: "Kelime ve Kart",
    description:
      "Üniteden, fotoğraftan veya Word belgesinden otomatik kart destesi hazırlayın.",
    href: "/ogretmen/flash-kartlar",
    tone: "lime",
    icon: Layers,
    visualKind: "cards",
    buildHref: (topic) => {
      const qs = new URLSearchParams({ mode: "new" });
      if (topic) qs.set("topic", topic);
      return `/ogretmen/flash-kartlar?${qs.toString()}`;
    },
  },
  {
    id: "homework",
    title: "Ödev ve Kelime Testi",
    kicker: "Sınıf Ödevi",
    description:
      "Sınıflara teslim tarihli ödev veya kelime testi atayın, tamamlanmayı izleyin.",
    href: "/ogretmen/etkinlikler",
    tone: "sage",
    icon: ClipboardCheck,
    visualKind: "homework",
    buildHref: (topic, cls) => {
      const qs = new URLSearchParams();
      if (topic) qs.set("topic", topic);
      if (cls) qs.set("classId", cls.id);
      const query = qs.toString();
      return query ? `/ogretmen/etkinlikler?${query}` : "/ogretmen/etkinlikler";
    },
  },
  {
    id: "worksheet",
    title: "Çalışma Kağıdı ve Sınav",
    kicker: "Yapay Zeka Stüdyosu",
    description:
      "Yazdırılabilir A4 test, boşluk doldurma veya okuma metni üretin.",
    href: "/ogretmen/yapay-zeka",
    tone: "ink",
    icon: Sparkles,
    visualKind: "worksheet",
    buildHref: (topic) => {
      const qs = new URLSearchParams({ tab: "worksheet" });
      if (topic) qs.set("topic", topic);
      return `/ogretmen/yapay-zeka?${qs.toString()}`;
    },
  },
  {
    id: "vocabulary",
    title: "Ortak Kelime Havuzu",
    kicker: "Kelime Yönetimi",
    description:
      "Konudan AI ile kelime seti üretin ya da fotoğraf, PDF ve Word dosyası taratın.",
    href: "/ogretmen/kelimeler",
    tone: "sand",
    icon: BookText,
    visualKind: "words",
    buildHref: (topic) => {
      const qs = new URLSearchParams();
      if (topic) qs.set("topic", topic);
      const query = qs.toString();
      return query ? `/ogretmen/kelimeler?${query}` : "/ogretmen/kelimeler";
    },
  },
  {
    id: "live",
    title: "Canlı Sınıf Yarışması",
    kicker: "Etkileşimli Ders",
    description:
      "5A ve 5B için sınıf içi takım yarışması başlatın ve anında duyurun.",
    href: "/ogretmen/canli",
    tone: "rose",
    icon: Radio,
    visualKind: "live",
    buildHref: () => "/ogretmen/canli",
  },
];

function TemplatePreview({ kind }: { kind: ActivityTemplate["visualKind"] }) {
  if (kind === "game") {
    return (
      <div className="yts-mini-ui yts-mini-game" aria-hidden="true">
        <div className="yts-mini-row">
          <span className="yts-mini-tile" />
          <span className="yts-mini-tile is-accent" />
          <span className="yts-mini-tile" />
        </div>
        <div className="yts-mini-row">
          <span className="yts-mini-tile is-dark" />
          <span className="yts-mini-tile" />
          <span className="yts-mini-tile is-accent" />
        </div>
      </div>
    );
  }
  if (kind === "cards") {
    return (
      <div className="yts-mini-ui yts-mini-cards" aria-hidden="true">
        <span className="yts-mini-card is-back" />
        <span className="yts-mini-card is-front">
          <span className="yts-mini-line is-wide" />
          <span className="yts-mini-line is-mid" />
        </span>
      </div>
    );
  }
  if (kind === "homework") {
    return (
      <div className="yts-mini-ui yts-mini-list" aria-hidden="true">
        <span className="yts-mini-list-row">
          <span className="yts-mini-check" />
          <span className="yts-mini-line is-wide" />
        </span>
        <span className="yts-mini-list-row">
          <span className="yts-mini-check" />
          <span className="yts-mini-line is-mid" />
        </span>
        <span className="yts-mini-list-row">
          <span className="yts-mini-check is-empty" />
          <span className="yts-mini-line is-short" />
        </span>
      </div>
    );
  }
  if (kind === "worksheet") {
    return (
      <div className="yts-mini-ui yts-mini-sheet" aria-hidden="true">
        <span className="yts-mini-sheet-bar" />
        <span className="yts-mini-line is-wide is-light" />
        <span className="yts-mini-line is-mid is-light" />
        <span className="yts-mini-line is-short is-light" />
      </div>
    );
  }
  if (kind === "words") {
    return (
      <div className="yts-mini-ui yts-mini-pairs" aria-hidden="true">
        <span className="yts-mini-pair">
          <span className="yts-mini-line is-short" />
          <span className="yts-mini-line is-mid is-muted" />
        </span>
        <span className="yts-mini-pair">
          <span className="yts-mini-line is-mid" />
          <span className="yts-mini-line is-short is-muted" />
        </span>
      </div>
    );
  }
  return (
    <div className="yts-mini-ui yts-mini-live" aria-hidden="true">
      <span className="yts-mini-bar is-a" />
      <span className="yts-mini-bar is-b" />
    </div>
  );
}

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
  const router = useRouter();
  const [topic, setTopic] = useState("");
  const [selectedClassId, setSelectedClassId] = useState<string>("all");
  const [secondaryView, setSecondaryView] = useState<SecondaryView>("classes");

  const totalStudents = useMemo(
    () => classStats.reduce((sum, cls) => sum + cls.studentCount, 0),
    [classStats]
  );

  const selectedClass = useMemo(
    () => classStats.find((cls) => cls.id === selectedClassId) ?? null,
    [classStats, selectedClassId]
  );

  const firstName = useMemo(() => {
    const trimmed = teacherName.trim();
    return trimmed || "Öğretmenim";
  }, [teacherName]);

  const handleContinue = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = topic.trim();
    const gameTemplate = ACTIVITY_TEMPLATES[0];
    router.push(gameTemplate.buildHref(cleaned, selectedClass));
  };

  return (
    <main className="yts-page">
      {/* A. Calm Welcome Header */}
      <header className="yts-header">
        <div className="yts-welcome-block">
          <h1 className="yts-title">Hoş geldiniz, {firstName}</h1>
          <p className="yts-subtitle">
            Konuyu yazın, sınıfı seçin ve hazır bir şablonla etkinliğinizi
            saniyeler içinde oluşturun.
          </p>
        </div>

        <div className="yts-header-actions">
          <PWAInstallButton variant="dark" />
          <TeacherLogoutButton />
        </div>
      </header>

      {/* B + C. Central Creation Studio Composer */}
      <section className="yts-composer" aria-label="Etkinlik oluşturma başlangıcı">
        <form onSubmit={handleContinue} className="yts-composer-form">
          <label htmlFor="yts-topic-input" className="yts-field-label">
            Ne oluşturmak istiyorsunuz?
          </label>

          <div className="yts-input-row">
            <input
              id="yts-topic-input"
              type="text"
              className="yts-topic-input"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Örn. Unit 5 – Health, günlük rutinler, İngilizce kelimeler..."
              autoComplete="off"
            />
            <button type="submit" className="yts-continue-btn">
              <span>Devam Et</span>
              <ArrowRight size={18} strokeWidth={2.4} />
            </button>
          </div>

          <div className="yts-composer-footer">
            {/* C. Class Selector */}
            <div className="yts-class-picker" role="group" aria-label="Sınıf seçimi">
              <span className="yts-picker-label">Sınıf</span>
              <div className="yts-segment">
                <button
                  type="button"
                  onClick={() => setSelectedClassId("all")}
                  className={`yts-seg-btn ${
                    selectedClassId === "all" ? "is-active" : ""
                  }`}
                >
                  Tüm Sınıflar
                  <span className="yts-seg-count">{totalStudents}</span>
                </button>
                {classStats.map((cls) => (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => setSelectedClassId(cls.id)}
                    className={`yts-seg-btn ${
                      selectedClassId === cls.id ? "is-active" : ""
                    }`}
                  >
                    {cls.classCode} · {cls.gender}
                    <span className="yts-seg-count">{cls.studentCount}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Quiet Sample Topic Shortcuts */}
            <div className="yts-samples" aria-label="Örnek konular">
              <span className="yts-picker-label">Örnekler</span>
              <div className="yts-sample-list">
                {SAMPLE_TOPICS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    className="yts-sample-link"
                    onClick={() => setTopic(sample)}
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </form>
      </section>

      {/* D. Ready Activity Templates Grid */}
      <section className="yts-templates" aria-label="Hazır etkinlik şablonları">
        <div className="yts-section-head">
          <div>
            <h2 className="yts-section-title">Hazır Şablonlar</h2>
            <p className="yts-section-desc">
              {topic.trim()
                ? `"${topic.trim()}" konusu${
                    selectedClass
                      ? ` ve ${selectedClass.classCode} (${selectedClass.gender})`
                      : " ve tüm sınıflar"
                  } için bir şablon seçin.`
                : "Bir şablon seçerek doğrudan mevcut oluşturma ekranına geçin."}
            </p>
          </div>
        </div>

        <div className="yts-template-grid">
          {ACTIVITY_TEMPLATES.map((tpl) => {
            const Icon = tpl.icon;
            const targetHref = tpl.buildHref(topic.trim(), selectedClass);
            return (
              <Link
                key={tpl.id}
                href={targetHref}
                className={`yts-template-card is-${tpl.tone}`}
              >
                <div className="yts-template-visual">
                  <div className="yts-template-icon">
                    <Icon size={20} strokeWidth={2.2} />
                  </div>
                  <TemplatePreview kind={tpl.visualKind} />
                </div>

                <div className="yts-template-body">
                  <span className="yts-template-kicker">{tpl.kicker}</span>
                  <h3 className="yts-template-title">{tpl.title}</h3>
                  <p className="yts-template-desc">{tpl.description}</p>
                </div>

                <div className="yts-template-action">
                  <span>Oluşturmaya Geç</span>
                  <ChevronRight size={16} strokeWidth={2.4} />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Secondary Quiet Management Area (Preserves 100% of existing dashboard views) */}
      <section className="yts-workspace" aria-label="Sınıf özeti ve yönetim araçları">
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

          <Link href="/ogretmen/raporlar" className="yts-reports-link">
            <BarChart3 size={15} />
            <span>Sınıf Raporları</span>
          </Link>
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
    </main>
  );
}
