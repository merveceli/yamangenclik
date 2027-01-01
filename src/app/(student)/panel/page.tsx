import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, ChevronRight, Mic, Play, Trophy } from "lucide-react";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { deriveClassInfo } from "@/lib/auth/student-class";
import { listPublishedArcadePacksForStudent } from "@/lib/games/arcade-packs";
import { getStudioTemplateMeta } from "@/lib/games/arcade-pack-shared";
import NewHomeworkAlert from "@/components/NewHomeworkAlert";
import "./page.css";

export const dynamic = "force-dynamic";

const DISCOVERY_CARDS = [
  {
    href: "/oyunlar",
    title: "Kelime Oyunları",
    subtitle: "Yeni kelimeler keşfet",
    image: "/images/discovery-word-games.webp",
    alt: "3D oyun kumandası ve harf küpleri illüstrasyonu",
    variant: "peach",
  },
  {
    href: "/oyunlar/hafiza-kartlari",
    title: "Hafıza Kartları",
    subtitle: "Hafızanı test et",
    image: "/images/discovery-memory-cards.webp",
    alt: "3D eşleştirme kartları illüstrasyonu",
    variant: "sage",
  },
  {
    href: "/ilerlemem",
    title: "Başarılarım",
    subtitle: "Rozetlerini gör",
    image: "/images/discovery-achievements.webp",
    alt: "3D kupa ve madalya illüstrasyonu",
    variant: "lilac",
  },
  {
    href: "/maskot-magazasi",
    title: "Maskot Mağazası",
    subtitle: "Karakterini özelleştir",
    image: "/images/discovery-mascot-shop.webp",
    alt: "3D hediye kutusu ve kep illüstrasyonu",
    variant: "yellow",
  },
] as const;

