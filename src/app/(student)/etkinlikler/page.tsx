import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
} from "lucide-react";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { isArcadePackDescription } from "@/lib/games/arcade-packs";
import { isPronunciationPackDescription } from "@/lib/pronunciation-pack";

export const dynamic = "force-dynamic";

const TYPE_LABEL: Record<string, string> = {
  study: "Kelime Çalışması",
  game: "Oyun Etkinliği",
  homework: "Ev Ödevi",
  exam: "Çoktan Seçmeli",
};

function formatDueTr(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul",
    day: "numeric",
    month: "long",
  }).format(d);
}

export default async function StudentActivitiesPage() {
  const session = await getStudentSession();
  if (!session) {
    redirect("/");
  }

  const admin = createSupabaseAdminClient();
  const [{ data: activities }, { data: submissions }] = await Promise.all([
    admin
      .from("activities")
      .select(
        "id, title, description, type, target_class_ids, question_count, due_date"
      )
      .eq("school_id", session.schoolId)
      .eq("is_published", true)
      .order("created_at", { ascending: false }),
    admin
      .from("activity_submissions")
      .select("activity_id, score")
      .eq("student_id", session.studentId),
  ]);

  const subMap = new Map(
    (submissions ?? []).map((s) => [s.activity_id, s.score])
  );

  const visible = (activities ?? []).filter(
    (a) =>
      !isArcadePackDescription(a.description) &&
      !isPronunciationPackDescription(a.description) &&
      (a.target_class_ids.length === 0 ||
        a.target_class_ids.includes(session.classId))
  );

  return (
    <div
      style={{
        maxWidth: "1200px",
        margin: "0 auto",
        padding: "28px 20px 48px",
        display: "flex",
        flexDirection: "column",
        gap: "22px",
      }}
    >
      <div>
        <h1
          style={{
            margin: 0,
            fontSize: "28px",
            fontWeight: 900,
            color: "#202020",
            letterSpacing: "-0.025em",
          }}
        >
          Ödevlerim &amp; Sınavlar
        </h1>
        <p
          style={{
            margin: "6px 0 0",
            fontSize: "14px",
            fontWeight: 600,
            color: "#5c5c5c",
          }}
        >
          Hasan Hoca&apos;nın sınıfına atadığı tüm ödevler burada listelenir.
        </p>
      </div>

      {visible.length === 0 ? (
        <div
          style={{
            background: "#FCFBF7",
            borderRadius: "18px",
            padding: "46px 24px",
            textAlign: "center",
            border: "2px dashed #d5cebd",
            color: "#5c5c5c",
            fontWeight: 700,
          }}
        >
          Şu an atanmış bir ödev veya sınav bulunmuyor.
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
            gap: "16px",
          }}
        >
          {visible.map((act) => {
            const score = subMap.get(act.id);
            const done = score !== undefined;
            return (
              <article
                key={act.id}
                style={{
                  background: done ? "#FFFFFF" : "#FCFBF7",
                  borderRadius: "18px",
                  padding: "20px",
                  border: done ? "1px solid #ddd7c8" : "2px solid #202020",
                  boxShadow: "0 8px 22px rgba(32, 32, 32, 0.05)",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: "14px",
                }}
              >
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "8px",
                      flexWrap: "wrap",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      {!done && (
                        <span
                          style={{
                            padding: "3px 9px",
                            borderRadius: "999px",
                            background: "#FF7139",
                            color: "#202020",
                            fontSize: "10.5px",
                            fontWeight: 900,
                            textTransform: "uppercase",
                          }}
                        >
                          Yeni
                        </span>
                      )}
                      <span
                        style={{
                          padding: "3px 10px",
                          borderRadius: "999px",
                          background: "#202020",
                          color: "#C5EF54",
                          fontSize: "11px",
                          fontWeight: 800,
                        }}
                      >
                        {TYPE_LABEL[act.type] ?? act.type}
                      </span>
                    </div>

                    <span
                      style={{
                        fontSize: "12px",
                        fontWeight: 700,
                        color: "#5c5c5c",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                      }}
                    >
                      <Clock size={14} />
                      {act.question_count} Soru
                    </span>
                  </div>

                  <h2
                    style={{
                      margin: 0,
                      fontSize: "18px",
                      fontWeight: 900,
                      color: "#202020",
                    }}
                  >
                    {act.title}
                  </h2>

                  {act.description && (
                    <p
                      style={{
                        margin: 0,
                        fontSize: "13px",
                        fontWeight: 600,
                        color: "#5c5c5c",
                        lineHeight: 1.4,
                      }}
                    >
                      {act.description}
                    </p>
                  )}

                  {act.due_date && (
                    <div
                      style={{
                        fontSize: "12px",
                        fontWeight: 800,
                        color: done ? "#78716c" : "#9a3412",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                      }}
                    >
                      <Calendar size={13} />
                      Son teslim: {formatDueTr(act.due_date)}
                    </div>
                  )}
                </div>

                {done ? (
                  <div
                    style={{
                      paddingTop: "10px",
                      borderTop: "1px solid #ece7da",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      fontSize: "13.5px",
                      fontWeight: 900,
                      color: "#166534",
                    }}
                  >
                    <CheckCircle2 size={16} />
                    Tamamlandı · Puan: {score}/100
                  </div>
                ) : (
                  <Link
                    href={`/etkinlikler/${act.id}`}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "8px",
                      width: "100%",
                      padding: "12px 16px",
                      borderRadius: "12px",
                      background: "#C5EF54",
                      border: "2px solid #202020",
                      color: "#202020",
                      fontWeight: 900,
                      fontSize: "14px",
                      textDecoration: "none",
                      boxSizing: "border-box",
                    }}
                  >
                    <ClipboardCheck size={16} />
                    Başla
                    <ArrowRight size={16} />
                  </Link>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
