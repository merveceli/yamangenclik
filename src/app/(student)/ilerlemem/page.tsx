import Link from "next/link";
import { BookOpen, CheckCircle2, Gamepad2, AlertTriangle } from "lucide-react";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import MascotWardrobeClient from "@/components/MascotWardrobeClient";

export default async function StudentProgressPage() {
  const session = await getStudentSession();
  if (!session) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-black text-slate-900">İlerlemem</h1>
          <p className="text-sm text-slate-500 font-semibold">
            Misafir modunda örnek ilerleme özeti gösteriliyor.
          </p>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-3xl p-5 border border-[#DDD7C8] shadow-sm">
            <BookOpen className="w-6 h-6 text-[#202020] mb-2" />
            <div className="text-2xl font-black text-slate-900">12</div>
            <div className="text-xs font-bold text-slate-500">Öğrenilen Kelime</div>
          </div>
          <div className="bg-white rounded-3xl p-5 border border-[#DDD7C8] shadow-sm">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 mb-2" />
            <div className="text-2xl font-black text-slate-900">%85</div>
            <div className="text-xs font-bold text-slate-500">Doğruluk Oranı</div>
          </div>
          <div className="bg-white rounded-3xl p-5 border border-[#DDD7C8] shadow-sm">
            <Gamepad2 className="w-6 h-6 text-[#202020] mb-2" />
            <div className="text-2xl font-black text-slate-900">5</div>
            <div className="text-xs font-bold text-slate-500">Tamamlanan Oyun</div>
          </div>
          <div className="bg-white rounded-3xl p-5 border border-[#DDD7C8] shadow-sm">
            <AlertTriangle className="w-6 h-6 text-amber-500 mb-2" />
            <div className="text-2xl font-black text-slate-900">⭐ 14</div>
            <div className="text-xs font-bold text-slate-500">Kazanılan Yıldız</div>
          </div>
        </div>
        <div className="bg-white rounded-3xl p-6 border border-[#DDD7C8] shadow-sm flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm font-bold text-slate-600">
            Kelime tekrarlarını görmek ve puan kazanmak için oyunlara hemen başlayabilirsin!
          </p>
          <Link
            href="/oyunlar"
            className="rounded-2xl bg-[#FFFDF7] px-5 py-2.5 text-sm font-extrabold text-white hover:bg-[#FFFDF7]"
          >
            Oyunlara Başla
          </Link>
        </div>
      </div>
    );
  }

  const admin = createSupabaseAdminClient();

  const [
    { data: student },
    { data: progress },
    { data: sessions },
    { data: daily },
    { data: mascotItems },
    { data: unlocks },
  ] = await Promise.all([
    admin
      .from("students")
      .select("stars, mascot_level, mascot_xp")
      .eq("id", session.studentId)
      .single(),
    admin
      .from("student_word_progress")
      .select("word_id, mastery_level, correct_count, wrong_count, needs_review, words(english, turkish)")
      .eq("student_id", session.studentId),
    admin
      .from("game_sessions")
      .select("id, correct_count, wrong_count")
      .eq("student_id", session.studentId),
    admin
      .from("daily_progress")
      .select("progress_date, words_practiced")
      .eq("student_id", session.studentId)
      .order("progress_date", { ascending: false })
      .limit(7),
    admin
      .from("mascot_items")
      .select("id, name, category, unlock_level, cost_stars, asset_key")
      .order("unlock_level", { ascending: true }),
    admin
      .from("student_mascot_items")
      .select("item_id, is_equipped")
      .eq("student_id", session.studentId),
  ]);

  const learnedCount = (progress ?? []).filter(
    (p) => p.mastery_level >= 1
  ).length;
  const totalCorrect = (sessions ?? []).reduce(
    (s, g) => s + g.correct_count,
    0
  );
  const totalWrong = (sessions ?? []).reduce((s, g) => s + g.wrong_count, 0);
  const accuracy =
    totalCorrect + totalWrong > 0
      ? Math.round((totalCorrect / (totalCorrect + totalWrong)) * 100)
      : 0;

  const hardest = (progress ?? [])
    .filter((p) => p.wrong_count > 0 || p.needs_review)
    .sort((a, b) => b.wrong_count - a.wrong_count)
    .slice(0, 5);

  const recentDays = [...(daily ?? [])].reverse();
  const maxWords = Math.max(5, ...recentDays.map((d) => d.words_practiced));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900">İlerlemem</h1>
        <p className="text-sm text-slate-500 font-semibold">
          Başarı istatistiklerin, haftalık çalışman ve maskot gardırobun.
        </p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-3xl p-5 border border-[#DDD7C8] shadow-sm">
          <BookOpen className="w-6 h-6 text-[#202020] mb-2" />
          <div className="text-2xl font-black text-slate-900">
            {learnedCount}
          </div>
          <div className="text-xs font-bold text-slate-500">
            Öğrenilen Kelime
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-[#DDD7C8] shadow-sm">
          <CheckCircle2 className="w-6 h-6 text-emerald-600 mb-2" />
          <div className="text-2xl font-black text-slate-900">%{accuracy}</div>
          <div className="text-xs font-bold text-slate-500">Doğruluk Oranı</div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-[#DDD7C8] shadow-sm">
          <Gamepad2 className="w-6 h-6 text-[#202020] mb-2" />
          <div className="text-2xl font-black text-slate-900">
            {(sessions ?? []).length}
          </div>
          <div className="text-xs font-bold text-slate-500">
            Tamamlanan Oyun
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-[#DDD7C8] shadow-sm">
          <AlertTriangle className="w-6 h-6 text-rose-500 mb-2" />
          <div className="text-2xl font-black text-slate-900">
            {hardest.length}
          </div>
          <div className="text-xs font-bold text-slate-500">
            Tekrar Edilecek Kelime
          </div>
        </div>
      </div>

      {/* Mascot Wardrobe */}
      <MascotWardrobeClient
        mascotLevel={student?.mascot_level ?? 1}
        mascotXp={student?.mascot_xp ?? 0}
        stars={student?.stars ?? 0}
        items={mascotItems ?? []}
        unlocks={unlocks ?? []}
      />

      {/* Weekly Chart + Hardest Words */}
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-3xl p-6 border border-[#DDD7C8] shadow-sm space-y-4">
          <h2 className="font-black text-slate-900">Son 7 Günlük Çalışma</h2>
          {recentDays.length === 0 ? (
            <p className="text-sm text-slate-400 font-semibold">
              Henüz günlük çalışma kaydı yok. Oyun oynayarak başla!
            </p>
          ) : (
            <div className="flex items-end gap-3 h-40 pt-4">
              {recentDays.map((d) => {
                const h = Math.max(
                  12,
                  Math.round((d.words_practiced / maxWords) * 100)
                );
                return (
                  <div
                    key={d.progress_date}
                    className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end"
                  >
                    <span className="text-xs font-extrabold text-[#202020]">
                      {d.words_practiced}
                    </span>
                    <div
                      className="w-full max-w-10 rounded-t-xl bg-gradient-to-t from-[#202020] to-[#202020]"
                      style={{ height: `${h}%` }}
                    />
                    <span className="text-[10px] font-bold text-slate-400">
                      {d.progress_date.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white rounded-3xl p-6 border border-[#DDD7C8] shadow-sm space-y-4">
          <h2 className="font-black text-slate-900">En Çok Zorlanılanlar</h2>
          {hardest.length === 0 ? (
            <p className="text-sm text-slate-400 font-semibold">
              Harika! Şu an zorlandığın kelime yok.
            </p>
          ) : (
            <div className="space-y-2">
              {hardest.map((h) => {
                const w = Array.isArray(h.words) ? h.words[0] : h.words;
                return (
                  <div
                    key={h.word_id}
                    className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-rose-50/60"
                  >
                    <div>
                      <span className="font-extrabold text-slate-900">
                        {w?.english}
                      </span>{" "}
                      <span className="text-xs text-slate-500 font-semibold">
                        — {w?.turkish}
                      </span>
                    </div>
                    <span className="text-xs font-extrabold text-rose-600">
                      {h.wrong_count} yanlış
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
