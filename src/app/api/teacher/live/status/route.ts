import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  generateLiveJoinCode,
  getActiveLiveCompetitionForSchool,
} from "@/lib/live-competition";

export async function GET() {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const activeSession = await getActiveLiveCompetitionForSchool(teacher.school_id);
  return NextResponse.json({ activeSession });
}

export async function POST(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  let body: {
    title?: string;
    unitTitle?: string | null;
    teamNames?: string[];
  } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    body = {};
  }

  const admin = createSupabaseAdminClient();
  const nowIso = new Date().toISOString();
  const joinCode = generateLiveJoinCode();
  const title = body.title?.trim() || "Canlı Sınıf Yarışması";
  const unitTitle = body.unitTitle?.trim() || null;
  const teamNames = Array.isArray(body.teamNames)
    ? body.teamNames.map((t) => String(t).trim()).filter(Boolean).slice(0, 6)
    : [];

  // Close any previously active live competitions for this school first
  const { error: closeErr } = await admin
    .from("live_sessions")
    .update({ is_active: false, status: "finished", ended_at: nowIso })
    .eq("school_id", teacher.school_id)
    .or("is_active.eq.true,status.eq.active");

  if (closeErr) {
    await admin
      .from("live_sessions")
      .update({ status: "finished" })
      .eq("school_id", teacher.school_id)
      .eq("status", "active");
  }

  // Insert the new active live session with is_active = true
  const { data: inserted, error: insertErr } = await admin
    .from("live_sessions")
    .insert({
      school_id: teacher.school_id,
      teacher_id: teacher.id,
      join_code: joinCode,
      status: "active",
      is_active: true,
      title,
      unit_title: unitTitle,
      team_names: teamNames,
      question_started_at: nowIso,
    })
    .select("id, school_id, join_code, title, unit_title, team_names, status, is_active, created_at")
    .single();

  if (!insertErr && inserted) {
    return NextResponse.json({
      ok: true,
      session: {
        id: inserted.id,
        schoolId: inserted.school_id,
        joinCode: inserted.join_code,
        title: inserted.title ?? title,
        unitTitle: inserted.unit_title ?? unitTitle,
        teamNames: Array.isArray(inserted.team_names) ? inserted.team_names : teamNames,
        status: inserted.status,
        isActive: true,
        createdAt: inserted.created_at,
      },
    });
  }

  // Fallback insert if migration columns (`is_active`, `title`, etc.) have not been applied yet
  const { data: fbRow, error: fbErr } = await admin
    .from("live_sessions")
    .insert({
      school_id: teacher.school_id,
      teacher_id: teacher.id,
      join_code: joinCode,
      status: "active",
      question_started_at: nowIso,
    })
    .select("id, school_id, join_code, status, created_at")
    .single();

  if (fbErr || !fbRow) {
    return NextResponse.json(
      { error: fbErr?.message ?? insertErr?.message ?? "Canlı yarışma durumu kaydedilemedi." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    session: {
      id: fbRow.id,
      schoolId: fbRow.school_id,
      joinCode: fbRow.join_code,
      title,
      unitTitle,
      teamNames,
      status: fbRow.status,
      isActive: true,
      createdAt: fbRow.created_at,
    },
  });
}

export async function PATCH(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  let body: { sessionId?: string; isActive?: boolean } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    body = {};
  }

  const nextActive = Boolean(body.isActive);
  const admin = createSupabaseAdminClient();
  const nowIso = new Date().toISOString();

  const updateFull = admin
    .from("live_sessions")
    .update({
      is_active: nextActive,
      status: nextActive ? "active" : "finished",
      ...(nextActive ? {} : { ended_at: nowIso }),
    })
    .eq("school_id", teacher.school_id);

  const { error } = body.sessionId
    ? await updateFull.eq("id", body.sessionId)
    : await updateFull.or("is_active.eq.true,status.eq.active");

  if (error) {
    const updateFallback = admin
      .from("live_sessions")
      .update({ status: nextActive ? "active" : "finished" })
      .eq("school_id", teacher.school_id);

    const { error: fbErr } = body.sessionId
      ? await updateFallback.eq("id", body.sessionId)
      : await updateFallback.eq("status", "active");

    if (fbErr) {
      return NextResponse.json({ error: fbErr.message }, { status: 500 });
    }
  }

  return NextResponse.json({ ok: true, isActive: nextActive });
}
