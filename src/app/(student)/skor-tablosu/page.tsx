import { redirect } from "next/navigation";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { deriveClassInfo } from "@/lib/auth/student-credentials";
import {
  MASCOT_ITEM_MAP,
  type EquippedBySlot,
  type OffsetsByItem,
} from "@/data/mascotShop";
import { computeStudentBadges } from "@/lib/badges";
import LeaderboardClient, {
  type ClassComparisonStats,
  type LeaderboardStudent,
} from "@/components/LeaderboardClient";

export const dynamic = "force-dynamic";

export default async function LeaderboardPage() {
  const session = await getStudentSession();
  if (!session) {
    redirect("/");
  }

  const admin = createSupabaseAdminClient();
  const [{ data: dbClasses }, { data: dbStudents }] = await Promise.all([
    admin
      .from("classes")
      .select("id, name, label")
      .eq("school_id", session.schoolId)
      .order("name", { ascending: true }),
    admin
      .from("students")
      .select(
        "id, class_id, class_name, gender, first_name, last_name, total_points, stars, mascot_level, mascot_owned_items, mascot_equipped, mascot_offsets"
      )
      .eq("school_id", session.schoolId)
      .eq("is_active", true)
      .order("total_points", { ascending: false }),
  ]);

  const classes = dbClasses ?? [];
  const rawStudents = dbStudents ?? [];
  const studentIds = rawStudents.map((s) => s.id);

  const gamesCountMap = new Map<string, number>();
  const learnedCountMap = new Map<string, number>();

  if (studentIds.length > 0) {
    const [{ data: gameRows }, { data: wordRows }] = await Promise.all([
      admin
        .from("game_sessions")
        .select("student_id")
        .in("student_id", studentIds),
      admin
        .from("student_word_progress")
        .select("student_id, mastery_level")
        .in("student_id", studentIds)
        .gte("mastery_level", 1),
    ]);

    for (const row of gameRows ?? []) {
      gamesCountMap.set(
        row.student_id,
        (gamesCountMap.get(row.student_id) ?? 0) + 1
      );
    }

    for (const row of wordRows ?? []) {
      learnedCountMap.set(
        row.student_id,
        (learnedCountMap.get(row.student_id) ?? 0) + 1
      );
    }
  }

  const classMap = new Map(
    classes.map((c) => [c.id, deriveClassInfo(c.name)])
  );

  const students: LeaderboardStudent[] = rawStudents.map((s) => {
    const fallback = classMap.get(s.class_id);
    const info = deriveClassInfo(
      s.class_name ?? fallback?.className,
      s.gender ?? fallback?.gender
    );
    const className: "5A" | "5B" = info.className === "5B" ? "5B" : "5A";
    const totalPoints = Number(s.total_points ?? 0);

    const rawEquipped =
      s.mascot_equipped && typeof s.mascot_equipped === "object"
        ? (s.mascot_equipped as Record<string, unknown>)
        : {};
    const equipped: EquippedBySlot = {};
    for (const [slot, itemId] of Object.entries(rawEquipped)) {
      if (typeof itemId === "string" && itemId in MASCOT_ITEM_MAP) {
        equipped[slot as keyof EquippedBySlot] = itemId;
      }
    }

    const offsets =
      s.mascot_offsets && typeof s.mascot_offsets === "object"
        ? (s.mascot_offsets as OffsetsByItem)
        : undefined;

    const ownedItemsCount = Array.isArray(s.mascot_owned_items)
      ? s.mascot_owned_items.length
      : 0;

    const badges = computeStudentBadges({
      totalPoints,
      gamesPlayed: gamesCountMap.get(s.id) ?? 0,
      learnedWords: learnedCountMap.get(s.id) ?? 0,
      ownedItemsCount,
    });

    return {
      id: s.id,
      firstName: s.first_name,
      lastName: s.last_name,
      className,
      gender: info.gender,
      totalPoints,
      stars: Number(s.stars ?? 0),
      mascotLevel: Number(s.mascot_level ?? 1),
      equipped,
      offsets,
      badges,
    };
  });

  students.sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    return `${a.firstName} ${a.lastName}`.localeCompare(
      `${b.firstName} ${b.lastName}`,
      "tr"
    );
  });

  const members5A = students.filter((s) => s.className === "5A");
  const members5B = students.filter((s) => s.className === "5B");

  const total5A = members5A.reduce((sum, s) => sum + s.totalPoints, 0);
  const total5B = members5B.reduce((sum, s) => sum + s.totalPoints, 0);

  const stats5A: ClassComparisonStats = {
    className: "5A",
    label: "5A (Kızlar)",
    count: members5A.length,
    totalPoints: total5A,
    averagePoints:
      members5A.length > 0 ? Math.round(total5A / members5A.length) : 0,
  };

  const stats5B: ClassComparisonStats = {
    className: "5B",
    label: "5B (Erkekler)",
    count: members5B.length,
    totalPoints: total5B,
    averagePoints:
      members5B.length > 0 ? Math.round(total5B / members5B.length) : 0,
  };

  return (
    <LeaderboardClient
      students={students}
      activeStudentId={session.studentId}
      stats5A={stats5A}
      stats5B={stats5B}
    />
  );
}
