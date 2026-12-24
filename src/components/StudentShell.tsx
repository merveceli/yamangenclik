"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Home,
  Gamepad2,
  BookOpen,
  BookMarked,
  Trophy,
  ShoppingBag,
  ClipboardCheck,
  BarChart3,
  Settings,
  Flame,
  Star,
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  X,
  Layers,
} from "lucide-react";
import PreferencesHydrator from "@/components/PreferencesHydrator";
import PoolNotificationBanner from "@/components/PoolNotificationBanner";
import type { PoolNotificationSummary } from "@/lib/notifications";
import "./StudentShell.css";

const NAV_ITEMS = [
  { href: "/panel", label: "Ana Sayfa", shortLabel: "Ana Sayfa", icon: Home },
  { href: "/oyunlar", label: "Oyunlar", shortLabel: "Oyunlar", icon: Gamepad2 },
  {
    href: "/flash-kartlar",
    label: "Flash Kartlar",
    shortLabel: "Kartlar",
    icon: Layers,
  },
  {
    href: "/kelime-defterim",
    label: "Kelime Defterim",
    shortLabel: "Defterim",
    icon: BookOpen,
  },
  {
    href: "/skor-tablosu",
    label: "Sıralama",
    shortLabel: "Sıralama",
    icon: Trophy,
  },
  {
    href: "/maskot-magazasi",
    label: "Maskot Mağazası",
    shortLabel: "Mağaza",
    icon: ShoppingBag,
  },
  {
    href: "/etkinlikler",
    label: "Ödevler",
    shortLabel: "Ödevler",
    icon: ClipboardCheck,
  },
  {
    href: "/ilerlemem",
    label: "İlerlemem",
    shortLabel: "İlerlemem",
    icon: BarChart3,
  },
  { href: "/ayarlar", label: "Ayarlar", shortLabel: "Ayarlar", icon: Settings },
  {
    href: "/sozluk?tab=havuz",
    match: "/sozluk",
    label: "Ortak Havuz",
    shortLabel: "Havuz",
    icon: BookMarked,
  },
];

const MOBILE_PRIMARY_ITEMS = [
  NAV_ITEMS[0], // Ana Sayfa
  NAV_ITEMS[1], // Oyunlar
  NAV_ITEMS[2], // Flash Kartlar
  NAV_ITEMS[3], // Kelime Defterim
];

const MOBILE_MORE_ITEMS = [
  NAV_ITEMS[4], // Sıralama
  NAV_ITEMS[5], // Maskot Mağazası
  NAV_ITEMS[6], // Ödevler
  NAV_ITEMS[7], // İlerlemem
  NAV_ITEMS[9], // Ortak Havuz
  NAV_ITEMS[8], // Ayarlar
];