export default async function StudentHomePage() {
  const session = await getStudentSession();
  if (!session) {
    redirect("/");
  }

  const admin = createSupabaseAdminClient();
  const today = new Date().toISOString().slice(0, 10);

  const [
    { data: student, error: studentError },
    { data: daily, error: dailyError },
    { data: classes, error: classesError },
    { data: allStudents, error: allStudentsError },
    { data: publishedActivities },
    { data: studentSubmissions },
    { data: flashcardAssignments },
    { data: studentFlashcardSessions },
    { data: units },
    assignedGamePacks,
  ] = await Promise.all([
    admin
      .from("students")
      .select("daily_word_goal, total_points, class_name, gender")
      .eq("id", session.studentId)
      .single(),
    admin
      .from("daily_progress")
      .select("words_practiced")
      .eq("student_id", session.studentId)
      .eq("progress_date", today)
      .maybeSingle(),
    admin
      .from("classes")
      .select("id, name, label")
      .eq("school_id", session.schoolId)
      .order("name", { ascending: true }),
    admin
      .from("students")
      .select(
        "id, first_name, last_name, class_id, class_name, gender, total_points"
      )
      .eq("school_id", session.schoolId)
      .eq("is_active", true)
      .order("total_points", { ascending: false }),
    admin
      .from("activities")
      .select("id, title, type, target_class_ids, due_date")
      .eq("school_id", session.schoolId)
      .eq("is_published", true)
      .neq("type", "game")
      .order("created_at", { ascending: false }),
    admin
      .from("activity_submissions")
      .select("activity_id")
      .eq("student_id", session.studentId),
    admin
      .from("flashcard_assignments")
      .select("id, deck_id, target_type, target_class_ids, target_student_ids")
      .eq("school_id", session.schoolId)
      .eq("is_active", true),
    admin
      .from("flashcard_sessions")
      .select("deck_id, status, completed_at")
      .eq("student_id", session.studentId),
    admin
      .from("units")
      .select("id, title, order_index")
      .eq("school_id", session.schoolId)
      .order("order_index", { ascending: true })
      .limit(10),
    listPublishedArcadePacksForStudent(session.schoolId, session.classId),
  ]);

  if (studentError || dailyError || classesError || allStudentsError) {
    console.error("StudentHomePage Supabase query error:", {
      studentError: studentError?.message,
      dailyError: dailyError?.message,
      classesError: classesError?.message,
      allStudentsError: allStudentsError?.message,
    });
  }

  const submittedIds = new Set(
    (studentSubmissions ?? []).map((s) => s.activity_id)
  );
  const pendingHomeworks = (publishedActivities ?? []).filter(
    (a) =>
      !submittedIds.has(a.id) &&
      (a.target_class_ids.length === 0 ||
        a.target_class_ids.includes(session.classId))
  );
  const pendingExamCount = pendingHomeworks.filter(
    (a) => a.type === "exam"
  ).length;
  const completedDeckIds = new Set(
    (studentFlashcardSessions ?? [])
      .filter((s) => s.status === "completed" || Boolean(s.completed_at))
      .map((s) => s.deck_id)
      .filter(Boolean)
  );
  const pendingFlashcardCount = new Set(
    (flashcardAssignments ?? [])
      .filter((a) => {
        if (completedDeckIds.has(a.deck_id)) return false;
        if (a.target_type === "both_classes") return true;
        if (a.target_type === "student") {
          return (
            Array.isArray(a.target_student_ids) &&
            a.target_student_ids.includes(session.studentId)
          );
        }
        return (
          !Array.isArray(a.target_class_ids) ||
          a.target_class_ids.length === 0 ||
          a.target_class_ids.includes(session.classId)
        );
      })
      .map((a) => a.deck_id)
  ).size;
  const latestHomework = pendingHomeworks[0] ?? null;
  const pendingGamePacks = assignedGamePacks.filter(
    (pack) => !submittedIds.has(pack.id)
  );

  const goal = Number(student?.daily_word_goal ?? 5);
  const practiced = Number(daily?.words_practiced ?? 0);
  const goalPct = Math.min(
    100,
    Math.round((practiced / Math.max(goal, 1)) * 100)
  );

  const classScores = (classes ?? [])
    .map((c) => {
      const cInfo = deriveClassInfo(c.name, c.label);
      const members = (allStudents ?? []).filter((s) => {
        if (s.class_id && s.class_id === c.id) return true;
        if (!s.class_id && s.class_name) {
          return deriveClassInfo(s.class_name).className === cInfo.className;
        }
        return false;
      });
      const info = deriveClassInfo(c.name, members[0]?.gender ?? c.label);
      return {
        id: c.id,
        name: info.className || c.name,
        gender: info.gender,
        count: members.length,
        points: members.reduce((sum, s) => sum + Number(s.total_points ?? 0), 0),
      };
    })
    .sort((a, b) => b.points - a.points);

  const maxClassPoints = Math.max(100, ...classScores.map((c) => c.points));

  const validDbUnits = (units ?? []).filter(
    (u) => !/health\s*(&|and)?\s*body|unit\s*5\s*[-·:]?\s*health/i.test(u.title ?? "")
  );
  const featuredUnitTitle =
    validDbUnits[0]?.title || "1. Ünite: School Life (Okul Yaşamı)";

  return (
    <div className="sp-page">
      {(latestHomework || pendingFlashcardCount > 0) && (
        <NewHomeworkAlert
          pendingCount={pendingHomeworks.length}
          pendingExamCount={pendingExamCount}
          pendingFlashcardCount={pendingFlashcardCount}
          latestId={latestHomework?.id ?? ""}
          latestTitle={latestHomework?.title ?? ""}
          latestType={latestHomework?.type ?? "homework"}
          latestDueDate={latestHomework?.due_date ?? null}
        />
      )}

      {assignedGamePacks.length > 0 && (
        <section className="sp-game-hw" aria-label="Oyun ödevleri">
          <div className="sp-game-hw-head">
            <div>
              <span className="sp-game-hw-eyebrow">
                {pendingGamePacks.length > 0
                  ? `Yeni Ödev / Oyun (${pendingGamePacks.length})`
                  : "Öğretmenin Oyun Ödevleri"}
              </span>
              <h2 className="sp-game-hw-title">
                {pendingGamePacks.length > 0
                  ? "Öğretmeninin atadığı oyunlar seni bekliyor!"
                  : "Oyun ödevlerini tekrar oynayıp rekorunu kır"}
              </h2>
            </div>
            <Link href="/oyunlar" className="sp-game-hw-all">
              Tüm Oyunlar →
            </Link>
          </div>
          <div className="sp-game-hw-grid">
            {assignedGamePacks.slice(0, 3).map((pack) => {
              const tpl = getStudioTemplateMeta(pack.payload.gameSlug);
              const done = submittedIds.has(pack.id);
              const dueText = pack.dueDate
                ? new Date(pack.dueDate).toLocaleDateString("tr-TR", {
                    day: "2-digit",
                    month: "2-digit",
                  })
                : null;
              return (
                <Link
                  key={pack.id}
                  href={`/oyun/${encodeURIComponent(pack.id)}`}
                  className={`sp-game-hw-card ${done ? "is-done" : ""}`}
                >
                  <span className="sp-game-hw-icon" aria-hidden="true">
                    {tpl?.emoji ?? "🎮"}
                  </span>
                  <div className="sp-game-hw-info">
                    <div className="sp-game-hw-meta">
                      {tpl?.label ?? "Kelime Oyunu"}
                      {dueText ? ` · Son: ${dueText}` : ""}
                      {done ? " · Tamamlandı ✓" : " · Yeni"}
                    </div>
                    <div className="sp-game-hw-name">{pack.title}</div>
                  </div>
                  <span className="sp-game-hw-play" aria-hidden="true">
                    <Play size={14} fill="currentColor" />
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* 1. HAFTALIK ÜNİTE HERO BANNER */}
      <section className="sp-hero" aria-label="Haftalık ünite">
        <div className="sp-hero-copy">
          <span className="sp-hero-eyebrow">Bugün neler öğreneceğiz?</span>
          <h2 className="sp-hero-title">{featuredUnitTitle}</h2>
          <p className="sp-hero-desc">
            Yeni kelimeler keşfet, eğlenceli oyunları tamamla ve sınıfın için
            XP kazan.
          </p>
          <div className="sp-hero-actions">
            <Link href="/dersler" className="sp-cta-btn">
              Konu Anlatımı &amp; Kelimeler
              <ArrowRight size={16} strokeWidth={2.5} />
            </Link>
            <Link href="/unite-kelime" className="sp-cta-btn">
              Ünite Kelime Çalışması
              <ArrowRight size={16} strokeWidth={2.5} />
            </Link>
            <Link href="/telaffuz" className="sp-cta-btn sp-cta-btn--dark">
              <Mic size={16} strokeWidth={2.4} />
              Telaffuz Testi
            </Link>
          </div>
        </div>

        <div className="sp-hero-media">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/hero-learning-3d.webp"
            alt="İngilizce öğrenme kitapları, kulaklık, ABC harfleri ve Big Ben 3D illüstrasyonu"
            className="sp-hero-img"
            loading="eager"
          />
        </div>
      </section>

      {/* 2. BUGÜNÜN KEŞİFLERİ (2x2) + SINIF REKABETİ */}
      <section className="sp-middle-grid">
        <div className="sp-discover-col">
          <div className="sp-section-head">
            <h2 className="sp-section-title">Bugünün keşifleri</h2>
            <Link href="/oyunlar" className="sp-section-link">
              Tümünü gör
              <ArrowRight size={14} />
            </Link>
          </div>

          <div className="sp-discover-grid">
            {DISCOVERY_CARDS.map((card) => (
              <Link
                key={card.href}
                href={card.href}
                className={`sp-discover-card sp-discover-card--${card.variant}`}
              >
                <div className="sp-discover-media">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={card.image}
                    alt={card.alt}
                    className="sp-discover-img"
                  />
                </div>

                <div className="sp-discover-footer">
                  <div className="sp-discover-body">
                    <h3 className="sp-discover-title">{card.title}</h3>
                    <p className="sp-discover-sub">{card.subtitle}</p>
                  </div>
                  <span className="sp-discover-arrow" aria-hidden="true">
                    <ChevronRight size={16} strokeWidth={2.6} />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* SINIF REKABETİ KARTI */}
        <aside className="sp-rival-card" aria-label="Sınıf rekabeti">
          <div className="sp-rival-glow" aria-hidden="true" />
          <div className="sp-rival-head">
            <div className="sp-rival-title-wrap">
              <span className="sp-rival-trophy-badge" aria-hidden="true">
                <Trophy size={22} className="sp-rival-trophy" />
              </span>
              <div>
                <h2 className="sp-rival-title">Sınıf Rekabeti</h2>
                <p className="sp-rival-sub">Haftalık XP yarışı</p>
              </div>
            </div>
          </div>

          <div className="sp-rival-bars">
            {classScores.length === 0 ? (
              <p className="sp-rival-empty">Sınıf puanları hazırlanıyor.</p>
            ) : (
              classScores.slice(0, 2).map((item, idx) => {
                const widthPct = Math.max(
                  item.points > 0 ? 10 : 4,
                  Math.round((item.points / maxClassPoints) * 100)
                );
                const genderLabel =
                  item.gender === "Kız"
                    ? "Kızlar"
                    : item.gender === "Erkek"
                    ? "Erkekler"
                    : item.gender;
                return (
                  <div
                    key={item.id}
                    className={`sp-rival-row ${
                      idx === 0 ? "sp-rival-row--leader" : ""
                    }`}
                  >
                    <div className="sp-rival-label-row">
                      <div className="sp-rival-class-group">
                        <span
                          className={`sp-rival-rank ${
                            idx === 0 ? "sp-rival-rank--gold" : ""
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <span className="sp-rival-class-name">
                          {item.name} · {genderLabel}
                        </span>
                      </div>
                      <span className="sp-rival-xp">
                        {item.points.toLocaleString("tr-TR")} XP
                      </span>
                    </div>
                    <div className="sp-rival-track">
                      <div
                        className={`sp-rival-fill ${
                          idx === 0
                            ? "sp-rival-fill--orange"
                            : "sp-rival-fill--cream"
                        }`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                    <div className="sp-rival-meta-row">
                      <span className="sp-rival-chip">
                        {item.count} aktif öğrenci
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <Link href="/skor-tablosu" className="sp-rival-btn">
            Detayları Gör
            <ArrowRight size={14} />
          </Link>
        </aside>
      </section>

      {/* 3. ALT SATIR: DEVAM ET + MASKOT MOTİVASYON */}
      <section className="sp-bottom-grid">
        <div className="sp-continue-card">
          <div className="sp-continue-head">
            <span className="sp-continue-play" aria-hidden="true">
              <Play size={11} fill="currentColor" />
            </span>
            <span>Devam Et</span>
          </div>

          <div className="sp-continue-body">
            <div className="sp-continue-thumb">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/discovery-memory-cards.webp"
                alt={featuredUnitTitle}
                referrerPolicy="no-referrer"
                className="sp-continue-img"
              />
            </div>

            <div className="sp-continue-info">
              <h3 className="sp-continue-title">{featuredUnitTitle}</h3>
              <p className="sp-continue-meta">
                Günlük hedef: {practiced}/{goal} kelime · %{goalPct} tamamlandı
              </p>
              <div
                className="sp-continue-track"
                role="progressbar"
                aria-valuenow={goalPct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Günlük öğrenme ilerlemesi"
              >
                <div
                  className="sp-continue-fill"
                  style={{ width: `${goalPct}%` }}
                />
              </div>
            </div>

            <Link
              href="/flash-kartlar"
              className="sp-cta-btn sp-continue-cta"
            >
              Flash Kartlar
              <ArrowRight size={15} strokeWidth={2.5} />
            </Link>
          </div>
        </div>

        <Link href="/maskot-magazasi" className="sp-cheer-card">
          <div className="sp-cheer-copy">
            <span className="sp-cheer-badge">Maskot Mesajı</span>
            <div className="sp-cheer-text">
              Harika
              <br />
              gidiyorsun!
            </div>
            <div className="sp-cheer-sub">Maskotunu ziyaret et →</div>
          </div>
          <div className="sp-cheer-media">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/mascot-owl-cheer.png"
              alt="Tebrik eden EngTeach baykuş maskotu"
              className="sp-cheer-img"
            />
          </div>
        </Link>
      </section>
    </div>
  );
}
