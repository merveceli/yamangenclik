import { redirect } from "next/navigation";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  FREE_ITEM_IDS,
  MASCOT_ITEM_MAP,
  type EquippedBySlot,
  type OffsetsByItem,
} from "@/data/mascotShop";
import MascotShop from "@/components/MascotShop";

export const dynamic = "force-dynamic";

export default async function MaskotMagazasiPage() {
  const session = await getStudentSession();
  if (!session) {
    redirect("/");
  }

  const admin = createSupabaseAdminClient();
  const { data: student } = await admin
    .from("students")
    .select(
      "total_points, spent_points, mascot_level, mascot_owned_items, mascot_equipped, mascot_offsets"
    )
    .eq("id", session.studentId)
    .single();

  const totalPoints = Number(student?.total_points ?? 0);
  const spentPoints = Number(student?.spent_points ?? 0);
  const availablePoints = Math.max(0, totalPoints - spentPoints);

  const rawOwned = Array.isArray(student?.mascot_owned_items)
    ? student.mascot_owned_items.filter(
        (id): id is string => typeof id === "string" && id in MASCOT_ITEM_MAP
      )
    : [];
  const ownedIds = Array.from(new Set([...FREE_ITEM_IDS, ...rawOwned]));

  const rawEquipped =
    student?.mascot_equipped && typeof student.mascot_equipped === "object"
      ? (student.mascot_equipped as EquippedBySlot)
      : {};

  const rawOffsets =
    student?.mascot_offsets && typeof student.mascot_offsets === "object"
      ? (student.mascot_offsets as OffsetsByItem)
      : {};

  return (
    <MascotShop
      initialData={{
        totalPoints,
        spentPoints,
        availablePoints,
        mascotLevel: Number(student?.mascot_level ?? 1),
        ownedIds,
        equippedBySlot: rawEquipped,
        offsetsByItem: rawOffsets,
      }}
    />
  );
}