export default function StudentShell({
  studentId,
  schoolNumber,
  firstName,
  lastName,
  className,
  gender,
  totalPoints,
  stars,
  initialPoolNotification = null,
  children,
}: {
  studentId: string;
  schoolNumber: string;
  firstName: string;
  lastName: string;
  className: string;
  gender: string;
  totalPoints: number;
  stars: number;
  initialPoolNotification?: PoolNotificationSummary | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const beaconSentRef = useRef(false);
  const profileRef = useRef<HTMLDivElement>(null);

  const [hasUnreadPoolNotif, setHasUnreadPoolNotif] = useState(
    Boolean(initialPoolNotification)
  );
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const streakDays = Math.max(
    1,
    Math.min(30, stars || (totalPoints > 0 ? 1 : 0))
  );

  // Close profile dropdown on outside click or Escape
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target as Node)
      ) {
        setProfileOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setProfileOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  // Close drawers when route changes
  useEffect(() => {
    setProfileOpen(false);
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const sendLogoutBeacon = () => {
      if (beaconSentRef.current) return;
      beaconSentRef.current = true;
      const url = "/api/auth/student-logout?mode=beacon";
      if (
        typeof navigator !== "undefined" &&
        typeof navigator.sendBeacon === "function"
      ) {
        const blob = new Blob([JSON.stringify({ studentId })], {
          type: "application/json",
        });
        navigator.sendBeacon(url, blob);
      } else {
        fetch(url, {
          method: "POST",
          keepalive: true,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ studentId }),
        }).catch(() => {});
      }
    };

    const handleBeforeUnload = () => {
      sendLogoutBeacon();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        sendLogoutBeacon();
      } else if (document.visibilityState === "visible") {
        beaconSentRef.current = false;
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [studentId]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(
      "yaman_student_profile",
      JSON.stringify({
        id: studentId,
        schoolNumber,
        firstName,
        lastName,
        className,
        gender,
        totalPoints,
        stars,
      })
    );
  }, [
    studentId,
    schoolNumber,
    firstName,
    lastName,
    className,
    gender,
    totalPoints,
    stars,
  ]);

  function isActive(item: (typeof NAV_ITEMS)[number]) {
    const base = item.match ?? item.href;
    if (base === "/panel") return pathname === "/panel";
    return pathname === base || pathname.startsWith(`${base}/`);
  }

  const isMoreActive = MOBILE_MORE_ITEMS.some((item) => isActive(item));

  async function handleLogout() {
    await fetch("/api/auth/student-logout", { method: "POST" });
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("yaman_student_profile");
    }
    router.push("/");
    router.refresh();
  }

  return (
    <div className="ys-root">
      <PreferencesHydrator />

      {/* LEFT SIDEBAR (#232120) */}
      <aside className="ys-sidebar" aria-label="Ana menü">
        <Link href="/panel" className="ys-brand">
          <div className="ys-brand-row">
            <div className="ys-brand-logo">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/school/logo.png" alt="Yaman Gençlik" />
            </div>
            <div className="ys-brand-text">
              <span className="ys-brand-name">
                YAMAN<span className="ys-brand-dot">.</span>
              </span>
              <span className="ys-brand-sub">Gençlik</span>
            </div>
          </div>
        </Link>

        <nav className="ys-nav" aria-label="Öğrenci menüsü">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`ys-nav-link ${active ? "ys-nav-link--active" : ""}`}
                aria-current={active ? "page" : undefined}
              >
                <span className="ys-nav-icon" aria-hidden="true">
                  <Icon size={18} strokeWidth={active ? 2.4 : 1.9} />
                </span>
                <span className="ys-nav-label">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="ys-sidebar-footer">
          <div className="ys-sidebar-wave" aria-hidden="true" />
          <div className="ys-sidebar-quote">
            Learn
            <br />
            Grow
            <br />
            Be the best!
          </div>
        </div>
      </aside>

      {/* MAIN AREA */}
      <div className="ys-main-wrap">
        <header className="ys-topbar">
          <div className="ys-greeting">
            <h1 className="ys-greeting-title">Merhaba {firstName}!</h1>
            <p className="ys-greeting-sub">
              Bugün kendini biraz daha geliştir ({className} · {gender})
            </p>
          </div>

          <div className="ys-topbar-right">
            <div className="ys-stat-pill" aria-label="Günlük seri ve XP">
              <span className="ys-stat-item">
                <Flame size={15} fill="currentColor" className="ys-stat-flame" />
                <span>{streakDays} Günlük Seri</span>
              </span>
              <span className="ys-stat-divider" aria-hidden="true" />
              <span className="ys-stat-item">
                <Star size={15} fill="currentColor" className="ys-stat-star" />
                <span>{totalPoints.toLocaleString("tr-TR")} XP</span>
              </span>
            </div>

            <Link
              href={
                hasUnreadPoolNotif ? "/sozluk?tab=havuz&yeni=1" : "/etkinlikler"
              }
              aria-label="Bildirimler ve Ödevler"
              className="ys-icon-btn"
            >
              <Bell size={18} />
              {hasUnreadPoolNotif && (
                <span className="ys-notif-dot" aria-hidden="true" />
              )}
            </Link>

            {/* Avatar + Profile Menu */}
            <div className="ys-profile-wrap" ref={profileRef}>
              <button
                type="button"
                className="ys-profile-trigger"
                aria-expanded={profileOpen}
                aria-haspopup="menu"
                aria-label="Profil menüsü"
                onClick={() => setProfileOpen((prev) => !prev)}
              >
                <div className="ys-avatar">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/student-avatar-default.webp"
                    alt={`${firstName} ${lastName}`}
                    className="ys-avatar-img"
                  />
                </div>
                <ChevronDown
                  size={15}
                  className={`ys-profile-chevron ${
                    profileOpen ? "ys-profile-chevron--open" : ""
                  }`}
                />
              </button>

              {profileOpen && (
                <div className="ys-profile-menu" role="menu">
                  <div className="ys-profile-menu-head">
                    <div className="ys-profile-menu-avatar">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/images/student-avatar-default.webp"
                        alt={`${firstName} ${lastName}`}
                        className="ys-avatar-img"
                      />
                    </div>
                    <div className="ys-profile-menu-info">
                      <strong>
                        {firstName} {lastName}
                      </strong>
                      <span>
                        {className} · {gender} · No: {schoolNumber}
                      </span>
                    </div>
                  </div>

                  <div className="ys-profile-menu-stats">
                    <span>
                      <Flame
                        size={14}
                        fill="currentColor"
                        className="ys-stat-flame"
                      />
                      {streakDays} gün seri
                    </span>
                    <span>
                      <Star
                        size={14}
                        fill="currentColor"
                        className="ys-stat-star"
                      />
                      {totalPoints.toLocaleString("tr-TR")} XP
                    </span>
                  </div>

                  <div className="ys-profile-menu-links">
                    <Link
                      href="/ilerlemem"
                      role="menuitem"
                      className="ys-profile-menu-link"
                    >
                      <BarChart3 size={16} />
                      İlerlemem
                    </Link>
                    <Link
                      href="/maskot-magazasi"
                      role="menuitem"
                      className="ys-profile-menu-link"
                    >
                      <ShoppingBag size={16} />
                      Maskot Mağazası
                    </Link>
                    <Link
                      href="/ayarlar"
                      role="menuitem"
                      className="ys-profile-menu-link"
                    >
                      <Settings size={16} />
                      Ayarlar
                    </Link>
                    <button
                      type="button"
                      role="menuitem"
                      className="ys-profile-menu-logout"
                      onClick={handleLogout}
                    >
                      <LogOut size={16} />
                      Çıkış Yap
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Compact Mobile Stats Strip */}
        <div className="ys-mobile-stats" aria-label="Günlük seri ve XP özeti">
          <span className="ys-mobile-stat-chip">
            <Flame size={14} fill="currentColor" className="ys-stat-flame" />
            {streakDays} Günlük Seri
          </span>
          <span className="ys-mobile-stat-chip">
            <Star size={14} fill="currentColor" className="ys-stat-star" />
            {totalPoints.toLocaleString("tr-TR")} XP
          </span>
        </div>

        <PoolNotificationBanner
          initialNotification={initialPoolNotification}
          onUnreadChange={setHasUnreadPoolNotif}
        />

        <main className="ys-main-content">{children}</main>
      </div>

      {/* MOBILE BOTTOM NAVIGATION */}
      <nav className="ys-mobile-nav" aria-label="Mobil menü">
        {MOBILE_PRIMARY_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActive(item);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`ys-mobile-link ${
                active ? "ys-mobile-link--active" : ""
              }`}
              aria-current={active ? "page" : undefined}
            >
              <Icon size={19} strokeWidth={active ? 2.4 : 1.9} />
              <span>{item.shortLabel}</span>
            </Link>
          );
        })}

        <button
          type="button"
          className={`ys-mobile-link ${
            mobileMenuOpen || isMoreActive ? "ys-mobile-link--active" : ""
          }`}
          aria-expanded={mobileMenuOpen}
          aria-controls="ys-mobile-drawer"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
        >
          {mobileMenuOpen ? (
            <X size={19} strokeWidth={2.4} />
          ) : (
            <Menu size={19} strokeWidth={isMoreActive ? 2.4 : 1.9} />
          )}
          <span>Profil</span>
        </button>
      </nav>

      {/* MOBILE MORE / PROFILE SHEET */}
      {mobileMenuOpen && (
        <div
          className="ys-mobile-backdrop"
          onClick={() => setMobileMenuOpen(false)}
          role="presentation"
        >
          <div
            id="ys-mobile-drawer"
            className="ys-mobile-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="Profil ve diğer menüler"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ys-mobile-sheet-head">
              <div className="ys-profile-menu-avatar">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/student-avatar-default.webp"
                  alt={`${firstName} ${lastName}`}
                  className="ys-avatar-img"
                />
              </div>
              <div className="ys-profile-menu-info">
                <strong>
                  {firstName} {lastName}
                </strong>
                <span>
                  {className} · {gender} · {totalPoints.toLocaleString("tr-TR")} XP
                </span>
              </div>
              <button
                type="button"
                className="ys-sheet-close"
                aria-label="Menüyü kapat"
                onClick={() => setMobileMenuOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="ys-mobile-sheet-grid">
              {MOBILE_MORE_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isActive(item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`ys-mobile-sheet-link ${
                      active ? "ys-mobile-sheet-link--active" : ""
                    }`}
                  >
                    <Icon size={19} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>

            <button
              type="button"
              className="ys-mobile-sheet-logout"
              onClick={handleLogout}
            >
              <LogOut size={17} />
              Çıkış Yap
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
