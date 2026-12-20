import { Trophy, Users, Crown } from "lucide-react";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export default async function LeaderboardPage() {
  const session = await getStudentSession();

  let classes: Array<{ id: string; name: string; label: string | null }> = [
    { id: "5a", name: "5-A", label: "5. Sınıf A Şubesi" },
    { id: "5b", name: "5-B", label: "5. Sınıf B Şubesi" },
  ];
  let students: Array<{
    id: string;
    class_id: string;
    first_name: string;
    last_name: string;
    total_points: number;
    stars: number;
  }> = [
    { id: "demo-1", class_id: "5a", first_name: "Elif", last_name: "Kaya", total_points: 680, stars: 19 },
    { id: "demo-2", class_id: "5b", first_name: "Kerem", last_name: "Yılmaz", total_points: 610, stars: 17 },
    { id: "demo-3", class_id: "5a", first_name: "Zeynep", last_name: "Demir", total_points: 560, stars: 15 },
    { id: "demo-me", class_id: "5a", first_name: "Aylin", last_name: "Örnek", total_points: 520, stars: 14 },
    { id: "demo-5", class_id: "5b", first_name: "Mert", last_name: "Arslan", total_points: 470, stars: 12 },
  ];

  if (session) {
    const admin = createSupabaseAdminClient();
    const [{ data: dbClasses }, { data: dbStudents }] = await Promise.all([
      admin
        .from("classes")
        .select("id, name, label")
        .eq("school_id", session.schoolId)
        .order("name", { ascending: true }),
      admin
        .from("students")
        .select("id, class_id, first_name, last_name, total_points, stars")
        .eq("school_id", session.schoolId)
        .eq("is_active", true)
        .order("total_points", { ascending: false }),
    ]);
    classes = dbClasses ?? [];
    students = dbStudents ?? [];
  }

  const classMap = new Map(classes.map((c) => [c.id, c.name]));

  const classStats = classes.map((cls) => {
    const members = students.filter((s) => s.class_id === cls.id);
    const total = members.reduce((sum, s) => sum + s.total_points, 0);
    const avg = members.length > 0 ? Math.round(total / members.length) : 0;
    return { id: cls.id, name: cls.name, count: members.length, total, avg };
  });
  const activeStudentId = session?.studentId ?? "demo-me";
  const myIndex = students.findIndex(
    (student) => student.id === activeStudentId
  );
  const me = myIndex >= 0 ? students[myIndex] : null;
  const studentAhead = myIndex > 0 ? students[myIndex - 1] : null;
  const pointsToNextRank = me && studentAhead
    ? Math.max(1, studentAhead.total_points - me.total_points + 1)
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900">
          Sınıflar Arası Skor Tablosu
        </h1>
        <p className="text-sm text-slate-500 font-semibold">
          5-A ve 5-B rekabeti ile okul genelindeki sıralama!
        </p>
      </div>

      {/* 5-A vs 5-B */}
      <div className="grid sm:grid-cols-2 gap-5">
        {classStats.map((c, idx) => (
          <div
            key={c.id}
            className={`rounded-[14px] p-6 text-[#202020] shadow-[7px_7px_0_rgba(32,32,32,0.12)] border border-[#202020] flex items-center justify-between ${
              idx === 0
                ? "bg-[#C5EF54]"
                : "bg-[#FF7139]"
            }`}
          >
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white/20 text-xs font-extrabold mb-2">
                <Users className="w-3.5 h-3.5" />
                {c.name}
              </div>
              <div className="text-3xl font-black">{c.total} Puan</div>
              <div className="text-xs text-white/85 font-bold mt-1">
                {c.count} öğrenci · Ortalama {c.avg} puan
              </div>
            </div>
            <Crown className="w-12 h-12 text-amber-300 opacity-90" />
          </div>
        ))}
      </div>

      {/* Individual Leaderboard */}
      <div className="bg-white rounded-3xl border border-[#DDD7C8] shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2 font-black text-slate-900">
          <Trophy className="w-5 h-5 text-amber-500" />
          Bireysel Sıralama
        </div>
        {me && (
          <div className="mx-5 mt-5 rounded-2xl border border-[#DDD7C8] bg-[#FFFDF7] p-4">
            <div className="font-black text-[#202020]">
              Senin sıran: {myIndex + 1}. / {(students ?? []).length}
            </div>
            <p className="mt-1 text-sm font-semibold text-[#202020]">
              {studentAhead
                ? `Bir üst sıraya çıkmak için ${pointsToNextRank} puan daha kazanabilirsin.`
                : "Tebrikler! Şu anda listenin en üstündesin."}
            </p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#FFFDF7]">
              <div
                className="h-full rounded-full bg-[#FFFDF7] transition-all"
                style={{
                  width: studentAhead
                    ? `${Math.max(8, Math.min(100, (me.total_points / (studentAhead.total_points + 1)) * 100))}%`
                    : "100%",
                }}
              />
            </div>
          </div>
        )}
        <div className="divide-y divide-slate-100">
          {(students ?? []).map((s, idx) => {
            const isMe = s.id === activeStudentId;
            return (
              <div
                key={s.id}
                className={`px-6 py-3.5 flex items-center justify-between ${
                  isMe ? "bg-[#FFFDF7]/70" : ""
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`w-8 h-8 rounded-full font-black text-xs flex items-center justify-center ${
                      idx === 0
                        ? "bg-amber-400 text-slate-900"
                        : idx === 1
                        ? "bg-slate-200 text-slate-800"
                        : idx === 2
                        ? "bg-orange-200 text-orange-900"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <div>
                    <div className="font-extrabold text-sm text-slate-900">
                      {s.first_name} {s.last_name.charAt(0)}.{" "}
                      {isMe && (
                        <span className="text-xs text-[#202020] font-black">
                          (Sen)
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-bold text-slate-400">
                      {classMap.get(s.class_id) ?? ""}
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <div className="font-black text-sm text-[#202020]">
                    {s.total_points} Puan
                  </div>
                  <div className="text-xs font-bold text-amber-600">
                    ⭐ {s.stars}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
