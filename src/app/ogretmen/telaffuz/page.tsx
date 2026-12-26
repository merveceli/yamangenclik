import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Mic } from "lucide-react";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { loadTeacherPronunciationPack } from "@/lib/pronunciation-pack";
import TeacherPronunciationManager from "@/components/TeacherPronunciationManager";

export const dynamic = "force-dynamic";

export default async function TeacherPronunciationPage() {
  const teacher = await getTeacherSession();
  if (!teacher) {
    redirect("/ogretmen/giris");
  }

  const pack = await loadTeacherPronunciationPack(teacher.school_id);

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
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
              }}
            >
              <Mic size={20} />
              Telaffuz Testi Kelimeleri
            </h1>
          </div>
        </div>
      </header>

      <div style={{ maxWidth: "1180px", margin: "0 auto", padding: "24px 20px 56px" }}>
        <TeacherPronunciationManager initialWords={pack.words} />
      </div>
    </main>
  );
}
