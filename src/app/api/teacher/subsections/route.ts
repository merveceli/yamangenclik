import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const unitId = request.nextUrl.searchParams.get("unitId");
  const supabase = await createSupabaseServerClient();

  const [unitsRes, subsRes, wordsRes] = await Promise.all([
    supabase
      .from("units")
      .select("id, title, description, order_index, grade_level")
      .eq("school_id", teacher.school_id)
      .order("order_index", { ascending: true })
      .order("created_at", { ascending: true }),
    (() => {
      let q = supabase
        .from("unit_subsections")
        .select("id, unit_id, code, title, order_index, is_published, created_at, updated_at")
        .eq("school_id", teacher.school_id)
        .order("order_index", { ascending: true });
      if (unitId) q = q.eq("unit_id", unitId);
      return q;
    })(),
    supabase
      .from("words")
      .select("id, unit_id, subsection_id, status")
      .eq("school_id", teacher.school_id),
  ]);

  if (unitsRes.error) {
    return NextResponse.json({ error: unitsRes.error.message }, { status: 500 });
  }
  if (subsRes.error) {
    return NextResponse.json(
      {
        error: subsRes.error.message,
        migrationHint:
          "unit_subsections tablosu bulunamadıysa supabase/migrations/20270101_unit_subsections_and_mixed_quizzes.sql dosyasını Supabase SQL Editor'de çalıştırın.",
      },
      { status: 500 }
    );
  }

  const approvedBySub = new Map<string, number>();
  const totalBySub = new Map<string, number>();
  const approvedByUnit = new Map<string, number>();

  for (const w of wordsRes.data ?? []) {
    if (w.unit_id && w.status === "approved") {
      approvedByUnit.set(w.unit_id, (approvedByUnit.get(w.unit_id) ?? 0) + 1);
    }
    if (w.subsection_id) {
      totalBySub.set(w.subsection_id, (totalBySub.get(w.subsection_id) ?? 0) + 1);
      if (w.status === "approved") {
        approvedBySub.set(
          w.subsection_id,
          (approvedBySub.get(w.subsection_id) ?? 0) + 1
        );
      }
    }
  }

  const subsections = (subsRes.data ?? []).map((s) => ({
    ...s,
    wordCount: totalBySub.get(s.id) ?? 0,
    publishedWordCount: approvedBySub.get(s.id) ?? 0,
  }));

  const units = (unitsRes.data ?? []).map((u) => ({
    ...u,
    approvedWordCount: approvedByUnit.get(u.id) ?? 0,
    subsections: subsections.filter((s) => s.unit_id === u.id),
  }));

  return NextResponse.json({ units, subsections });
}

export async function POST(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  let body: {
    unitId?: string;
    code?: string;
    title?: string;
    orderIndex?: number;
    isPublished?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const unitId = body.unitId?.trim();
  const code = body.code?.trim().slice(0, 16);
  if (!unitId || !code) {
    return NextResponse.json(
      { error: "Ünite ve alt bölüm kodu (ör: 1A) zorunludur." },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();

  // Verify unit belongs to teacher's school
  const { data: unit } = await supabase
    .from("units")
    .select("id")
    .eq("id", unitId)
    .eq("school_id", teacher.school_id)
    .maybeSingle();

  if (!unit) {
    return NextResponse.json({ error: "Ünite bulunamadı." }, { status: 404 });
  }

  const { data: existing } = await supabase
    .from("unit_subsections")
    .select("id, code, order_index")
    .eq("unit_id", unitId)
    .order("order_index", { ascending: true });

  const existingList = existing ?? [];
  if (existingList.length >= 5) {
    return NextResponse.json(
      { error: "Bir ünitede en fazla 5 alt bölüm oluşturulabilir." },
      { status: 400 }
    );
  }

  if (existingList.some((s) => s.code.toLowerCase() === code.toLowerCase())) {
    return NextResponse.json(
      { error: `"${code}" alt bölümü bu ünitede zaten mevcut.` },
      { status: 409 }
    );
  }

  const usedSlots = new Set(existingList.map((s) => s.order_index));
  let orderIndex = Number(body.orderIndex ?? 0);
  if (orderIndex < 1 || orderIndex > 5 || usedSlots.has(orderIndex)) {
    orderIndex = [1, 2, 3, 4, 5].find((slot) => !usedSlots.has(slot)) ?? 1;
  }

  const { data, error } = await supabase
    .from("unit_subsections")
    .insert({
      school_id: teacher.school_id,
      unit_id: unitId,
      code,
      title: body.title?.trim() || null,
      order_index: orderIndex,
      is_published: Boolean(body.isPublished),
      created_by: teacher.id,
    })
    .select("id, unit_id, code, title, order_index, is_published, created_at, updated_at")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    subsection: { ...data, wordCount: 0, publishedWordCount: 0 },
  });
}

export async function PATCH(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  let body: {
    id?: string;
    code?: string;
    title?: string | null;
    isPublished?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  if (!body.id) {
    return NextResponse.json({ error: "Alt bölüm ID gerekli." }, { status: 400 });
  }

  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (body.code !== undefined) updates.code = body.code.trim().slice(0, 16);
  if (body.title !== undefined) updates.title = body.title?.trim() || null;
  if (typeof body.isPublished === "boolean") updates.is_published = body.isPublished;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("unit_subsections")
    .update(updates)
    .eq("id", body.id)
    .eq("school_id", teacher.school_id)
    .select("id, unit_id, code, title, order_index, is_published, created_at, updated_at")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Keep words in this subsection in sync when toggling publish/unpublish
  if (typeof body.isPublished === "boolean") {
    await supabase
      .from("words")
      .update({
        status: body.isPublished ? "approved" : "draft",
        approved_by: body.isPublished ? teacher.id : null,
      })
      .eq("school_id", teacher.school_id)
      .eq("subsection_id", body.id);
  }

  return NextResponse.json({ ok: true, subsection: data });
}

export async function DELETE(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const id = request.nextUrl.searchParams.get("id");
  const deleteWords = request.nextUrl.searchParams.get("deleteWords") === "1";
  if (!id) {
    return NextResponse.json({ error: "Alt bölüm ID gerekli." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  if (deleteWords) {
    await supabase
      .from("words")
      .delete()
      .eq("school_id", teacher.school_id)
      .eq("subsection_id", id);
  }

  const { error } = await supabase
    .from("unit_subsections")
    .delete()
    .eq("id", id)
    .eq("school_id", teacher.school_id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
