"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Clock,
  Flame,
  Heart,
  Lock,
  Play,
  Search,
  Sparkles,
  Star,
  Trophy,
  X,
  Layers,
} from "lucide-react";
import MascotSvg from "@/components/MascotSvg";
import GameSceneArt from "@/components/games/GameSceneArt";
import {
  CATEGORIES,
  GAMES_CATALOG,
  type DifficultyLevel,
  type GameCategory,
  type GameItem,
} from "@/data/gamesCatalog";
import { UNIT_LESSONS } from "@/data/unitLessons";
import {
  ARCADE_GAME_OPTIONS,
  type ArcadeGamePack,
} from "@/lib/games/arcade-pack-shared";

type FilterTab = "all" | GameCategory | "favorites";
type SortOption = "recommended" | "new" | "popular" | "highscore";

interface StoredGameStats {
  highScore: number;
  playCount: number;
  lastPlayedTs: number;
  lastPlayedLabel: string | null;
}

interface GamesHubClientProps {
  studentLevel?: number;
  unlearnedWordsCount?: number;
  teacherPacks?: ArcadeGamePack[];
}

const STORAGE_FAVORITES = "oyunlar_favorites_v1";
const STORAGE_STATS = "oyunlar_stats_v1";
const STORAGE_DIFFICULTY = "oyunlar_difficulty_v1";
const STORAGE_SORT = "oyunlar_sort_v1";
const STORAGE_GOTD_COUNT = "oyunlar_gotd_count_v1";

const DIFFICULTY_LABELS: Record<1 | 2 | 3, string> = {
  1: "Kolay",
  2: "Orta",
  3: "Zor",
};

function formatScore(score: number): string {
  return score.toLocaleString("tr-TR");
}

function getTimeUntilMidnight(): string {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const diffMs = Math.max(0, midnight.getTime() - now.getTime());
  const totalMins = Math.floor(diffMs / 60000);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return `${String(hrs).padStart(2, "0")}s ${String(mins).padStart(2, "0")}dk`;
}

