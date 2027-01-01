import { NextResponse } from "next/server";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function GET() {
  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  const [unitsRes, subsRes, wordsRes] = await Promise.all([
    admin
      .from("units")
      .select("id, title, description, order_index")
      .eq("school_id", session.schoolId)
      .order("order_index", { ascending: true }),
    admin
      .from("unit_subsections")
      .select("id, unit_id, code, title, order_index, is_published")
      .eq("school_id", session.schoolId)
      .eq("is_published", true)
      .order("order_index", { ascending: true }),
    admin
      .from("words")
      .select("id, subsection_id")
      .eq("school_id", session.schoolId)
      .eq("status", "approved")
      .not("subsection_id", "is", null),
  ]);

  if (subsRes.error) {
    return NextResponse.json(
      { error: subsRes.error.message, units: [] },
      { status: 500 }
    );
  }

  const countBySub = new Map<string, number>();
  for (const w of wordsRes.data ?? []) {
    if (w.subsection_id) {
      countBySub.set(w.subsection_id, (countBySub.get(w.subsection_id) ?? 0) + 1);
    }
  }

  const publishedSubs = (subsRes.data ?? []).map((s) => ({
    id: s.id,
    unitId: s.unit_id,
    code: s.code,
    title: s.title,
    orderIndex: s.order_index,
    wordCount: countBySub.get(s.id) ?? 0,
  }));

  // Only show units that actually have at least 1 published subsection
  const units = (unitsRes.data ?? [])
    .map((u) => {
      const subs = publishedSubs.filter((s) => s.unitId === u.id);
      return {
        id: u.id,
        title: u.title,
        description: u.description,
        orderIndex: u.order_index,
        subsections: subs,
      };
    })
    .filter((u) => u.subsections.length > 0);

  return NextResponse.json({ units });
}
