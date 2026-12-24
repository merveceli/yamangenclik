import { createSupabaseAdminClient } from "@/lib/supabase/server";

export interface PoolNotificationSummary {
  notificationIds: string[];
  teacherName: string;
  totalWordCount: number;
  todayWordCount: number;
  wordIds: string[];
  hasToday: boolean;
  latestCreatedAt: string;
  message: string;
  targetUrl: string;
}

function getIstanbulDateKey(isoOrDate: string | Date): string {
  const date = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/**
 * Formats a teacher display name for notifications (e.g. "Hasan Hoca").
 */
export function formatTeacherDisplayName(fullName?: string | null): string {
  const trimmed = (fullName ?? "").trim();
  if (!trimmed) return "Hasan Hoca";
  if (/hoca|öğretmen/i.test(trimmed)) return trimmed;
  const firstName = trimmed.split(/\s+/)[0];
  return `${firstName} Hoca`;
}

/**
 * Creates a notification record in `public.notifications` when a teacher
 * publishes approved words to the shared vocabulary pool.
 * Uses admin client so notification creation never fails due to missing
 * teacher-side RLS permissions if policies are still being migrated.
 */
export async function createVocabularyNotification(params: {
  schoolId: string;
  teacherId: string;
  teacherName?: string | null;
  wordIds: string[];
  wordCount?: number;
}): Promise<{ ok: boolean; error?: string }> {
  const count = Math.max(0, params.wordCount ?? params.wordIds.length);
  if (count === 0) return { ok: true };

  const teacherName = formatTeacherDisplayName(params.teacherName);
  const title = "Yeni Ortak Kelime Havuzu Güncellemesi";
  const message = `${teacherName} bugün ortak kelime havuzuna ${count} yeni kelime ekledi. Hemen çalış!`;
  const targetUrl = "/sozluk?tab=havuz&yeni=1";

  try {
    const admin = createSupabaseAdminClient();
    const { error } = await admin.from("notifications").insert({
      school_id: params.schoolId,
      teacher_id: params.teacherId,
      teacher_name: teacherName,
      type: "vocabulary_pool",
      title,
      message,
      word_count: count,
      word_ids: params.wordIds,
      target_url: targetUrl,
      is_read: false,
    });

    if (error) {
      console.error("[notifications] insert failed:", error.message);
      return { ok: false, error: error.message };
    }

    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[notifications] unexpected error:", msg);
    return { ok: false, error: msg };
  }
}

/**
 * Returns aggregated unread vocabulary pool notification summary for a student.
 * Returns null if there are no unread notifications (or if the table does not yet exist).
 */
export async function getStudentUnreadPoolNotification(
  schoolId: string,
  studentId: string
): Promise<PoolNotificationSummary | null> {
  try {
    const admin = createSupabaseAdminClient();

    const [{ data: notifications, error: nErr }, { data: reads, error: rErr }] =
      await Promise.all([
        admin
          .from("notifications")
          .select(
            "id, teacher_name, word_count, word_ids, message, target_url, created_at"
          )
          .eq("school_id", schoolId)
          .eq("type", "vocabulary_pool")
          .order("created_at", { ascending: false })
          .limit(30),
        admin
          .from("notification_reads")
          .select("notification_id")
          .eq("student_id", studentId),
      ]);

    if (nErr || rErr || !notifications || notifications.length === 0) {
      return null;
    }

    const readSet = new Set((reads ?? []).map((r) => r.notification_id));
    const unread = notifications.filter((n) => !readSet.has(n.id));
    if (unread.length === 0) {
      return null;
    }

    const todayKey = getIstanbulDateKey(new Date());
    let totalWordCount = 0;
    let todayWordCount = 0;
    const wordIdSet = new Set<string>();

    for (const item of unread) {
      const cnt = Number(item.word_count ?? 0);
      totalWordCount += cnt;
      if (getIstanbulDateKey(item.created_at) === todayKey) {
        todayWordCount += cnt;
      }
      if (Array.isArray(item.word_ids)) {
        for (const wid of item.word_ids) {
          if (typeof wid === "string" && wid) wordIdSet.add(wid);
        }
      }
    }

    const latest = unread[0];
    const teacherName = formatTeacherDisplayName(latest.teacher_name);
    const hasToday = todayWordCount > 0;
    const displayCount = hasToday ? todayWordCount : totalWordCount;
    const message = hasToday
      ? `${teacherName} bugün ortak kelime havuzuna ${displayCount} yeni kelime ekledi. Hemen çalış!`
      : `${teacherName} ortak kelime havuzuna ${displayCount} yeni kelime ekledi. Hemen çalış!`;

    return {
      notificationIds: unread.map((u) => u.id),
      teacherName,
      totalWordCount,
      todayWordCount,
      wordIds: Array.from(wordIdSet),
      hasToday,
      latestCreatedAt: latest.created_at,
      message,
      targetUrl: "/sozluk?tab=havuz&yeni=1",
    };
  } catch {
    return null;
  }
}

/**
 * Marks the given notification IDs as read for a specific student.
 */
export async function markStudentNotificationsRead(
  studentId: string,
  notificationIds: string[]
): Promise<{ ok: boolean; error?: string }> {
  const uniqueIds = Array.from(
    new Set(notificationIds.map((id) => id.trim()).filter(Boolean))
  );
  if (uniqueIds.length === 0) {
    return { ok: true };
  }

  try {
    const admin = createSupabaseAdminClient();
    const rows = uniqueIds.map((notification_id) => ({
      notification_id,
      student_id: studentId,
      read_at: new Date().toISOString(),
    }));

    const { error } = await admin
      .from("notification_reads")
      .upsert(rows, { onConflict: "notification_id,student_id" });

    if (error) {
      return { ok: false, error: error.message };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Bildirim güncellenemedi.",
    };
  }
}
