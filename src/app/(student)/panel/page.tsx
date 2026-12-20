import Link from "next/link";
import { ArrowUpRight, Target, Trophy, Flame, ChevronRight } from "lucide-react";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { GameCover, HeroWorld, type GameCoverKind } from "@/components/art/YamanVisuals";

const GAMES = [
  { slug: "listen_find", title: "Dinle & Bul", category: "Dinleme", mark: "01", kind: "listen" as GameCoverKind },
  { slug: "word_hunt", title: "Kelime Avı", category: "Keşfet", mark: "02", kind: "hunt" as GameCoverKind },
  { slug: "quick_fill", title: "Hızlı Doldur", category: "Hız", mark: "03", kind: "speed" as GameCoverKind },
  { slug: "matching", title: "Eşleştirme", category: "Bağlantı", mark: "04", kind: "matching" as GameCoverKind },
];

export default async function StudentHomePage() {
  const session = await getStudentSession();
  let goal = 5;
  let practiced = 3;
  let classScores = [
    { id: "5a", name: "5-A", label: "A Şubesi", points: 12450 },
    { id: "5b", name: "5-B", label: "B Şubesi", points: 12320 },
  ];
  let top3 = [
    { id: "1", first_name: "Aylin", last_name: "Kaya", total_points: 9850 },
    { id: "2", first_name: "Efe", last_name: "Yılmaz", total_points: 9230 },
    { id: "3", first_name: "Deniz", last_name: "Arslan", total_points: 8910 },
  ];

  if (session) {
    const admin = createSupabaseAdminClient();
    const today = new Date().toISOString().slice(0, 10);
    const [{ data: student }, { data: daily }, { data: classes }, { data: allStudents }] =
      await Promise.all([
        admin.from("students").select("daily_word_goal").eq("id", session.studentId).single(),
        admin.from("daily_progress").select("words_practiced").eq("student_id", session.studentId).eq("progress_date", today).maybeSingle(),
        admin.from("classes").select("id, name, label").eq("school_id", session.schoolId).order("name", { ascending: true }),
        admin.from("students").select("id, first_name, last_name, class_id, total_points").eq("school_id", session.schoolId).order("total_points", { ascending: false }),
      ]);
    goal = student?.daily_word_goal ?? 5;
    practiced = daily?.words_practiced ?? 0;
    if (classes?.length) {
      classScores = classes.map((c) => ({
        id: c.id,
        name: c.name,
        label: c.label ?? "",
        points: (allStudents ?? []).filter((s) => s.class_id === c.id).reduce((sum, s) => sum + s.total_points, 0),
      }));
    }
    if (allStudents?.length) top3 = allStudents.slice(0, 3);
  }

  return (
    <div className="mx-auto max-w-[1380px] px-5 py-6 sm:px-8 lg:px-10">
      <section className="grid overflow-hidden border border-[#202020] bg-[#FF7139] lg:grid-cols-[1.55fr_0.45fr]">
        <div className="relative px-6 py-8 sm:px-10 sm:py-10">
          <div className="absolute right-[-70px] top-[-90px] h-52 w-52 rounded-full border-[26px] border-[#F6F3EA]/25" />
          <div className="relative max-w-[690px]">
            <div className="mb-5 inline-flex items-center gap-2 border border-[#202020]/25 bg-[#F6F3EA] px-3 py-1.5 text-[11px] font-black uppercase tracking-[0.14em]">
              <span className="h-2 w-2 rounded-full bg-[#C5EF54] ring-2 ring-[#202020]" />
              Günün Kulüp Oturumu
            </div>
            <h1 className="font-display text-[clamp(42px,6vw,82px)] font-black leading-[0.86] tracking-[-0.065em] text-[#202020]">
              İNGİLİZCEYİ
              <span className="mt-2 block text-[#F6F3EA]">OYUNA ÇEVİR.</span>
            </h1>
            <p className="mt-5 max-w-[520px] text-[15px] font-bold leading-relaxed text-[#202020]/80 sm:text-[17px]">
              Bugün kelimeleri keşfet, serini koru ve sınıfının puanına katkı yap.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/oyunlar" className="inline-flex min-h-[52px] items-center gap-3 bg-[#202020] px-5 text-[14px] font-black text-[#F6F3EA] transition hover:-translate-y-0.5">
                Oyun Kütüphanesi <ArrowUpRight className="h-5 w-5" />
              </Link>
              <Link href="/sozluk" className="inline-flex min-h-[52px] items-center border border-[#202020] px-5 text-[14px] font-black transition hover:bg-[#F6F3EA]">
                Kelimelere Git
              </Link>
            </div>
          </div>
        </div>

        <div className="relative min-h-[220px] overflow-hidden border-t border-[#202020] bg-[#202020] lg:border-l lg:border-t-0">
          <div className="absolute inset-0 p-3">
            <HeroWorld className="h-full w-full object-contain" />
          </div>
          <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between rounded-[10px] border border-white/15 bg-[#202020]/92 p-3 text-[#F6F3EA] backdrop-blur">
            <div>
              <div className="text-[10px] font-black uppercase tracking-[0.14em] text-[#C5EF54]">Günlük hedef</div>
              <div className="mt-1 text-[12px] font-black">{practiced}/{goal} kelime</div>
            </div>
            <Flame className="h-7 w-7 text-[#FF7139]" fill="currentColor" />
          </div>
        </div>
      </section>

      <section className="mt-8">
        <div className="mb-4 flex items-end justify-between">
          <div>
            <div className="text-[11px] font-black uppercase tracking-[0.14em] text-[#FF7139]">Oyun Kütüphanesi</div>
            <h2 className="mt-1 font-display text-[30px] font-black tracking-[-0.04em]">Sonra ne oynayalım?</h2>
          </div>
          <Link href="/oyunlar" className="hidden items-center gap-2 text-[13px] font-black sm:flex">
            Tümünü aç <ChevronRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {GAMES.map((game, index) => (
            <Link key={game.slug} href={`/oyunlar/${game.slug}`} className={`group border border-[#202020] transition hover:-translate-y-1 ${
              index === 0 ? "bg-[#C5EF54]" : index === 1 ? "bg-[#FFFDF7]" : index === 2 ? "bg-[#202020] text-[#F6F3EA]" : "bg-[#FF7139]"
            }`}>
              <div className="flex h-44 items-end justify-between overflow-hidden p-4">
                <div className="self-start text-[12px] font-black">/{game.mark}</div>
                <GameCover
                  kind={game.kind}
                  title={game.title}
                  className="h-36 w-full object-contain transition duration-300 group-hover:scale-[1.03]"
                />
              </div>
              <div className={`flex min-h-[82px] items-center justify-between border-t px-4 ${index === 2 ? "border-white/15" : "border-[#202020]"}`}>
                <div>
                  <div className="text-[11px] font-black uppercase tracking-[0.12em] opacity-60">{game.category}</div>
                  <div className="mt-1 font-display text-[19px] font-black">{game.title}</div>
                </div>
                <ArrowUpRight className="h-5 w-5 transition group-hover:translate-x-1 group-hover:-translate-y-1" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-8 grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="border border-[#202020] bg-[#FFFDF7] p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Target className="h-5 w-5 text-[#FF7139]" />
              <h2 className="font-display text-[20px] font-black">Günlük Görevler</h2>
            </div>
            <div className="text-[12px] font-black">{practiced}/{goal}</div>
          </div>
          <div className="mt-5 space-y-3">
            {[
              ["Kelime çalışması", `${Math.min(practiced, goal)} / ${goal} kelime`, practiced >= goal],
              ["Bir oyun tamamla", "0 / 1 oyun", false],
              ["Tekrar kartı aç", "3 / 5 kart", false],
            ].map(([label, count, done]) => (
              <div key={String(label)} className="grid grid-cols-[22px_1fr_auto] items-center gap-3 border-b border-[#DDD7C8] pb-3">
                <div className={`flex h-5 w-5 items-center justify-center border ${done ? "border-[#202020] bg-[#C5EF54]" : "border-[#C6BFAF]"}`}>
                  {done && <span className="h-2 w-2 bg-[#202020]" />}
                </div>
                <div className="text-[13px] font-black">{label}</div>
                <div className="text-[11px] font-bold text-[#68665F]">{count}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="border border-[#202020] bg-[#202020] p-5 text-[#F6F3EA] sm:p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-[#C5EF54]" />
              <h2 className="font-display text-[20px] font-black">Haftalık Yarış</h2>
            </div>
            <Link href="/skor-tablosu" className="text-[12px] font-black text-[#C5EF54]">Sıralama</Link>
          </div>

          <div className="mt-5 grid gap-2">
            {top3.map((student, index) => (
              <div key={student.id} className={`grid grid-cols-[34px_1fr_auto] items-center border px-3 py-3 ${
                index === 0 ? "border-[#C5EF54] bg-[#C5EF54] text-[#202020]" : "border-white/10 bg-white/[0.04]"
              }`}>
                <div className="font-display text-[18px] font-black">0{index + 1}</div>
                <div className="text-[13px] font-black">{student.first_name} {student.last_name}</div>
                <div className="text-[12px] font-black">{student.total_points.toLocaleString("tr-TR")} P</div>
              </div>
            ))}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2">
            {classScores.map((item) => (
              <div key={item.id} className="border border-white/10 p-3">
                <div className="text-[11px] font-black text-[#C5EF54]">{item.name}</div>
                <div className="mt-1 text-[16px] font-black">{item.points.toLocaleString("tr-TR")} P</div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
