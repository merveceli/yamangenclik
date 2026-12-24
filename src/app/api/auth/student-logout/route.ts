import { NextResponse, type NextRequest } from "next/server";
import {
  STUDENT_COOKIE_NAME,
  verifyStudentSessionToken,
} from "@/lib/auth/student-session";
import {
  createSupabaseAdminClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const mode = request.nextUrl.searchParams.get("mode");
  const isBeacon = mode === "beacon";

  // Attempt to record logout_at in Supabase before clearing the cookie
  const token = request.cookies.get(STUDENT_COOKIE_NAME)?.value;
  if (token && isSupabaseConfigured() && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const session = await verifyStudentSessionToken(token);
    if (session) {
      try {
        const admin = createSupabaseAdminClient();
        const now = new Date().toISOString();

        if (session.sessionId) {
          const { error } = await admin
            .from("student_sessions")
            .update({ logout_at: now })
            .eq("id", session.sessionId)
            .is("logout_at", null);

          if (error) {
            console.error("student_sessions logout update error:", error.message);
          }
        } else {
          // Fallback: close the latest open session for this student
          const { data: openSession } = await admin
            .from("student_sessions")
            .select("id")
            .eq("student_id", session.studentId)
            .is("logout_at", null)
            .order("login_at", { ascending: false })
            .limit(1)
            .maybeSingle();

          if (openSession?.id) {
            await admin
              .from("student_sessions")
              .update({ logout_at: now })
              .eq("id", openSession.id);
          }
        }
      } catch (err) {
        console.error("student_sessions logout exception:", err);
      }
    }
  }

  const response = NextResponse.json({ ok: true });

  // Only clear the login cookie on explicit logout, not on tab-hide/beacon events
  if (!isBeacon) {
    response.cookies.set(STUDENT_COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
  }

  return response;
}
