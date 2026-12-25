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

export type NotificationCategory =
  | "exam"
  | "homework"
  | "flashcard"
  | "vocabulary_pool";

export interface StudentNotificationItem {
  id: string;
  category: NotificationCategory;
  title: string;
  subtitle: string;
  href: string;
  dueDate: string | null;
  createdAt: string;
  isUrgent: boolean;
  isOverdue: boolean;
  notificationIds?: string[];
}

export interface StudentNotificationFeed {
  items: StudentNotificationItem[];
  unreadCount: number;
  pendingExamCount: number;
  pendingHomeworkCount: number;
  pendingFlashcardCount: number;
  poolNotification: PoolNotificationSummary | null;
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
 * Best-effort notification insert when a teacher publishes a homework/exam activity.
 * Live pending activity tracking in `getStudentNotificationFeed` always works even if
 * the DB table has a strict CHECK constraint on `type`.
 */
export async function createActivityNotification(params: {
  schoolId: string;
  teacherId: string;
  teacherName?: string | null;
  activityId: string;
  title: string;
  activityType: "study" | "game" | "homework" | "exam";
}): Promise<{ ok: boolean }> {
  const teacherName = formatTeacherDisplayName(params.teacherName);
  const isExam = params.activityType === "exam";
  const notifTitle = isExam ? "Yeni Sınav Eklendi" : "Yeni Ödev Eklendi";
  const message = isExam
    ? `${teacherName} yeni bir sınav yayınladı: ${params.title}`
    : `${teacherName} yeni bir ödev ekledi: ${params.title}`;

  try {
    const admin = createSupabaseAdminClient();
    const { error } = await admin.from("notifications").insert({
      school_id: params.schoolId,
      teacher_id: params.teacherId,
      teacher_name: teacherName,
      type: isExam ? "exam" : "homework",
      title: notifTitle,
      message,
      word_count: 1,
      word_ids: [],
      target_url: `/etkinlikler/${params.activityId}`,
      is_read: false,
    });
    if (error) {
      // Ignore constraint mismatch since feed derives pending activities live
      return { ok: false };
    }
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

/**
 * Best-effort notification insert when a teacher assigns a flashcard deck.
 */
export async function createFlashcardAssignmentNotification(params: {
  schoolId: string;
  teacherId: string;
  teacherName?: string | null;
  deckTitle?: string | null;
}): Promise<{ ok: boolean }> {
  const teacherName = formatTeacherDisplayName(params.teacherName);
  const label = params.deckTitle?.trim() || "Yeni Flash Kart Seti";

  try {
    const admin = createSupabaseAdminClient();
    const { error } = await admin.from("notifications").insert({
      school_id: params.schoolId,
      teacher_id: params.teacherId,
      teacher_name: teacherName,
      type: "flashcard",
      title: "Yeni Flash Kart Ödevi",
      message: `${teacherName} yeni bir flash kart seti atadı: ${label}`,
      word_count: 1,
      word_ids: [],
      target_url: "/flash-kartlar",
      is_read: false,
    });
    if (error) return { ok: false };
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

/**
 * Returns aggregated unread vocabulary pool notification summary for a student.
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
 * Returns a unified live notification feed covering pending exams, homework/activities,
 * assigned flashcard decks, and unread vocabulary pool updates.
 */
export async function getStudentNotificationFeed(
  schoolId: string,
  studentId: string,
  classId?: string | null
): Promise<StudentNotificationFeed> {
  const empty: StudentNotificationFeed = {
    items: [],
    unreadCount: 0,
    pendingExamCount: 0,
    pendingHomeworkCount: 0,
    pendingFlashcardCount: 0,
    poolNotification: null,
  };

  try {
    const admin = createSupabaseAdminClient();
    const [
      poolNotification,
      activitiesRes,
      submissionsRes,
      assignmentsRes,
      flashcardSessionsRes,
    ] = await Promise.all([
      getStudentUnreadPoolNotification(schoolId, studentId),
      admin
        .from("activities")
        .select(
          "id, title, type, due_date, target_class_ids, created_at"
        )
        .eq("school_id", schoolId)
        .eq("is_published", true)
        .neq("type", "game")
        .order("created_at", { ascending: false })
        .limit(40),
      admin
        .from("activity_submissions")
        .select("activity_id")
        .eq("student_id", studentId),
      admin
        .from("flashcard_assignments")
        .select(
          "id, deck_id, target_type, target_class_ids, target_student_ids, due_date, created_at, flashcard_decks(title)"
        )
        .eq("school_id", schoolId)
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .limit(20),
      admin
        .from("flashcard_sessions")
        .select("deck_id, status, completed_at")
        .eq("student_id", studentId),
    ]);

    const nowMs = Date.now();
    const items: StudentNotificationItem[] = [];

    const submittedIds = new Set(
      (submissionsRes.error ? [] : (submissionsRes.data ?? [])).map(
        (s) => s.activity_id
      )
    );

    const pendingActivities = (
      activitiesRes.error ? [] : (activitiesRes.data ?? [])
    ).filter((act) => {
      if (submittedIds.has(act.id)) return false;
      const targets = Array.isArray(act.target_class_ids)
        ? act.target_class_ids
        : [];
      if (targets.length === 0) return true;
      if (!classId) return false;
      return targets.includes(classId);
    });

    let pendingExamCount = 0;
    let pendingHomeworkCount = 0;

    for (const act of pendingActivities) {
      const isExam = act.type === "exam";
      if (isExam) pendingExamCount += 1;
      else pendingHomeworkCount += 1;

      const dueMs = act.due_date ? new Date(act.due_date).getTime() : NaN;
      const isOverdue = Number.isFinite(dueMs) && dueMs < nowMs;
      const isUrgent =
        Number.isFinite(dueMs) && dueMs >= nowMs && dueMs - nowMs <= 2 * 86_400_000;

      items.push({
        id: `activity:${act.id}`,
        category: isExam ? "exam" : "homework",
        title: act.title,
        subtitle: isExam ? "Bekleyen sınav" : "Bekleyen ödev / etkinlik",
        href: `/etkinlikler/${act.id}`,
        dueDate: act.due_date ?? null,
        createdAt: act.created_at,
        isUrgent,
        isOverdue,
      });
    }

    const completedDeckIds = new Set(
      (flashcardSessionsRes.error ? [] : (flashcardSessionsRes.data ?? []))
        .filter((s) => s.status === "completed" || Boolean(s.completed_at))
        .map((s) => s.deck_id)
        .filter((id): id is string => Boolean(id))
    );

    const pendingAssignments = (
      assignmentsRes.error ? [] : (assignmentsRes.data ?? [])
    ).filter((a) => {
      if (completedDeckIds.has(a.deck_id)) return false;
      if (a.target_type === "both_classes") return true;
      if (a.target_type === "student") {
        return (
          Array.isArray(a.target_student_ids) &&
          a.target_student_ids.includes(studentId)
        );
      }
      const targetClasses = Array.isArray(a.target_class_ids)
        ? a.target_class_ids
        : [];
      if (targetClasses.length === 0) return true;
      return Boolean(classId && targetClasses.includes(classId));
    });

    const seenDeckIds = new Set<string>();
    let pendingFlashcardCount = 0;

    for (const assignment of pendingAssignments) {
      if (seenDeckIds.has(assignment.deck_id)) continue;
      seenDeckIds.add(assignment.deck_id);
      pendingFlashcardCount += 1;

      const deckRef = Array.isArray(assignment.flashcard_decks)
        ? assignment.flashcard_decks[0]
        : assignment.flashcard_decks;
      const dueMs = assignment.due_date
        ? new Date(assignment.due_date).getTime()
        : NaN;
      const isOverdue = Number.isFinite(dueMs) && dueMs < nowMs;
      const isUrgent =
        Number.isFinite(dueMs) && dueMs >= nowMs && dueMs - nowMs <= 2 * 86_400_000;

      items.push({
        id: `flashcard:${assignment.id}`,
        category: "flashcard",
        title: deckRef?.title || "Atanan Flash Kart Seti",
        subtitle: "Flash kart çalışması bekliyor",
        href: "/flash-kartlar",
        dueDate: assignment.due_date ?? null,
        createdAt: assignment.created_at,
        isUrgent,
        isOverdue,
      });
    }

    if (poolNotification) {
      items.push({
        id: "vocabulary_pool",
        category: "vocabulary_pool",
        title: `${poolNotification.hasToday ? poolNotification.todayWordCount : poolNotification.totalWordCount} yeni kelime havuzda`,
        subtitle: poolNotification.message,
        href: poolNotification.targetUrl,
        dueDate: null,
        createdAt: poolNotification.latestCreatedAt,
        isUrgent: false,
        isOverdue: false,
        notificationIds: poolNotification.notificationIds,
      });
    }

    const priorityRank = (item: StudentNotificationItem): number => {
      if (item.category === "exam" && item.isOverdue) return 0;
      if (item.category === "exam") return 1;
      if (item.isOverdue) return 2;
      if (item.isUrgent) return 3;
      if (item.category === "homework") return 4;
      if (item.category === "flashcard") return 5;
      return 6;
    };

    items.sort((a, b) => {
      const rankDiff = priorityRank(a) - priorityRank(b);
      if (rankDiff !== 0) return rankDiff;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    return {
      items: items.slice(0, 12),
      unreadCount: items.length,
      pendingExamCount,
      pendingHomeworkCount,
      pendingFlashcardCount,
      poolNotification,
    };
  } catch {
    return empty;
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
