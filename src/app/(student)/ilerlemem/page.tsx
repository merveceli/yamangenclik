import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Gamepad2,
  Layers,
} from "lucide-react";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  FREE_ITEM_IDS,
  MASCOT_ITEM_MAP,
  type EquippedBySlot,
  type MascotSlot,
  type OffsetsByItem,
} from "@/data/mascotShop";
import MascotWardrobeClient from "@/components/MascotWardrobeClient";

export const dynamic = "force-dynamic";

const VALID_SLOTS = new Set<MascotSlot>([
  "sapka",
  "gozluk",
  "kulaklik",
  "kiyafet",
  "arkaplan",
]);

function getLast7IstanbulDates(): string[] {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const now = new Date();
  const days: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86_400_000);
    days.push(formatter.format(d));
  }
  return days;
}

function formatDayLabel(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate.slice(5);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat("tr-TR", {
    weekday: "short",
    timeZone: "UTC",
  })
    .format(dt)
    .replace(".", "");
}

function normalizeEquipped(raw: unknown): EquippedBySlot {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: EquippedBySlot = {};
  for (const [slot, itemId] of Object.entries(raw as Record<string, unknown>)) {
    if (!VALID_SLOTS.has(slot as MascotSlot)) continue;
    if (typeof itemId !== "string") continue;
    const item = MASCOT_ITEM_MAP[itemId];
    if (item && item.slot === slot) {
      out[slot as MascotSlot] = itemId;
    }
  }
  return out;
}

function normalizeOwned(raw: unknown): string[] {
  const arr = Array.isArray(raw)
    ? raw.filter((v): v is string => typeof v === "string" && v in MASCOT_ITEM_MAP)
    : [];
  return Array.from(new Set([...FREE_ITEM_IDS, ...arr]));
}

function normalizeOffsets(raw: unknown): OffsetsByItem {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return raw as OffsetsByItem;
}

