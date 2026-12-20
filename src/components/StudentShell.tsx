"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Gamepad2,
  BookMarked,
  BookOpen,
  BarChart3,
  Trophy,
  ClipboardCheck,
  ShoppingBag,
  Settings,
  Zap,
  Bell,
  ChevronRight,
} from "lucide-react";
import StudentLogoutButton from "@/components/StudentLogoutButton";

const NAV_ITEMS = [
  { href: "/panel", label: "Ana Sayfa", icon: Home },
  { href: "/oyunlar", label: "Oyunlar", icon: Gamepad2 },
  { href: "/sozluk", label: "5. Sınıf Sözlük", icon: BookMarked },
  { href: "/kelime-defterim", label: "Kelime Defterim", icon: BookOpen },
  { href: "/ilerlemem", label: "İlerlemem", icon: BarChart3 },
  { href: "/skor-tablosu", label: "Skor Tablosu", icon: Trophy },
  { href: "/etkinlikler", label: "Ödevler", icon: ClipboardCheck },
  { href: "/maskot-magazasi", label: "Maskot Mağazası", icon: ShoppingBag },
  { href: "/ilerlemem#ayarlar", label: "Ayarlar", icon: Settings },
];

export default function StudentShell({
  firstName,
  className,
  totalPoints,
  children,
}: {
  firstName: string;
  className: string;
  totalPoints: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isGames = pathname.startsWith("/oyunlar");
  const level = Math.max(1, Math.floor(totalPoints / 200) + 1);

  return (
    <div className={`min-h-screen ${isGames ? "bg-[#202020] text-[#F6F3EA]" : "bg-[#F6F3EA] text-[#202020]"}`}>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[236px] flex-col border-r border-black/10 bg-[#202020] text-[#F6F3EA] md:flex">
        <Link href="/panel" className="flex h-[92px] items-center gap-3 border-b border-white/10 px-5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px] bg-[#F6F3EA] p-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/school/logo.png" alt="" className="h-full w-full object-contain" />
          </div>
          <div>
            <div className="font-display text-[20px] font-black leading-[0.9] tracking-[-0.04em]">YAMAN</div>
            <div className="mt-1 text-[12px] font-bold text-[#C5EF54]">GENÇLİK / 5. SINIF</div>
          </div>
        </Link>

        <nav className="flex-1 space-y-1 px-3 py-5" aria-label="Öğrenci menüsü">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== "/panel" && !item.href.includes("#") && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group flex min-h-[46px] items-center gap-3 rounded-[8px] px-3 text-[14px] font-bold transition ${
                  active
                    ? "bg-[#C5EF54] text-[#202020]"
                    : "text-[#D9D5C9] hover:bg-white/[0.07] hover:text-white"
                }`}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={active ? 2.5 : 2} />
                <span className="truncate">{item.label}</span>
                {active && <ChevronRight className="ml-auto h-4 w-4" />}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-3">
          <div className="rounded-[10px] border border-white/10 bg-white/[0.04] p-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#C5EF54]">Seviye {level}</div>
                <div className="mt-1 text-[13px] font-black">{totalPoints.toLocaleString("tr-TR")} PUAN</div>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-[#FF7139] text-[#202020]">
                <Zap className="h-5 w-5" fill="currentColor" />
              </div>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-[68%] rounded-full bg-[#C5EF54]" />
            </div>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1 md:pl-[236px]">
        <header className={`sticky top-0 z-30 flex h-[76px] items-center justify-between border-b px-5 sm:px-8 ${
          isGames ? "border-white/10 bg-[#202020]" : "border-[#DDD7C8] bg-[#F6F3EA]/95 backdrop-blur"
        }`}>
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FF7139] font-display text-sm font-black text-[#202020]">
              {firstName.slice(0, 1).toUpperCase()}
            </div>
            <div>
              <div className="font-display text-[15px] font-black leading-tight">Merhaba, {firstName}</div>
              <div className={`text-[12px] font-bold ${isGames ? "text-[#BDB8AA]" : "text-[#68665F]"}`}>{className} sınıfı</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className={`hidden items-center gap-2 rounded-[8px] border px-3 py-2 text-[12px] font-black sm:flex ${
              isGames ? "border-white/10 bg-white/[0.05]" : "border-[#DDD7C8] bg-[#FFFDF7]"
            }`}>
              <Trophy className="h-4 w-4 text-[#FF7139]" />
              {totalPoints.toLocaleString("tr-TR")} PUAN
            </div>
            <button type="button" className={`flex h-10 w-10 items-center justify-center rounded-[8px] border ${
              isGames ? "border-white/10" : "border-[#DDD7C8] bg-[#FFFDF7]"
            }`} aria-label="Bildirimler">
              <Bell className="h-4 w-4" />
            </button>
            <StudentLogoutButton />
          </div>
        </header>

        <nav className={`fixed bottom-0 left-0 right-0 z-50 grid grid-cols-5 border-t px-1 pb-[env(safe-area-inset-bottom)] md:hidden ${
          isGames ? "border-white/10 bg-[#202020]" : "border-[#DDD7C8] bg-[#FFFDF7]"
        }`} aria-label="Mobil menü">
          {NAV_ITEMS.slice(0, 5).map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || (item.href !== "/panel" && pathname.startsWith(item.href));
            return (
              <Link key={item.href} href={item.href} className={`flex min-h-[62px] flex-col items-center justify-center gap-1 text-[10px] font-bold ${
                active ? "text-[#FF7139]" : isGames ? "text-[#BDB8AA]" : "text-[#68665F]"
              }`}>
                <Icon className="h-5 w-5" strokeWidth={active ? 2.5 : 2} />
                {item.label === "Ana Sayfa" ? "Ana" : item.label === "Kelime Defterim" ? "Defter" : item.label.split(" ")[0]}
              </Link>
            );
          })}
        </nav>

        <main className={`pb-20 md:pb-0 ${isGames ? "bg-[#202020]" : ""}`}>
          {children}
        </main>
      </div>
    </div>
  );
}
