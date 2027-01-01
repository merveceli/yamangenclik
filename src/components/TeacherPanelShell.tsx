"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  Gamepad2,
  HelpCircle,
  Home,
  Info,
  Layers,
  Mic,
  Radio,
  Upload,
  X,
} from "lucide-react";
import { TeacherToastProvider } from "@/components/TeacherToast";
import "./TeacherPanelShell.css";

const GUIDE_STORAGE_KEY = "yg_teacher_quick_guide_hidden";

const NAV_ITEMS = [
  {
    key: "home",
    href: "/ogretmen",
    label: "Ana Sayfa",
    mobileLabel: "Ana",
    icon: Home,
    match: (path: string) => path === "/ogretmen",
  },
  {
    key: "studio",
    href: "/ogretmen/oyunlar",
    label: "Oyun Stüdyosu",
    mobileLabel: "Stüdyo",
    icon: Gamepad2,
    match: (path: string) => path.startsWith("/ogretmen/oyunlar"),
  },
  {
    key: "vocab",
    href: "/ogretmen/kelimeler",
    label: "Kelime / Kart",
    mobileLabel: "Kelime",
    icon: BookOpen,
    match: (path: string) =>
      path.startsWith("/ogretmen/kelimeler") ||
      path.startsWith("/ogretmen/hizli-kelime") ||
      path.startsWith("/ogretmen/karma-quiz") ||
      path.startsWith("/ogretmen/flash-kartlar") ||
      path.startsWith("/ogretmen/telaffuz"),
  },
  {
    key: "quick",
    href: "/ogretmen/hizli-kelime",
    label: "Hızlı Kelime",
    mobileLabel: "Yayınla",
    icon: Layers,
    match: (path: string) =>
      path.startsWith("/ogretmen/hizli-kelime") ||
      path.startsWith("/ogretmen/karma-quiz"),
  },
  {
    key: "reports",
    href: "/ogretmen/raporlar",
    label: "Sınıf Raporları",
    mobileLabel: "Raporlar",
    icon: BarChart3,
    match: (path: string) => path.startsWith("/ogretmen/raporlar"),
  },
  {
    key: "live",
    href: "/ogretmen/canli",
    label: "Canlı Yarışma",
    mobileLabel: "Canlı",
    icon: Radio,
    match: (path: string) => path.startsWith("/ogretmen/canli"),
  },
] as const;

const QUICK_GUIDE_ITEMS = [
  {
    title: "Özet / Ana Sayfa",
    desc: "Günlük girişler ve sınıf durumu.",
  },
  {
    title: "Oyun Stüdyosu",
    desc: "Wordwall tarzı hazır oyun/ödev oluşturma ve paylaşma.",
  },
  {
    title: "Kelime / Flashcard",
    desc: "Ünite kelimelerini ve telaffuz listesini yönetme.",
  },
  {
    title: "Sınıf Raporları",
    desc: "5A ve 5B ödev/katılım takibi.",
  },
  {
    title: "Canlı Yarışma",
    desc: "Anlık sınıf yarışması başlatma ve WhatsApp'tan duyurma.",
  },
] as const;

