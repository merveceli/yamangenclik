import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, BarChart3 } from "lucide-react";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import TeacherActivitiesManager from "@/components/TeacherActivitiesManager";
import { isPronunciationPackDescription } from "@/lib/pronunciation-pack";

export const dynamic = "force-dynamic";

export default async function TeacherActivitiesPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string; classId?: string }>;
}) {
  const teacher = await getTeacherSession();
  if (!teacher) redirect("/ogretmen/giris");
  const params = await searchParams;
  const initialTopic =
    typeof params?.topic === "string" ? params.topic.trim().slice(0, 120) : "";
  const initialClassId =
    typeof params?.classId === "string" ? params.classId.trim() : "";

  const supabase = await createSupabaseServerClient();
  const [
    { data: classes },
    { data: units },
    { data: activities },
    { data: students },
    { count: approvedWordCount },
  ] = await Promise.all([
    supabase
      .from("classes")
      .select("id, name, label")
      .eq("school_id", teacher.school_id)
      .order("name", { ascending: true }),
    supabase
      .from("units")
      .select("id, title")
      .eq("school_id", teacher.school_id)
      .order("order_index", { ascending: true }),
    supabase
      .from("activities")
      .select(
        "id, title, description, type, target_class_ids, question_count, due_date, is_published, created_at, activity_submissions(id, score, correct_count, wrong_count, student_id, completed_at, students(first_name, last_name, class_id, school_number))"
      )
      .eq("school_id", teacher.school_id)
      .order("created_at", { ascending: false }),
    supabase
      .from("students")
      .select(
        "id, class_id, first_name, last_name, school_number, class_name, gender, is_active"
      )
      .eq("school_id", teacher.school_id)
      .eq("is_active", true)
      .order("first_name", { ascending: true }),
    supabase
      .from("words")
      .select("id", { count: "exact", head: true })
      .eq("school_id", teacher.school_id)
      .eq("status", "approved"),
  ]);

  return (
    <main style={{ minHeight: "100vh", background: "var(--yg-cream, #F6F3EA)" }}>
      <header
        style={{
          background: "#FCFBF7",
          borderBottom: "1.5px solid rgba(32, 32, 32, 0.14)",
          padding: "16px 24px",
        }}
      >
        <div
          style={{
            maxWidth: "1180px",
            margin: "0 auto",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "16px",
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <Link
              href="/ogretmen"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                fontSize: "14px",
                fontWeight: 800,
                color: "#5c5c5c",
                textDecoration: "none",
              }}
            >
              <ArrowLeft size={16} />
              Panele Dön
            </Link>
            <h1
              style={{
                fontSize: "21px",
                fontWeight: 900,
                color: "#202020",
                margin: 0,
                letterSpacing: "-0.02em",
              }}
            >
              Ödev Oluşturma &amp; Takip
            </h1>
          </div>
          <Link
            href="/ogretmen/raporlar"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "9px 14px",
              borderRadius: "10px",
              background: "#202020",
              color: "#C5EF54",
              fontSize: "12.5px",
              fontWeight: 800,
              textDecoration: "none",
            }}
          >
            <BarChart3 size={15} />
            Sınıf Raporları
          </Link>
        </div>
      </header>

      <div style={{ maxWidth: "1180px", margin: "0 auto", padding: "26px 20px 56px" }}>
        <TeacherActivitiesManager
          classes={classes ?? []}
          units={units ?? []}
          initialActivities={
            (activities ?? []).filter(
              (a) => !isPronunciationPackDescription(a.description)
            ) as never[]
          }
          students={students ?? []}
          approvedWordCount={approvedWordCount ?? 0}
          initialTopic={initialTopic}
          initialClassId={initialClassId}
        />
      </div>
    </main>
  );
}
