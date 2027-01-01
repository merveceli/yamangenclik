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
  FileCheck2,
  CheckCheck,
  AlertCircle,
  GraduationCap,
  Camera,
  Mic,
} from "lucide-react";
import PreferencesHydrator from "@/components/PreferencesHydrator";
import PoolNotificationBanner from "@/components/PoolNotificationBanner";
import LiveCompetitionBanner from "@/components/LiveCompetitionBanner";
import PWAInstallButton from "@/components/PWAInstallButton";
import StudentAvatarModal from "@/components/StudentAvatarModal";
import { resolveAvatarSrc } from "@/lib/avatars";
import type { ActiveLiveCompetition } from "@/lib/live-competition";
import type {
  NotificationCategory,
  PoolNotificationSummary,
  StudentNotificationFeed,
} from "@/lib/notifications";
import "./StudentShell.css";

const NAV_ITEMS = [
  { href: "/panel", label: "Ana Sayfa", shortLabel: "Ana Sayfa", icon: Home },
  {
    href: "/unite-kelime",
    label: "Ünite Kelime Çalışması",
    shortLabel: "Ünite Kelime",
    icon: BookOpen,
  },
  {
    href: "/dersler",
    label: "Konu Anlatımı",
    shortLabel: "Dersler",
    icon: GraduationCap,
  },
  { href: "/oyunlar", label: "Oyunlar", shortLabel: "Oyunlar", icon: Gamepad2 },
  {
    href: "/flash-kartlar",
    label: "Flash Kartlar",
    shortLabel: "Kartlar",
    icon: Layers,
  },
  {
    href: "/telaffuz",
    label: "Telaffuz Testi",
    shortLabel: "Telaffuz",
    icon: Mic,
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
  NAV_ITEMS[1], // Konu Anlatımı
  NAV_ITEMS[2], // Oyunlar
  NAV_ITEMS[3], // Flash Kartlar
];

const MOBILE_MORE_ITEMS = [
  NAV_ITEMS[5], // Telaffuz Testi
  NAV_ITEMS[6], // Kelime Defterim
  NAV_ITEMS[7], // Sıralama
  NAV_ITEMS[8], // Maskot Mağazası
  NAV_ITEMS[9], // Ödevler
  NAV_ITEMS[10], // İlerlemem
  NAV_ITEMS[12], // Ortak Havuz
  NAV_ITEMS[11], // Ayarlar
];

export default function StudentShell({
  studentId,
  schoolId = "",
  schoolNumber,
  firstName,
  lastName,
  className,
  gender,
  totalPoints,
  stars,
  initialAvatarUrl = null,
  initialPoolNotification = null,
  initialNotificationFeed = null,
  initialActiveLiveSession = null,
  children,
}: {
  studentId: string;
  schoolId?: string;
  schoolNumber: string;
  firstName: string;
  lastName: string;
  className: string;
  gender: string;
  totalPoints: number;
  stars: number;
  initialAvatarUrl?: string | null;
  initialPoolNotification?: PoolNotificationSummary | null;
  initialNotificationFeed?: StudentNotificationFeed | null;
  initialActiveLiveSession?: ActiveLiveCompetition | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const beaconSentRef = useRef(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialAvatarUrl);
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);

  useEffect(() => {
    const onAvatarUpdated = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      if (typeof detail === "string" && detail.trim()) {
        setAvatarUrl(detail.trim());
      }
    };
    window.addEventListener("yg:avatar-updated", onAvatarUpdated);
    return () => window.removeEventListener("yg:avatar-updated", onAvatarUpdated);
  }, []);

  const [hasUnreadPoolNotif, setHasUnreadPoolNotif] = useState(
    Boolean(initialPoolNotification)
  );
  const [notifFeed, setNotifFeed] = useState<StudentNotificationFeed>(
    initialNotificationFeed ?? {
      items: [],
      unreadCount: initialPoolNotification ? 1 : 0,
      pendingExamCount: 0,
      pendingHomeworkCount: 0,
      pendingFlashcardCount: 0,
      poolNotification: initialPoolNotification,
    }
  );
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifLoading, setNotifLoading] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const resolvedAvatarSrc = resolveAvatarSrc(avatarUrl, gender);
  const mustChooseAvatar = !avatarUrl;

  const totalNotifCount = notifFeed.unreadCount || (hasUnreadPoolNotif ? 1 : 0);

  const streakDays = Math.max(
    1,
    Math.min(30, stars || (totalPoints > 0 ? 1 : 0))
  );

  async function refreshNotifications() {
    setNotifLoading(true);
    try {
      const res = await fetch("/api/student/notifications", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data.feed) {
        setNotifFeed(data.feed);
        setHasUnreadPoolNotif(Boolean(data.feed.poolNotification));
      }
    } catch {
      // Ignore transient fetch errors
    } finally {
      setNotifLoading(false);
    }
  }

  async function handleMarkPoolRead(ids: string[]) {
    if (!ids.length) return;
    try {
      await fetch("/api/student/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationIds: ids }),
      });
      setHasUnreadPoolNotif(false);
      setNotifFeed((prev) => {
        const nextItems = prev.items.filter(
          (i) => i.category !== "vocabulary_pool"
        );
        return {
          ...prev,
          items: nextItems,
          unreadCount: nextItems.length,
          poolNotification: null,
        };
      });
    } catch {
      // Keep UI calm on error
    }
  }

  function formatNotifDue(dueDate: string | null, isOverdue: boolean): string | null {
    if (!dueDate) return null;
    const d = new Date(dueDate);
    if (Number.isNaN(d.getTime())) return null;
    const formatted = new Intl.DateTimeFormat("tr-TR", {
      timeZone: "Europe/Istanbul",
      day: "numeric",
      month: "short",
    }).format(d);
    return isOverdue ? `Süresi doldu (${formatted})` : `Son gün: ${formatted}`;
  }

  function getCategoryLabel(cat: NotificationCategory): string {
    if (cat === "exam") return "Sınav";
    if (cat === "homework") return "Ödev";
    if (cat === "flashcard") return "Flash Kart";
    return "Ortak Havuz";
  }

  // Close dropdowns on outside click or Escape
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target as Node)
      ) {
        setProfileOpen(false);
      }
      if (
        notifRef.current &&
        !notifRef.current.contains(event.target as Node)
      ) {
        setNotifOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setProfileOpen(false);
        setNotifOpen(false);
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
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setProfileOpen(false);
    setNotifOpen(false);
    setMobileMenuOpen(false);
  }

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
  const isActiveGameRoute =
    Boolean(pathname) && pathname.startsWith("/oyunlar/") && pathname !== "/oyunlar/";

  async function handleLogout() {
    await fetch("/api/auth/student-logout", { method: "POST" });
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("yaman_student_profile");
    }
    router.push("/");
    router.refresh();
  }

  return (
    <div className={`ys-root${isActiveGameRoute ? " ys-game-mode" : ""}`}>
      <PreferencesHydrator />

      {/* LEFT SIDEBAR (#232120) */}
      <aside className="ys-sidebar" aria-label="Ana menü">
        <Link href="/panel" className="ys-brand">
          <div className="ys-brand-row">
            <div className="ys-brand-logo">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/school/logo.png" alt="EngTeach" />
            </div>
            <div className="ys-brand-text">
              <span className="ys-brand-name">
                ENG<span className="ys-brand-dot">.</span>
              </span>
              <span className="ys-brand-sub">Teach</span>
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
          <div className="mb-3 px-1">
            <PWAInstallButton variant="light" />
          </div>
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

            <div className="ys-notif-wrap" ref={notifRef}>
              <button
                type="button"
                aria-label="Bildirim Merkezi"
                aria-expanded={notifOpen}
                aria-haspopup="dialog"
                className="ys-icon-btn"
                onClick={() => {
                  const next = !notifOpen;
                  setNotifOpen(next);
                  setProfileOpen(false);
                  if (next) void refreshNotifications();
                }}
              >
                <Bell size={18} />
                {totalNotifCount > 0 && (
                  <span className="ys-notif-badge" aria-label={`${totalNotifCount} bildirim`}>
                    {totalNotifCount > 9 ? "9+" : totalNotifCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  className="ys-notif-menu"
                  role="dialog"
                  aria-label="Bildirimler"
                >
                  <div className="ys-notif-head">
                    <div>
                      <strong>Bildirim Merkezi</strong>
                      <span>
                        {totalNotifCount > 0
                          ? `${notifFeed.pendingExamCount} sınav · ${notifFeed.pendingHomeworkCount} ödev · ${notifFeed.pendingFlashcardCount} kart`
                          : "Bekleyen görev yok"}
                      </span>
                    </div>
                    {notifFeed.poolNotification && (
                      <button
                        type="button"
                        className="ys-notif-clear"
                        onClick={() =>
                          void handleMarkPoolRead(
                            notifFeed.poolNotification?.notificationIds ?? []
                          )
                        }
                      >
                        <CheckCheck size={14} />
                        Okundu
                      </button>
                    )}
                  </div>

                  <div className="ys-notif-list">
                    {notifLoading && notifFeed.items.length === 0 ? (
                      <div className="ys-notif-empty">Yükleniyor...</div>
                    ) : notifFeed.items.length === 0 ? (
                      <div className="ys-notif-empty">
                        Harika! Bekleyen ödev, sınav veya yeni bildirim yok.
                      </div>
                    ) : (
                      notifFeed.items.map((item) => {
                        const dueLabel = formatNotifDue(
                          item.dueDate,
                          item.isOverdue
                        );
                        return (
                          <Link
                            key={item.id}
                            href={item.href}
                            className={`ys-notif-item ys-notif-item--${item.category}`}
                            onClick={() => {
                              setNotifOpen(false);
                              if (
                                item.category === "vocabulary_pool" &&
                                item.notificationIds?.length
                              ) {
                                void handleMarkPoolRead(item.notificationIds);
                              }
                            }}
                          >
                            <span className="ys-notif-item-icon" aria-hidden="true">
                              {item.category === "exam" ? (
                                <FileCheck2 size={16} />
                              ) : item.category === "homework" ? (
                                <ClipboardCheck size={16} />
                              ) : item.category === "flashcard" ? (
                                <Layers size={16} />
                              ) : (
                                <BookMarked size={16} />
                              )}
                            </span>
                            <div className="ys-notif-item-body">
                              <div className="ys-notif-item-meta">
                                <span>{getCategoryLabel(item.category)}</span>
                                {dueLabel && (
                                  <span
                                    className={
                                      item.isOverdue
                                        ? "ys-notif-due--overdue"
                                        : item.isUrgent
                                        ? "ys-notif-due--urgent"
                                        : ""
                                    }
                                  >
                                    {item.isOverdue && (
                                      <AlertCircle
                                        size={11}
                                        style={{ display: "inline", marginRight: 2 }}
                                      />
                                    )}
                                    {dueLabel}
                                  </span>
                                )}
                              </div>
                              <strong>{item.title}</strong>
                              <p>{item.subtitle}</p>
                            </div>
                          </Link>
                        );
                      })
                    )}
                  </div>

                  <div className="ys-notif-foot">
                    <Link
                      href="/etkinlikler"
                      onClick={() => setNotifOpen(false)}
                    >
                      Tüm ödev ve sınavları gör
                    </Link>
                  </div>
                </div>
              )}
            </div>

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
                    src={resolvedAvatarSrc}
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
                        src={resolvedAvatarSrc}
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
                    <button
                      type="button"
                      role="menuitem"
                      className="ys-profile-menu-link"
                      onClick={() => {
                        setProfileOpen(false);
                        setAvatarModalOpen(true);
                      }}
                    >
                      <Camera size={16} />
                      Avatarımı Değiştir
                    </button>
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

        {schoolId && (
          <LiveCompetitionBanner
            schoolId={schoolId}
            initialActiveSession={initialActiveLiveSession}
          />
        )}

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
                  src={resolvedAvatarSrc}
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
              <button
                type="button"
                className="ys-mobile-sheet-link"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setAvatarModalOpen(true);
                }}
              >
                <Camera size={19} />
                <span>Avatarım</span>
              </button>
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

      {(mustChooseAvatar || avatarModalOpen) && (
        <StudentAvatarModal
          studentName={`${firstName} ${lastName}`.trim()}
          gender={gender}
          initialAvatarUrl={avatarUrl}
          required={mustChooseAvatar}
          onClose={mustChooseAvatar ? undefined : () => setAvatarModalOpen(false)}
          onSaved={(savedUrl) => {
            setAvatarUrl(savedUrl);
            setAvatarModalOpen(false);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