function getRouteHint(pathname: string): string {
  if (pathname === "/ogretmen") {
    return "Günlük öğrenci girişlerini, 5A/5B sınıf durumunu ve hızlı araçları yukarıdaki sekmelerden tek tek görüntüleyebilirsiniz.";
  }
  if (pathname.startsWith("/ogretmen/oyunlar")) {
    return "Buradan 5A veya 5B sınıfı için 4 adımda yeni bir oyun oluşturup ödev olarak gönderebilir, linki WhatsApp'tan paylaşabilirsiniz.";
  }
  if (pathname.startsWith("/ogretmen/flash-kartlar")) {
    return "Aktif ünitelerden (1–5. Ünite) veya fotoğraftan otomatik flash kart destesi oluşturup sınıflara atayabilirsiniz.";
  }
  if (pathname.startsWith("/ogretmen/kelimeler")) {
    return "Ortak kelime havuzuna yeni kelimeler ekleyebilir, fotoğraftan taratabilir ve onay kuyruğunu yönetebilirsiniz.";
  }
  if (pathname.startsWith("/ogretmen/hizli-kelime")) {
    return "Ünite ve alt bölüm (1A–1E) seçin, Word/PDF/Excel dosyanızı yükleyin; önizleyip onayladıktan sonra öğrencilere yayınlayın.";
  }
  if (pathname.startsWith("/ogretmen/karma-quiz")) {
    return "Birden fazla ünite veya alt bölümü aynı anda seçerek dengeli bir karma quiz oluşturun ve öğrencilerin Ödevler ekranında yayınlayın.";
  }
  if (pathname.startsWith("/ogretmen/hizli-kelime")) {
    return "Ünite ve alt bölüm seçip Word, PDF veya Excel dosyasını yükleyin; önizleyip yayına alın.";
  }
  if (pathname.startsWith("/ogretmen/karma-quiz")) {
    return "Birden fazla ünite veya belirli alt bölüm seçerek dengeli karma kelime quiz'i oluşturup yayınlayın.";
  }
  if (pathname.startsWith("/ogretmen/telaffuz")) {
    return "Öğrencilerin mikrofonlu telaffuz testinde okuyacağı kelimeleri ünitelerden seçebilir veya özel kelime ekleyebilirsiniz.";
  }
  if (pathname.startsWith("/ogretmen/raporlar")) {
    return "5A ve 5B sekmelerini kullanarak her öğrencinin tamamladığı ödev sayısını ve toplam giriş/katılım sayısını inceleyebilirsiniz.";
  }
  if (pathname.startsWith("/ogretmen/canli")) {
    return "Takım yarışmasını başlatın; öğrencilere anında bildirim bandı gider ve tek tıkla WhatsApp'tan duyurabilirsiniz.";
  }
  if (pathname.startsWith("/ogretmen/siniflar")) {
    return "5A ve 5B öğrenci listelerini düzenleyebilir, yeni öğrenci ekleyebilir veya toplu liste aktarabilirsiniz.";
  }
  if (pathname.startsWith("/ogretmen/etkinlikler")) {
    return "Klasik ödev, kelime testi ve sınav oluşturup sınıflara yayınlayabilirsiniz.";
  }
  if (pathname.startsWith("/ogretmen/yapay-zeka")) {
    return "Ders kitabı fotoğrafından çalışma kağıdı, sınav ve hikaye üretmek için sol/üst adımları izleyin.";
  }
  return "Hızlı rehberi görmek için üstteki \"?\" ikonuna dokunabilirsiniz.";
}