export default function GamesHubClient({
  studentLevel = 5,
  unlearnedWordsCount = 12,
  teacherPacks = [],
}: GamesHubClientProps) {
  const router = useRouter();
  const [selectedUnitSlug, setSelectedUnitSlug] = useState<string>("default");

  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [sortBy, setSortBy] = useState<SortOption>("recommended");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [statsMap, setStatsMap] = useState<Record<string, StoredGameStats>>({});
  const [difficulty, setDifficulty] = useState<DifficultyLevel>("orta");
  const [gotdPlays, setGotdPlays] = useState<number>(0);
  const [countdown, setCountdown] = useState<string>("08s 45dk");

  const [selectedGame, setSelectedGame] = useState<GameItem | null>(null);
  const [lockedGame, setLockedGame] = useState<GameItem | null>(null);
  const [kartlarMode, setKartlarMode] = useState<"hafiza-kartlari" | "flashcards">("hafiza-kartlari");

  // Load persisted state
  useEffect(() => {
    queueMicrotask(() => {
      try {
        const savedFavs = localStorage.getItem(STORAGE_FAVORITES);
        if (savedFavs) setFavorites(JSON.parse(savedFavs));
        const savedStats = localStorage.getItem(STORAGE_STATS);
        if (savedStats) setStatsMap(JSON.parse(savedStats));
        const savedDiff = localStorage.getItem(STORAGE_DIFFICULTY) as DifficultyLevel | null;
        if (savedDiff && ["kolay", "orta", "zor"].includes(savedDiff)) setDifficulty(savedDiff);
        const savedSort = localStorage.getItem(STORAGE_SORT) as SortOption | null;
        if (savedSort && ["recommended", "new", "popular", "highscore"].includes(savedSort)) setSortBy(savedSort);
        const savedGotd = localStorage.getItem(STORAGE_GOTD_COUNT);
        if (savedGotd) {
          const parsed = Number(savedGotd);
          if (!Number.isNaN(parsed)) setGotdPlays(parsed);
        }
      } catch {
        // Ignore storage errors
      }
      setCountdown(getTimeUntilMidnight());
    });
    const timer = setInterval(() => setCountdown(getTimeUntilMidnight()), 60000);
    return () => clearInterval(timer);
  }, []);

  // Close modals on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedGame(null);
        setLockedGame(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const getStats = (game: GameItem): StoredGameStats => {
    return statsMap[game.slug] ?? game.defaultStats;
  };

  const toggleFavorite = (slug: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFavorites((prev) => {
      const next = prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug];
      try {
        localStorage.setItem(STORAGE_FAVORITES, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const handleSelectDifficulty = (diff: DifficultyLevel) => {
    setDifficulty(diff);
    try {
      localStorage.setItem(STORAGE_DIFFICULTY, diff);
    } catch {
      // Ignore
    }
  };

  const handleSortChange = (nextSort: SortOption) => {
    setSortBy(nextSort);
    try {
      localStorage.setItem(STORAGE_SORT, nextSort);
    } catch {
      // Ignore
    }
  };

  const handleStartGame = (game: GameItem) => {
    const prev = getStats(game);
    const updated: Record<string, StoredGameStats> = {
      ...statsMap,
      [game.slug]: {
        highScore: prev.highScore,
        playCount: prev.playCount + 1,
        lastPlayedTs: Date.now(),
        lastPlayedLabel: "Az önce",
      },
    };
    setStatsMap(updated);
    try {
      localStorage.setItem(STORAGE_STATS, JSON.stringify(updated));
      if (game.slug === gameOfTheDay.slug && gotdPlays < 3) {
        const nextGotd = gotdPlays + 1;
        setGotdPlays(nextGotd);
        localStorage.setItem(STORAGE_GOTD_COUNT, String(nextGotd));
      }
    } catch {
      // Ignore
    }
    const qs = new URLSearchParams({ difficulty });
    if (selectedUnitSlug !== "default") {
      qs.set("unit", selectedUnitSlug);
    }
    router.push(`/oyunlar/${game.slug}?${qs.toString()}`);
  };

  const isLocked = (game: GameItem) => {
    return typeof game.unlockLevel === "number" && studentLevel < game.unlockLevel;
  };

  // Hero recommendation: based on unlearned words & least recently played unlocked game
  const recommendedGame = useMemo(() => {
    const unlocked = GAMES_CATALOG.filter((g) => !isLocked(g));
    if (unlearnedWordsCount > 0) {
      const unplayed = unlocked.find((g) => getStats(g).playCount === 0);
      if (unplayed) return unplayed;
    }
    return unlocked[0] ?? GAMES_CATALOG[0];
  }, [statsMap, studentLevel, unlearnedWordsCount]);

  // Continue playing: top 4 recently played unlocked games
  const recentGames = useMemo(() => {
    return GAMES_CATALOG.filter((g) => !isLocked(g) && getStats(g).playCount > 0)
      .sort((a, b) => getStats(b).lastPlayedTs - getStats(a).lastPlayedTs)
      .slice(0, 4);
  }, [statsMap, studentLevel]);

  // Game of the day
  const gameOfTheDay =
    GAMES_CATALOG.find((g) => g.slug === "labirent-avcisi") ?? GAMES_CATALOG[2];

  // Filtered & sorted games for grid
  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = GAMES_CATALOG.filter((g) => {
      if (activeTab === "favorites" && !favorites.includes(g.slug)) return false;
      if (activeTab !== "all" && activeTab !== "favorites" && g.category !== activeTab) {
        return false;
      }
      if (q) {
        const hay = `${g.title} ${g.desc} ${CATEGORIES[g.category].label}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });

    if (sortBy === "new") {
      return [...list].sort((a, b) => Number(Boolean(b.isNew)) - Number(Boolean(a.isNew)));
    }
    if (sortBy === "popular") {
      return [...list].sort((a, b) => getStats(b).playCount - getStats(a).playCount);
    }
    if (sortBy === "highscore") {
      return [...list].sort((a, b) => getStats(b).highScore - getStats(a).highScore);
    }
    return list;
  }, [searchQuery, activeTab, favorites, sortBy, statsMap]);

  const kartlarGames = useMemo(
    () => filteredGames.filter((g) => g.groupId === "kartlar"),
    [filteredGames]
  );
  const regularGames = useMemo(
    () => filteredGames.filter((g) => g.groupId !== "kartlar"),
    [filteredGames]
  );

  const openGameOrLock = (game: GameItem) => {
    if (isLocked(game)) {
      setLockedGame(game);
    } else {
      setSelectedGame(game);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F3EA] text-[#202020] font-[family-name:var(--font-dm-sans)] text-[14px] pb-16 overflow-x-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-8">
        {/* 0. TEACHER ARCADE PLANET PACKS */}
        {teacherPacks.length > 0 && (
          <section
            aria-labelledby="teacher-packs-heading"
            className="rounded-3xl bg-[#202020] text-[#F6F3EA] p-5 sm:p-6 border-2 border-[#202020] shadow-[6px_6px_0_rgba(255,113,57,0.3)] space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-black uppercase tracking-wider text-[#C5EF54]">
                  Arcade Planet · Öğretmen Seçimi
                </div>
                <h2
                  id="teacher-packs-heading"
                  className="text-lg sm:text-xl font-black text-white"
                >
                  Öğretmeninin Hazırladığı Oyunlar
                </h2>
              </div>
              <span className="text-xs font-bold text-white/70">
                {teacherPacks.length} özel oyun hazır
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {teacherPacks.slice(0, 6).map((pack) => {
                const isGrammar =
                  pack.payload.mode === "grammar_fill" ||
                  pack.payload.gameSlug === "bosluk-doldurma";
                const gameLabel =
                  ARCADE_GAME_OPTIONS.find(
                    (o) => o.slug === pack.payload.gameSlug
                  )?.label ?? "Tüm Mobil Oyunlar";
                const countLabel = isGrammar
                  ? `${pack.payload.grammarQuestions?.length ?? pack.questionCount} grammar sorusu`
                  : `${pack.payload.words.length} kelime`;
                const dueLabel = pack.dueDate
                  ? new Date(pack.dueDate).toLocaleDateString("tr-TR", {
                      day: "2-digit",
                      month: "2-digit",
                    })
                  : null;
                return (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() =>
                      router.push(`/oyun/${encodeURIComponent(pack.id)}`)
                    }
                    className="text-left rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 hover:border-[#FF7139] p-4 flex items-center justify-between gap-3 transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-[#C5EF54] text-[#202020]">
                          Ödev / Oyun
                        </span>
                        {isGrammar && (
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-[#FF7139] text-white">
                            Grammar
                          </span>
                        )}
                        <span className="text-[11px] font-bold text-white/70">
                          {gameLabel}
                        </span>
                      </div>
                      <h3 className="text-sm font-black text-white truncate">
                        {pack.title}
                      </h3>
                      <p className="text-xs font-semibold text-white/65">
                        {countLabel}
                        {dueLabel ? ` · Son teslim: ${dueLabel}` : ""}
                      </p>
                    </div>
                    <span className="w-10 h-10 rounded-xl bg-[#FF7139] text-[#202020] flex items-center justify-center shrink-0">
                      <Play className="w-4 h-4 fill-current" />
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* 0.5. UNIT SELECTOR STRIP */}
        <section
          aria-label="Üniteye göre oyna"
          className="rounded-2xl bg-[#FFFDF7] border border-[#DDD7C8] p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-black text-[#202020]">
                Üniteye Göre Oyna (1–5. Ünite)
              </h2>
              <p className="text-xs font-semibold text-[#68665F]">
                Seçtiğin ünitenin kelimeleri açtığın her mobil oyunda otomatik
                kullanılır.
              </p>
            </div>
            {selectedUnitSlug !== "default" && (
              <button
                type="button"
                onClick={() => router.push(`/dersler/${selectedUnitSlug}`)}
                className="text-xs font-black text-[#FF7139] hover:underline"
              >
                Bu ünitenin konu anlatımını aç →
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2 items-center max-w-full">
            <button
              type="button"
              onClick={() => setSelectedUnitSlug("default")}
              className={`min-h-[44px] px-3.5 py-2.5 rounded-xl text-xs font-extrabold leading-tight border transition-colors whitespace-normal break-words ${
                selectedUnitSlug === "default"
                  ? "bg-[#202020] border-[#202020] text-[#F6F3EA]"
                  : "bg-white border-[#DDD7C8] text-[#202020] hover:border-[#202020]"
              }`}
            >
              Varsayılan (Öğretmen / Havuz)
            </button>
            {UNIT_LESSONS.map((u) => {
              const active = selectedUnitSlug === u.slug;
              return (
                <button
                  key={u.slug}
                  type="button"
                  onClick={() => setSelectedUnitSlug(u.slug)}
                  className={`min-h-[44px] px-3.5 py-2.5 rounded-xl text-xs font-extrabold leading-tight border transition-colors whitespace-normal break-words ${
                    active
                      ? "bg-[#FF7139] border-[#FF7139] text-white"
                      : "bg-white border-[#DDD7C8] text-[#202020] hover:border-[#FF7139]"
                  }`}
                >
                  {u.number}. {u.titleTr}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() =>
                router.push(
                  selectedUnitSlug !== "default"
                    ? `/oyunlar/bosluk-doldurma?unit=${selectedUnitSlug}`
                    : "/oyunlar/bosluk-doldurma"
                )
              }
              className="min-h-[44px] px-3.5 py-2.5 rounded-xl text-xs font-black leading-tight bg-[#202020] text-[#C5EF54] hover:bg-[#353535] transition-colors whitespace-normal break-words w-full sm:w-auto sm:ml-auto"
            >
              Grammar Boşluk Doldurma Oyna →
            </button>
          </div>
        </section>

        {/* 1. HERO CARD: Sıradaki önerim */}
        <section aria-labelledby="hero-heading">
          <div className="relative rounded-[14px] bg-[#FF7139] border border-[#202020] overflow-hidden min-h-[280px] md:min-h-[300px] flex items-center">
            {/* Top category accent line */}
            <div
              className="absolute top-0 left-0 right-0 h-1.5 z-20"
              style={{ backgroundColor: CATEGORIES[recommendedGame.category].color }}
            />
            {/* Background scene art aligned right */}
            <div className="absolute inset-0 bg-[#FF7139]">
              <GameSceneArt
                game={recommendedGame}
                zoomOnHover={false}
                objectPosition="right center"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#FF7139] via-[#FF7139]/95 to-transparent" />
            </div>

            <div className="relative z-10 w-full p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-4 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#202020]/90 border border-[#DDD7C8] text-[#FF7139] font-semibold text-sm">
                  <Sparkles className="w-4 h-4" />
                  Sıradaki önerim
                </span>
                <span
                  className="px-3 py-1 rounded-full font-bold text-sm"
                  style={{
                    backgroundColor: CATEGORIES[recommendedGame.category].color,
                    color: CATEGORIES[recommendedGame.category].textOnColor,
                  }}
                >
                  {CATEGORIES[recommendedGame.category].label}
                </span>
                <span className="px-3 py-1 rounded-full bg-[#202020]/80 border border-[#DDD7C8] text-[#68665F] font-semibold text-sm">
                  Bu hafta 3/5 oyun
                </span>
              </div>

              <p className="text-sm font-semibold text-[#FF7139]">
                {getStats(recommendedGame).highScore > 0
                  ? `Rekorun ${formatScore(getStats(recommendedGame).highScore)}, bugün kırabilirsin`
                  : "İlk rekoru sen kır"}
              </p>

              <div>
                <h1
                  id="hero-heading"
                  className="font-[family-name:var(--font-sora)] text-2xl sm:text-4xl font-extrabold text-[#F6F3EA] tracking-tight"
                >
                  {recommendedGame.title}
                </h1>
                <p className="mt-2 text-base text-[#68665F] max-w-xl">
                  {recommendedGame.desc}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => openGameOrLock(recommendedGame)}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-2xl font-[family-name:var(--font-sora)] font-bold text-base transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7139] focus-visible:ring-offset-2 focus-visible:ring-offset-[#202020]"
                  style={{
                    backgroundColor: CATEGORIES[recommendedGame.category].color,
                    color: CATEGORIES[recommendedGame.category].textOnColor,
                  }}
                >
                  <Play className="w-5 h-5 fill-current" />
                  Oyna
                </button>
                <div className="inline-flex items-center gap-2 text-[#F6F3EA] font-medium bg-[#202020]/85 border border-[#DDD7C8] px-4 py-2.5 rounded-xl">
                  <Star className="w-4 h-4 text-[#FF7139] fill-[#FF7139]" />
                  <span>Bu oyunla {recommendedGame.maxStars} yıldıza kadar kazanabilirsin</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. CONTINUE PLAYING: Kaldığın yerden devam et */}
        {recentGames.length > 0 && (
          <section aria-labelledby="recent-heading" className="space-y-3">
            <h2
              id="recent-heading"
              className="font-[family-name:var(--font-sora)] text-lg font-bold text-[#F6F3EA]"
            >
              Kaldığın yerden devam et
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {recentGames.map((game) => {
                const st = getStats(game);
                const cat = CATEGORIES[game.category];
                return (
                  <button
                    key={game.slug}
                    type="button"
                    onClick={() => openGameOrLock(game)}
                    className="group rounded-2xl bg-[#202020] border border-[#DDD7C8] hover:border-[#68665F] overflow-hidden text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7139]"
                  >
                    <div className="relative aspect-video w-full bg-[#ECE6D8] overflow-hidden">
                      <GameSceneArt game={game} />
                      <div className="absolute inset-0 bg-[#202020]/45 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity flex items-center justify-center">
                        <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FF7139] text-[#202020] font-[family-name:var(--font-sora)] font-bold text-sm">
                          <Play className="w-4 h-4 fill-current" />
                          Devam
                        </span>
                      </div>
                    </div>
                    <div className="p-3.5">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: cat.color }}
                        />
                        <p className="font-[family-name:var(--font-sora)] font-bold text-sm text-[#F6F3EA] truncate">
                          {game.title}
                        </p>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-sm text-[#68665F]">
                        <span>
                          Rekor: <span className="text-[#F6F3EA] font-semibold">{formatScore(st.highScore)}</span>
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {st.lastPlayedLabel}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* 3. STICKY FILTER BAR */}
        <div className="sticky top-[61px] z-10 py-3 bg-[#F6F3EA]/95 backdrop-blur-md border-b border-[#DDD7C8]">
          <div className="flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
            <div className="flex flex-col sm:flex-row gap-3 sm:items-center flex-1 min-w-0">
              {/* Search input */}
              <div className="relative w-full sm:w-64 shrink-0">
                <Search className="w-4 h-4 text-[#68665F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Oyun ara..."
                  aria-label="Oyun ara"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#202020] border border-[#DDD7C8] text-[#F6F3EA] placeholder-[#68665F] text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7139]"
                />
              </div>

              {/* Category tabs */}
              <div className="flex flex-wrap items-center gap-2 max-w-full" role="tablist" aria-label="Oyun kategorileri">
                <TabButton
                  active={activeTab === "all"}
                  onClick={() => setActiveTab("all")}
                  label="Tümü"
                  activeBg="#F6F3EA"
                  activeText="#202020"
                />
                {(Object.keys(CATEGORIES) as GameCategory[]).map((catKey) => {
                  const cat = CATEGORIES[catKey];
                  return (
                    <TabButton
                      key={cat.id}
                      active={activeTab === cat.id}
                      onClick={() => setActiveTab(cat.id)}
                      label={cat.label}
                      activeBg={cat.color}
                      activeText={cat.textOnColor}
                    />
                  );
                })}
                <TabButton
                  active={activeTab === "favorites"}
                  onClick={() => setActiveTab("favorites")}
                  label={`Favoriler (${favorites.length})`}
                  activeBg="#FF7139"
                  activeText="#202020"
                />
              </div>
            </div>

            {/* Result count + Sort */}
            <div className="flex items-center justify-between lg:justify-end gap-3 shrink-0">
              <span className="text-sm font-semibold text-[#68665F]">
                {filteredGames.length} oyun
              </span>
              <select
                value={sortBy}
                onChange={(e) => handleSortChange(e.target.value as SortOption)}
                aria-label="Sıralama"
                className="px-3 py-2 rounded-xl bg-[#202020] border border-[#DDD7C8] text-[#F6F3EA] text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7139]"
              >
                <option value="recommended">Önerilen</option>
                <option value="new">Yeni</option>
                <option value="popular">En çok oynanan</option>
                <option value="highscore">Rekorum</option>
              </select>
            </div>
          </div>
        </div>

        {/* 4. GAME OF THE DAY: Günün oyunu */}
        <section aria-labelledby="gotd-heading">
          {gotdPlays >= 3 ? (
            <div className="rounded-[14px] bg-[#FFFDF7] border border-[#202020] p-4 sm:p-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="px-3 py-1 rounded-full bg-[#C5EF54] text-[#202020] font-bold text-sm">
                  Tamamlandı
                </span>
                <h2
                  id="gotd-heading"
                  className="font-[family-name:var(--font-sora)] text-base font-bold text-[#F6F3EA]"
                >
                  Günün Oyunu: {gameOfTheDay.title} (3/3 tamamlandı)
                </h2>
              </div>
              <span className="text-sm text-[#68665F]">{countdown}</span>
            </div>
          ) : (
            <div className="relative rounded-[14px] bg-[#202020] text-[#F6F3EA] border border-[#202020] overflow-hidden p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="absolute inset-0 bg-[#202020]">
                <GameSceneArt game={gameOfTheDay} zoomOnHover={false} objectPosition="right center" />
                <div className="absolute inset-0 bg-gradient-to-r from-[#202020] via-[#202020]/90 to-[#202020]/30" />
              </div>

              <div className="relative z-10 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#FF7139] text-[#202020] font-extrabold text-sm">
                    <Flame className="w-4 h-4 fill-current" />
                    Bugün 2x yıldız
                  </span>
                  <span className="text-sm font-medium text-[#68665F]">
                    İlk 3 oyun sonrası biter ({gotdPlays}/3)
                  </span>
                </div>
                <h2
                  id="gotd-heading"
                  className="font-[family-name:var(--font-sora)] text-lg sm:text-xl font-extrabold text-[#F6F3EA]"
                >
                  Günün Oyunu: {gameOfTheDay.title}
                </h2>
              </div>

              <div className="relative z-10 flex items-center justify-between sm:justify-end gap-4">
                <div className="text-base font-bold text-[#F6F3EA] bg-[#202020]/85 border border-[#DDD7C8] px-3.5 py-2 rounded-xl flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#FF7139]" />
                  <span>{countdown}</span>
                </div>
                <button
                  type="button"
                  onClick={() => openGameOrLock(gameOfTheDay)}
                  className="px-5 py-2.5 rounded-xl bg-[#FF7139] text-[#202020] font-[family-name:var(--font-sora)] font-bold text-sm hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6F3EA]"
                >
                  Oyna
                </button>
              </div>
            </div>
          )}
        </section>

        {/* 5. GAME GRID */}
        <section aria-labelledby="grid-heading">
          <h2 id="grid-heading" className="sr-only">
            Tüm Oyunlar
          </h2>

          {filteredGames.length === 0 ? (
            <div className="rounded-3xl bg-[#202020] border border-[#DDD7C8] p-10 text-center flex flex-col items-center gap-4">
              <div className="w-24 h-24">
                <MascotSvg />
              </div>
              <p className="font-[family-name:var(--font-sora)] text-xl font-bold text-[#F6F3EA]">
                Bu aramayla oyun bulamadım
              </p>
              <p className="text-sm text-[#68665F] max-w-md">
                Farklı bir kelime deneyebilir veya tüm kategorileri yeniden listeleyebilirsin.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setActiveTab("all");
                }}
                className="px-5 py-2.5 rounded-xl bg-[#C5EF54] text-[#F6F3EA] font-bold text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7139]"
              >
                Filtreleri Temizle
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 lg:grid-flow-dense gap-5">
              {/* Grouped "Kartlar" card when both or either card game is visible */}
              {kartlarGames.length > 0 && (
                <KartlarGroupCard
                  games={kartlarGames}
                  selectedSlug={
                    kartlarGames.some((g) => g.slug === kartlarMode)
                      ? kartlarMode
                      : (kartlarGames[0].slug as "hafiza-kartlari" | "flashcards")
                  }
                  onSelectSlug={(s) => setKartlarMode(s as "hafiza-kartlari" | "flashcards")}
                  favorites={favorites}
                  onToggleFavorite={toggleFavorite}
                  getStats={getStats}
                  onOpenGame={openGameOrLock}
                />
              )}

              {regularGames.map((game, idx) => {
                const locked = isLocked(game);
                const st = getStats(game);
                const cat = CATEGORIES[game.category];
                const fav = favorites.includes(game.slug);
                const isFeatured = Boolean(game.featured);
                const isSecondFeatured = isFeatured && regularGames.filter((g, i) => i < idx && g.featured).length === 1;
                const isCompact = !isFeatured && idx < 4;

                return (
                  <article
                    key={game.slug}
                    style={{ animationDelay: `${idx * 40}ms` }}
                    className={[
                      "group relative rounded-3xl bg-[#202020] border border-[#DDD7C8] overflow-hidden flex transition-colors hover:border-[#68665F] motion-reduce:animate-none",
                      isFeatured
                        ? `flex-col sm:col-span-2 sm:flex-row lg:flex-col lg:col-span-2 lg:row-span-2 ${
                            isSecondFeatured ? "lg:col-start-2" : ""
                          }`
                        : isCompact
                        ? "flex-col sm:flex-row"
                        : "flex-col justify-between",
                    ].join(" ")}
                  >
                    {/* Thin top category line */}
                    <div
                      className="absolute top-0 left-0 right-0 h-1 z-10"
                      style={{ backgroundColor: cat.color }}
                    />

                    {/* 16:10 Scene Image */}
                    <div
                      onClick={() => openGameOrLock(game)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          openGameOrLock(game);
                        }
                      }}
                      className={[
                        "relative bg-[#202020] overflow-hidden cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#FF7139]",
                        isFeatured
                          ? "aspect-[16/10] w-full sm:w-1/2 lg:w-full"
                          : isCompact
                          ? "aspect-[16/10] w-full sm:w-[40%]"
                          : "aspect-[16/10] w-full",
                      ].join(" ")}
                    >
                      <GameSceneArt game={game} locked={locked} />

                      {/* Top-left badges */}
                      <div className="absolute top-3 left-3 flex items-center gap-2">
                        {game.isNew && (
                          <span className="px-2.5 py-1 rounded-lg bg-[#C5EF54] text-[#202020] font-bold text-sm">
                            Yeni
                          </span>
                        )}
                        {game.isPopular && (
                          <span className="px-2.5 py-1 rounded-lg bg-[#FF7139] text-[#202020] font-bold text-sm">
                            Popüler
                          </span>
                        )}
                      </div>

                      {/* Top-right favorite button */}
                      <button
                        type="button"
                        onClick={(e) => toggleFavorite(game.slug, e)}
                        aria-label={fav ? `${game.title} favorilerden çıkar` : `${game.title} favorilere ekle`}
                        className="absolute top-3 right-3 w-9 h-9 rounded-xl bg-[#202020]/85 border border-[#DDD7C8] flex items-center justify-center text-[#F6F3EA] hover:border-[#FF7139] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7139]"
                      >
                        <Heart
                          className={`w-4 h-4 ${fav ? "fill-[#FF7139] text-[#FF7139]" : "text-[#F6F3EA]/80"}`}
                        />
                      </button>

                      {/* Locked overlay */}
                      {locked && (
                        <div className="absolute inset-0 bg-[#202020]/75 flex flex-col items-center justify-center gap-2 p-4 text-center">
                          <div className="w-11 h-11 rounded-2xl bg-[#202020] border border-[#DDD7C8] flex items-center justify-center">
                            <Lock className="w-5 h-5 text-[#FF7139]" />
                          </div>
                          <span className="font-[family-name:var(--font-sora)] font-bold text-sm text-[#F6F3EA]">
                            Seviye {game.unlockLevel}&apos;de açılır
                          </span>
                          <div className="w-40 h-2 rounded-full bg-[#202020] border border-[#DDD7C8] overflow-hidden">
                            <div
                              className="h-full bg-[#FF7139]"
                              style={{
                                width: `${Math.min(100, Math.round((studentLevel / (game.unlockLevel ?? 1)) * 100))}%`,
                              }}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Card Body */}
                    <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-[family-name:var(--font-sora)] text-lg font-bold text-[#F6F3EA]">
                            {game.title}
                          </h3>
                          <span
                            className="px-2.5 py-0.5 rounded-lg font-bold text-sm shrink-0"
                            style={{ backgroundColor: cat.color, color: cat.textOnColor }}
                          >
                            {cat.label}
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm text-[#68665F] line-clamp-2">
                          {game.desc}
                        </p>
                        <p className="mt-2 text-sm font-semibold text-[#FF7139]">
                          Kazan: {game.maxStars} yıldıza kadar
                        </p>
                        {game.classRecord && (
                          <p className="mt-1 text-sm text-[#68665F]">
                            Sınıf rekoru {formatScore(game.classRecord.score)} · {game.classRecord.studentName}
                          </p>
                        )}
                      </div>

                      {/* Stats + Hover Play row */}
                      <div className="pt-3 border-t border-[#DDD7C8] flex flex-wrap items-center justify-between gap-2 text-sm text-[#68665F]">
                        <div className="flex items-center gap-2.5">
                          <span className="font-semibold text-[#F6F3EA]">
                            {st.highScore > 0 ? `Rekorun ${formatScore(st.highScore)}` : "İlk rekoru sen kır"}
                          </span>
                          <span>•</span>
                          <DifficultyDots level={game.difficulty} />
                          <span>•</span>
                          <span>{game.avgMinutes}</span>
                        </div>

                        {!locked && (
                          <button
                            type="button"
                            onClick={() => openGameOrLock(game)}
                            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl font-[family-name:var(--font-sora)] font-bold text-sm opacity-100 sm:opacity-0 sm:group-hover:opacity-100 group-focus-within:opacity-100 motion-reduce:opacity-100 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7139]"
                            style={{ backgroundColor: cat.color, color: cat.textOnColor }}
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                            Oyna
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* PRE-GAME MODAL */}
      {selectedGame && (
        <div
          className="fixed inset-0 z-50 bg-[#202020]/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-game-title"
          onClick={() => setSelectedGame(null)}
        >
          <div
            className="w-full max-w-lg max-h-[90dvh] flex flex-col rounded-3xl bg-[#202020] border border-[#DDD7C8] overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-[16/9] w-full shrink-0 max-h-[200px] overflow-hidden">
              <GameSceneArt game={selectedGame} zoomOnHover={false} />
              <button
                type="button"
                onClick={() => setSelectedGame(null)}
                aria-label="Kapat"
                className="absolute top-3 right-3 w-11 h-11 rounded-xl bg-[#202020]/85 border border-[#DDD7C8] flex items-center justify-center text-[#F6F3EA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7139]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2
                  id="modal-game-title"
                  className="font-[family-name:var(--font-sora)] text-xl sm:text-2xl font-extrabold text-[#F6F3EA] break-words"
                >
                  {selectedGame.title}
                </h2>
                <span
                  className="px-3 py-1 rounded-full font-bold text-sm shrink-0"
                  style={{
                    backgroundColor: CATEGORIES[selectedGame.category].color,
                    color: CATEGORIES[selectedGame.category].textOnColor,
                  }}
                >
                  {CATEGORIES[selectedGame.category].label}
                </span>
              </div>

              {/* How to play */}
              <div>
                <h3 className="font-[family-name:var(--font-sora)] font-bold text-sm text-[#68665F] uppercase tracking-wider mb-2">
                  Nasıl oynanır?
                </h3>
                <ol className="space-y-2 text-sm text-[#F6F3EA]">
                  {selectedGame.howToPlay.map((step, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span className="w-6 h-6 rounded-full bg-[#202020] border border-[#DDD7C8] flex items-center justify-center font-bold text-sm shrink-0 text-[#FF7139]">
                        {i + 1}
                      </span>
                      <span className="pt-0.5">{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Difficulty selector */}
              <div>
                <h3 className="font-[family-name:var(--font-sora)] font-bold text-sm text-[#68665F] uppercase tracking-wider mb-2">
                  Zorluk seçimi
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  {(["kolay", "orta", "zor"] as DifficultyLevel[]).map((d) => {
                    const active = difficulty === d;
                    const label = d === "kolay" ? "Kolay" : d === "orta" ? "Orta" : "Zor";
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => handleSelectDifficulty(d)}
                        className={[
                          "min-h-[44px] py-2.5 px-2 rounded-xl font-bold text-sm border transition-colors whitespace-normal break-words focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7139]",
                          active
                            ? "bg-[#C5EF54] border-[#C5EF54] text-[#202020]"
                            : "bg-[#202020] border-[#DDD7C8] text-[#68665F] hover:text-[#F6F3EA]",
                        ].join(" ")}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Sticky Reward + Start Footer */}
            <div className="p-4 border-t border-white/15 bg-[#1b1b1e] shrink-0 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm text-[#F6F3EA]">
                <Trophy className="w-4 h-4 text-[#FF7139] shrink-0" />
                <span>Ödül: {selectedGame.rewardRange}</span>
              </div>
              <button
                type="button"
                onClick={() => handleStartGame(selectedGame)}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-2xl font-[family-name:var(--font-sora)] font-bold text-base w-full sm:w-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7139]"
                style={{
                  backgroundColor: CATEGORIES[selectedGame.category].color,
                  color: CATEGORIES[selectedGame.category].textOnColor,
                }}
              >
                <Play className="w-4 h-4 fill-current" />
                Başla
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LOCKED GAME INFO MODAL */}
      {lockedGame && (
        <div
          className="fixed inset-0 z-50 bg-[#202020]/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-locked-title"
          onClick={() => setLockedGame(null)}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] flex flex-col overflow-hidden rounded-3xl bg-[#202020] border border-[#DDD7C8] text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 space-y-4 overflow-y-auto flex-1">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[#202020] border border-[#DDD7C8] flex items-center justify-center">
                <Lock className="w-7 h-7 text-[#FF7139]" />
              </div>
              <h2
                id="modal-locked-title"
                className="font-[family-name:var(--font-sora)] text-xl font-bold text-[#F6F3EA]"
              >
                {lockedGame.title} Kilitli
              </h2>
              <p className="text-sm text-[#68665F]">
                Bu oyun <span className="text-[#F6F3EA] font-bold">Seviye {lockedGame.unlockLevel}</span>&apos;de açılır. Şu an Seviye {studentLevel} konumundasın.
              </p>
              <div className="w-full h-3 rounded-full bg-[#202020] border border-[#DDD7C8] overflow-hidden">
                <div
                  className="h-full bg-[#FF7139]"
                  style={{
                    width: `${Math.min(100, Math.round((studentLevel / (lockedGame.unlockLevel ?? 1)) * 100))}%`,
                  }}
                />
              </div>
            </div>
            <div className="p-4 border-t border-white/15 shrink-0">
              <button
                type="button"
                onClick={() => setLockedGame(null)}
                className="w-full min-h-[44px] py-3 rounded-xl bg-[#C5EF54] text-[#202020] font-bold text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7139]"
              >
                Anladım
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TabButton({
  active,
  onClick,
  label,
  activeBg,
  activeText,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  activeBg: string;
  activeText: string;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className="min-h-[44px] px-3.5 py-2.5 rounded-xl font-bold text-sm leading-tight transition-colors border whitespace-normal break-words focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7139]"
      style={
        active
          ? { backgroundColor: activeBg, color: activeText, borderColor: activeBg }
          : { backgroundColor: "#202020", color: "#68665F", borderColor: "#DDD7C8" }
      }
    >
      {label}
    </button>
  );
}

function DifficultyDots({ level }: { level: 1 | 2 | 3 }) {
  const label = DIFFICULTY_LABELS[level];
  return (
    <span className="inline-flex items-center gap-1.5" aria-label={`Zorluk: ${label}`}>
      <span className="inline-flex items-center gap-1" aria-hidden="true">
        {[1, 2, 3].map((n) => (
          <span
            key={n}
            className={`w-2 h-2 rounded-full ${n <= level ? "bg-[#FF7139]" : "bg-[#DDD7C8]"}`}
          />
        ))}
      </span>
      <span className="text-sm text-[#68665F]">{label}</span>
    </span>
  );
}

function KartlarGroupCard({
  games,
  selectedSlug,
  onSelectSlug,
  favorites,
  onToggleFavorite,
  getStats,
  onOpenGame,
}: {
  games: GameItem[];
  selectedSlug: string;
  onSelectSlug: (slug: string) => void;
  favorites: string[];
  onToggleFavorite: (slug: string, e: React.MouseEvent) => void;
  getStats: (g: GameItem) => StoredGameStats;
  onOpenGame: (g: GameItem) => void;
}) {
  const activeGame = games.find((g) => g.slug === selectedSlug) ?? games[0];
  const cat = CATEGORIES[activeGame.category];
  const st = getStats(activeGame);
  const fav = favorites.includes(activeGame.slug);

  return (
    <article className="group relative rounded-3xl bg-[#202020] border border-[#DDD7C8] overflow-hidden flex flex-col justify-between hover:border-[#68665F] transition-colors">
      <div className="h-1 w-full" style={{ backgroundColor: cat.color }} />

      <div
        onClick={() => onOpenGame(activeGame)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onOpenGame(activeGame);
          }
        }}
        className="relative aspect-[16/10] w-full overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#FF7139]"
      >
        <GameSceneArt game={activeGame} />
        <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#202020]/85 border border-[#DDD7C8] text-[#F6F3EA] font-bold text-sm">
          <Layers className="w-4 h-4 text-[#C5EF54]" />
          Kartlar (2 Mod)
        </div>
        <button
          type="button"
          onClick={(e) => onToggleFavorite(activeGame.slug, e)}
          aria-label={fav ? `${activeGame.title} favorilerden çıkar` : `${activeGame.title} favorilere ekle`}
          className="absolute top-3 right-3 w-9 h-9 rounded-xl bg-[#202020]/80 border border-[#DDD7C8] flex items-center justify-center text-[#F6F3EA] hover:border-[#FF7139] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7139]"
        >
          <Heart className={`w-4 h-4 ${fav ? "fill-[#FF7139] text-[#FF7139]" : "text-[#68665F]"}`} />
        </button>
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-[family-name:var(--font-sora)] text-lg font-bold text-[#F6F3EA]">
              {activeGame.title}
            </h3>
            <span
              className="px-2.5 py-0.5 rounded-lg font-bold text-sm shrink-0"
              style={{ backgroundColor: cat.color, color: cat.textOnColor }}
            >
              {cat.label}
            </span>
          </div>
          <p className="mt-1.5 text-sm text-[#68665F] line-clamp-2">{activeGame.desc}</p>

          {/* Mode switcher inside the Kartlar group card */}
          {games.length > 1 && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              {games.map((g) => {
                const isSelected = g.slug === activeGame.slug;
                return (
                  <button
                    key={g.slug}
                    type="button"
                    onClick={() => onSelectSlug(g.slug)}
                    className={[
                      "py-1.5 px-2.5 rounded-xl text-sm font-bold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7139]",
                      isSelected
                        ? "bg-[#C5EF54] border-[#C5EF54] text-[#F6F3EA]"
                        : "bg-[#202020] border-[#DDD7C8] text-[#68665F] hover:text-[#F6F3EA]",
                    ].join(" ")}
                  >
                    {g.title}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-[#DDD7C8] flex flex-wrap items-center justify-between gap-2 text-sm text-[#68665F]">
          <span className="font-semibold text-[#F6F3EA]">
            {st.highScore > 0 ? `Rekorun ${formatScore(st.highScore)}` : "İlk rekoru sen kır"}
          </span>
          <div className="flex items-center gap-3">
            <DifficultyDots level={activeGame.difficulty} />
            <span>{activeGame.avgMinutes}</span>
          </div>
        </div>
      </div>
    </article>
  );
}
