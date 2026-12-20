import { NextResponse, type NextRequest } from "next/server";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }

  let body: { itemId?: string; action?: "unlock" | "equip" | "unequip" };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const { itemId, action } = body;
  if (!itemId || !action) {
    return NextResponse.json(
      { error: "itemId ve action zorunludur." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();

  if (action === "unlock") {
    const [{ data: student }, { data: item }] = await Promise.all([
      admin
        .from("students")
        .select("stars, mascot_level")
        .eq("id", session.studentId)
        .single(),
      admin
        .from("mascot_items")
        .select("id, unlock_level, cost_stars")
        .eq("id", itemId)
        .single(),
    ]);

    if (!student || !item) {
      return NextResponse.json(
        { error: "Öğrenci veya eşya bulunamadı." },
        { status: 404 }
      );
    }

    if (student.mascot_level < item.unlock_level) {
      return NextResponse.json(
        { error: `Bu eşya için Maskot Seviye ${item.unlock_level} gereklidir.` },
        { status: 400 }
      );
    }

    if (student.stars < item.cost_stars) {
      return NextResponse.json(
        { error: `Yeterli yıldızın yok (${item.cost_stars} yıldız gerekli).` },
        { status: 400 }
      );
    }

    await admin
      .from("students")
      .update({ stars: student.stars - item.cost_stars })
      .eq("id", session.studentId);

    await admin.from("student_mascot_items").upsert(
      {
        student_id: session.studentId,
        item_id: itemId,
        is_equipped: true,
      },
      { onConflict: "student_id,item_id" }
    );

    return NextResponse.json({ ok: true });
  }

  const isEquipped = action === "equip";
  const { error } = await admin
    .from("student_mascot_items")
    .update({ is_equipped: isEquipped })
    .eq("student_id", session.studentId)
    .eq("item_id", itemId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