export default function TeacherPanelShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname() ?? "/ogretmen";
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        if (window.localStorage.getItem(GUIDE_STORAGE_KEY) === "0") {
          setGuideOpen(true);
        }
      } catch {
        // Ignore storage errors
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  // Keep the teacher login page completely clean
  if (pathname.startsWith("/ogretmen/giris")) {
    return <>{children}</>;
  }

  const toggleGuide = () => {
    setGuideOpen((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(GUIDE_STORAGE_KEY, next ? "0" : "1");
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const closeGuide = () => {
    setGuideOpen(false);
    try {
      window.localStorage.setItem(GUIDE_STORAGE_KEY, "1");
    } catch {
      // Ignore storage errors
    }
  };

  const isHomeRoute = pathname === "/ogretmen";
  const isVocabArea =
    pathname.startsWith("/ogretmen/kelimeler") ||
    pathname.startsWith("/ogretmen/hizli-kelime") ||
    pathname.startsWith("/ogretmen/karma-quiz") ||
    pathname.startsWith("/ogretmen/flash-kartlar") ||
    pathname.startsWith("/ogretmen/telaffuz");

  const routeHint = getRouteHint(pathname);

  return (
    <TeacherToastProvider>
    <div className="tps-shell">
      {/* Desktop Sticky Top Menu */}
      <header className="tps-topnav">
        <div className="tps-topnav-inner">
          <Link href="/ogretmen" className="tps-brand">
            <span className="tps-brand-dot" aria-hidden="true">
              ET
            </span>
            <span className="tps-brand-text">
              <span className="tps-brand-title">EngTeach</span>
              <span className="tps-brand-sub">Öğretmen Paneli</span>
            </span>
          </Link>

          <nav className="tps-nav-links" aria-label="Öğretmen ana menü">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = item.match(pathname);
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  className={`tps-nav-item ${active ? "is-active" : ""}`}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <button
            type="button"
            className={`tps-help-btn ${guideOpen ? "is-open" : ""}`}
            onClick={toggleGuide}
            aria-expanded={guideOpen}
            aria-label="Öğretmen hızlı rehberini aç veya kapat"
            title="Hızlı Rehber"
          >
            <HelpCircle size={17} />
            <span>Rehber</span>
          </button>
        </div>
      </header>

      {/* Mobile Compact Top Header */}
      <header className="tps-mobile-top">
        <Link href="/ogretmen" className="tps-brand">
          <span className="tps-brand-dot" aria-hidden="true">
            ET
          </span>
          <span className="tps-brand-text">
            <span className="tps-brand-title">EngTeach</span>
            <span className="tps-brand-sub">Öğretmen</span>
          </span>
        </Link>

        <button
          type="button"
          className={`tps-help-btn ${guideOpen ? "is-open" : ""}`}
          onClick={toggleGuide}
          aria-expanded={guideOpen}
          aria-label="Öğretmen hızlı rehberini aç veya kapat"
        >
          <HelpCircle size={18} />
          <span>?</span>
        </button>
      </header>

      {/* Quick Guide + Contextual Hint + Vocab Subtabs */}
      <div className="tps-util-wrap">
        {guideOpen && (
          <section className="tps-guide" aria-label="Öğretmen Hızlı Rehberi">
            <div className="tps-guide-head">
              <div className="tps-guide-title-group">
                <span className="tps-guide-icon" aria-hidden="true">
                  <HelpCircle size={16} />
                </span>
                <h2 className="tps-guide-title">Öğretmen Hızlı Rehberi</h2>
              </div>
              <button
                type="button"
                className="tps-guide-close"
                onClick={closeGuide}
                aria-label="Rehberi kapat"
              >
                <X size={16} />
              </button>
            </div>
            <ul className="tps-guide-grid">
              {QUICK_GUIDE_ITEMS.map((item) => (
                <li key={item.title} className="tps-guide-item">
                  <strong>{item.title}</strong>
                  <span>{item.desc}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {!isHomeRoute && (
          <div className="tps-route-hint" role="note">
            <div className="tps-route-hint-text">
              <Info size={16} className="tps-route-hint-icon" aria-hidden="true" />
              <span>{routeHint}</span>
            </div>
          </div>
        )}

        {isVocabArea && (
          <nav className="tps-subtabs" aria-label="Kelime ve kart sekmeleri">
            <Link
              href="/ogretmen/kelimeler"
              className={`tps-subtab ${
                pathname.startsWith("/ogretmen/kelimeler") ? "is-active" : ""
              }`}
            >
              <BookOpen size={15} />
              Kelimeler
            </Link>
            <Link
              href="/ogretmen/hizli-kelime"
              className={`tps-subtab ${
                pathname.startsWith("/ogretmen/hizli-kelime") ? "is-active" : ""
              }`}
            >
              <Upload size={15} />
              Hızlı Yayınla
            </Link>
            <Link
              href="/ogretmen/karma-quiz"
              className={`tps-subtab ${
                pathname.startsWith("/ogretmen/karma-quiz") ? "is-active" : ""
              }`}
            >
              <Layers size={15} />
              Karma Quiz
            </Link>
            <Link
              href="/ogretmen/flash-kartlar"
              className={`tps-subtab ${
                pathname.startsWith("/ogretmen/flash-kartlar") ? "is-active" : ""
              }`}
            >
              <Layers size={15} />
              Flash Kart
            </Link>
            <Link
              href="/ogretmen/telaffuz"
              className={`tps-subtab ${
                pathname.startsWith("/ogretmen/telaffuz") ? "is-active" : ""
              }`}
            >
              <Mic size={15} />
              Telaffuz
            </Link>
          </nav>
        )}
      </div>

      {/* Active Route Content */}
      <div className="tps-content">{children}</div>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav className="tps-bottomnav" aria-label="Mobil alt menü">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.match(pathname);
          return (
            <Link
              key={`mob-${item.key}`}
              href={item.href}
              className={`tps-bottom-item ${active ? "is-active" : ""}`}
            >
              <Icon size={20} strokeWidth={active ? 2.6 : 2.1} />
              <span>{item.mobileLabel}</span>
            </Link>
          );
        })}
      </nav>
    </div>
    </TeacherToastProvider>
  );
}
