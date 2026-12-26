import { NextResponse } from "next/server";
import { getStudentSession } from "@/lib/auth/student-session";
import { getActiveLiveCompetitionForSchool } from "@/lib/live-competition";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json({ activeSession: null }, { status: 401 });
  }

  const activeSession = await getActiveLiveCompetitionForSchool(session.schoolId);
  return NextResponse.json({ activeSession });
}