export default async function StudentProgressPage() {
  const session = await getStudentSession();
  if (!session) {
    redirect("/");
  }

  const admin = createSupabaseAdminClient();
  const last7Dates = getLast7IstanbulDates();

  const [
    studentRes,
    progressRes,
    sessionsRes,
    dailyRes,
    flashcardRes,
    activityRes,
    notebookRes,
  ] = await Promise.all([
    admin
      .from("students")
      .select(
        "total_points, spent_points, mascot_level, mascot_xp, mascot_owned_items, mascot_equipped, mascot_offsets"
      )
      .eq("id", session.studentId)
      .single(),
    admin
      .from("student_word_progress")
      .select(
        "word_id, mastery_level, correct_count, wrong_count, needs_review, words(english, turkish)"
      )
      .eq("student_id", session.studentId),
    admin
      .from("game_sessions")
      .select("id, correct_count, wrong_count, score, created_at")
      .eq("student_id", session.studentId),
    admin
      .from("daily_progress")
      .select("progress_date, words_practiced")
      .eq("student_id", session.studentId)
      .gte("progress_date", last7Dates[0])
      .order("progress_date", { ascending: true }),
    admin
      .from("flashcard_sessions")
      .select("id, status, completed_at")
      .eq("student_id", session.studentId),
    admin
      .from("activity_submissions")
      .select("id, score, correct_count, wrong_count, completed_at")
      .eq("student_id", session.studentId),
    admin
      .from("student_vocabulary_notebook")
      .select("id", { count: "exact", head: true })
      .eq("student_id", session.studentId),
  ]);

  const student = studentRes.data;
  const progress = progressRes.data ?? [];
  const sessions = sessionsRes.data ?? [];
  const daily = dailyRes.data ?? [];
  const flashcardSessions = flashcardRes.error ? [] : (flashcardRes.data ?? []);
  const activitySubmissions = activityRes.error ? [] : (activityRes.data ?? []);
  const notebookCount = notebookRes.error ? 0 : (notebookRes.count ?? 0);

  const learnedCount = progress.filter((p) => p.mastery_level >= 1).length;
  const totalCorrect = sessions.reduce((s, g) => s + (g.correct_count ?? 0), 0);
  const totalWrong = sessions.reduce((s, g) => s + (g.wrong_count ?? 0), 0);
  const totalAnswers = totalCorrect + totalWrong;
  const accuracy =
    totalAnswers > 0 ? Math.round((totalCorrect / totalAnswers) * 100) : null;

  const hardest = progress
    .filter((p) => (p.wrong_count ?? 0) > 0 || p.needs_review)
    .sort((a, b) => (b.wrong_count ?? 0) - (a.wrong_count ?? 0))
    .slice(0, 6);

  const reviewTotal = progress.filter(
    (p) => (p.wrong_count ?? 0) > 0 || p.needs_review
  ).length;

  const dailyMap = new Map<string, number>();
  for (const row of daily) {
    dailyMap.set(
      row.progress_date,
      (dailyMap.get(row.progress_date) ?? 0) + Number(row.words_practiced ?? 0)
    );
  }

  const weekData = last7Dates.map((date) => ({
    date,
    dayLabel: formatDayLabel(date),
    count: dailyMap.get(date) ?? 0,
  }));
  const weekTotal = weekData.reduce((sum, d) => sum + d.count, 0);
  const maxWords = Math.max(5, ...weekData.map((d) => d.count));

  const completedFlashcards = flashcardSessions.filter(
    (fs) => fs.status === "completed" || Boolean(fs.completed_at)
  ).length;

  const avgActivityScore = (() => {
    const valid = activitySubmissions.filter((s) => {
      const total = Number(s.correct_count ?? 0) + Number(s.wrong_count ?? 0);
      return total > 0;
    });
    if (valid.length === 0) return null;
    const sumPct = valid.reduce((sum, s) => {
      const c = Number(s.correct_count ?? 0);
      const w = Number(s.wrong_count ?? 0);
      return sum + Math.round((c / Math.max(1, c + w)) * 100);
    }, 0);
    return Math.round(sumPct / valid.length);
  })();

  const totalPoints = Number(student?.total_points ?? 0);
  const spentPoints = Number(student?.spent_points ?? 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#202020] tracking-tight">
            İlerlemem
          </h1>
          <p className="text-sm text-[#6E6759] font-semibold mt-1">
            Gerçek çalışma kayıtların, haftalık grafiğin ve maskot gardırobun.
          </p>
        </div>
        <div className="text-xs font-extrabold text-[#6E6759]">
          {totalPoints} toplam puan · {notebookCount} defter kelimesi
        </div>
      </div>

      {/* Real Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-3xl p-5 border border-[#DDD7C8] shadow-sm space-y-1.5">
          <BookOpen className="w-5 h-5 text-[#202020]" />
          <div className="text-2xl sm:text-3xl font-black text-[#202020]">
            {learnedCount}
          </div>
          <div className="text-xs font-bold text-[#6E6759]">
            Öğrenilen Kelime
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-[#DDD7C8] shadow-sm space-y-1.5">
          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          <div className="text-2xl sm:text-3xl font-black text-[#202020]">
            {accuracy === null ? "—" : `%${accuracy}`}
          </div>
          <div className="text-xs font-bold text-[#6E6759]">
            {totalAnswers > 0
              ? `${totalCorrect} doğru / ${totalWrong} yanlış`
              : "Henüz oyun cevabı yok"}
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-[#DDD7C8] shadow-sm space-y-1.5">
          <Gamepad2 className="w-5 h-5 text-[#FF7139]" />
          <div className="text-2xl sm:text-3xl font-black text-[#202020]">
            {sessions.length}
          </div>
          <div className="text-xs font-bold text-[#6E6759]">
            Tamamlanan Oyun
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-[#DDD7C8] shadow-sm space-y-1.5">
          <AlertTriangle className="w-5 h-5 text-rose-500" />
          <div className="text-2xl sm:text-3xl font-black text-[#202020]">
            {reviewTotal}
          </div>
          <div className="text-xs font-bold text-[#6E6759]">
            Tekrar Edilecek Kelime
          </div>
        </div>
      </div>

      {/* Real Activity & Flashcards Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="bg-[#FFFDF7] rounded-2xl px-5 py-4 border border-[#DDD7C8] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-[#F3EEE2] flex items-center justify-center text-[#202020]">
              <Layers className="w-5 h-5" />
            </span>
            <div>
              <div className="text-sm font-black text-[#202020]">
                {completedFlashcards} flash kart seti tamamlandı
              </div>
              <div className="text-xs font-semibold text-[#6E6759]">
                Kelime defterinde {notebookCount} kayıtlı kelime var.
              </div>
            </div>
          </div>
          <Link
            href="/flash-kartlar"
            className="text-xs font-extrabold text-[#FF7139] hover:underline shrink-0"
          >
            Kartlara git
          </Link>
        </div>

        <div className="bg-[#FFFDF7] rounded-2xl px-5 py-4 border border-[#DDD7C8] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-[#F3EEE2] flex items-center justify-center text-[#202020]">
              <ClipboardCheck className="w-5 h-5" />
            </span>
            <div>
              <div className="text-sm font-black text-[#202020]">
                {activitySubmissions.length} ödev / sınav teslim edildi
              </div>
              <div className="text-xs font-semibold text-[#6E6759]">
                {avgActivityScore === null
                  ? "Henüz puanlanan çalışma yok."
                  : `Ortalama etkinlik başarısı: %${avgActivityScore}`}
              </div>
            </div>
          </div>
          <Link
            href="/etkinlikler"
            className="text-xs font-extrabold text-[#FF7139] hover:underline shrink-0"
          >
            Ödevlere git
          </Link>
        </div>
      </div>

      {/* Real Mascot Wardrobe */}
      <MascotWardrobeClient
        mascotLevel={Number(student?.mascot_level ?? 1)}
        mascotXp={Number(student?.mascot_xp ?? 0)}
        totalPoints={totalPoints}
        spentPoints={spentPoints}
        initialOwnedIds={normalizeOwned(student?.mascot_owned_items)}
        initialEquipped={normalizeEquipped(student?.mascot_equipped)}
        initialOffsets={normalizeOffsets(student?.mascot_offsets)}
      />

      {/* Weekly Chart + Hardest Words */}
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-3xl p-6 border border-[#DDD7C8] shadow-sm space-y-4">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-black text-[#202020]">Son 7 Günlük Çalışma</h2>
            <span className="text-xs font-extrabold text-[#6E6759]">
              Toplam {weekTotal} kelime
            </span>
          </div>

          <div className="flex items-end gap-2 sm:gap-3 h-44 pt-4">
            {weekData.map((d) => {
              const barPct =
                d.count === 0
                  ? 6
                  : Math.max(14, Math.round((d.count / maxWords) * 100));
              return (
                <div
                  key={d.date}
                  className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end min-w-0"
                >
                  <span
                    className={`text-xs font-extrabold ${
                      d.count > 0 ? "text-[#202020]" : "text-slate-400"
                    }`}
                  >
                    {d.count}
                  </span>
                  <div
                    className={`w-full max-w-11 rounded-t-xl transition-all ${
                      d.count > 0 ? "bg-[#202020]" : "bg-[#EAE4D6]"
                    }`}
                    style={{ height: `${barPct}%` }}
                  />
                  <span className="text-[10px] font-bold text-[#6E6759] truncate">
                    {d.dayLabel}
                  </span>
                </div>
              );
            })}
          </div>
          {weekTotal === 0 && (
            <p className="text-xs text-[#6E6759] font-semibold">
              Bu hafta henüz çalışma kaydın yok. Kısa bir oyun oynayınca grafik otomatik dolacak.
            </p>
          )}
        </div>

        <div className="bg-white rounded-3xl p-6 border border-[#DDD7C8] shadow-sm space-y-4">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-black text-[#202020]">En Çok Zorlanılanlar</h2>
            {hardest.length > 0 && (
              <Link
                href="/kelime-defterim"
                className="text-xs font-extrabold text-[#FF7139] hover:underline"
              >
                Tekrar et
              </Link>
            )}
          </div>

          {hardest.length === 0 ? (
            <p className="text-sm text-[#6E6759] font-semibold">
              Harika! Şu an zorlandığın kayıtlı kelime yok.
            </p>
          ) : (
            <div className="space-y-2">
              {hardest.map((h) => {
                const w = Array.isArray(h.words) ? h.words[0] : h.words;
                return (
                  <div
                    key={h.word_id}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-rose-50/70 border border-rose-100"
                  >
                    <div className="min-w-0 truncate">
                      <span className="font-extrabold text-[#202020]">
                        {w?.english ?? "—"}
                      </span>{" "}
                      <span className="text-xs text-[#6E6759] font-semibold">
                        — {w?.turkish ?? "—"}
                      </span>
                    </div>
                    <span className="text-xs font-extrabold text-rose-600 shrink-0">
                      {h.wrong_count > 0
                        ? `${h.wrong_count} yanlış`
                        : "Tekrar gerekli"}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
