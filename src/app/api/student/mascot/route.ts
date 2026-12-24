import { NextResponse, type NextRequest } from "next/server";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  FREE_ITEM_IDS,
  MASCOT_ITEM_MAP,
  MASCOT_STAGE_SIZE,
  type EquippedBySlot,
  type ItemOffset,
  type MascotSlot,
  type OffsetsByItem,
} from "@/data/mascotShop";

const MAX_OFFSET_PX = Math.round(MASCOT_STAGE_SIZE * 0.08);
const VALID_SLOTS = new Set<MascotSlot>([
  "sapka",
  "gozluk",
  "kulaklik",
  "kiyafet",
  "arkaplan",
]);

function normalizeOwnedIds(raw: unknown): string[] {
  const arr = Array.isArray(raw)
    ? raw.filter((v): v is string => typeof v === "string" && v in MASCOT_ITEM_MAP)
    : [];
  return Array.from(new Set([...FREE_ITEM_IDS, ...arr]));
}

function normalizeEquipped(raw: unknown): EquippedBySlot {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const src = raw as Record<string, unknown>;
  const out: EquippedBySlot = {};
  for (const [slot, itemId] of Object.entries(src)) {
    if (!VALID_SLOTS.has(slot as MascotSlot)) continue;
    if (typeof itemId !== "string") continue;
    const item = MASCOT_ITEM_MAP[itemId];
    if (item && item.slot === slot) {
      out[slot as MascotSlot] = itemId;
    }
  }
  return out;
}

function normalizeOffsets(raw: unknown): OffsetsByItem {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const src = raw as Record<string, unknown>;
  const out: OffsetsByItem = {};
  for (const [itemId, val] of Object.entries(src)) {
    if (!(itemId in MASCOT_ITEM_MAP)) continue;
    if (!val || typeof val !== "object" || Array.isArray(val)) continue;
    const o = val as Partial<ItemOffset>;
    const dx = Math.max(-MAX_OFFSET_PX, Math.min(MAX_OFFSET_PX, Number(o.dx ?? 0)));
    const dy = Math.max(-MAX_OFFSET_PX, Math.min(MAX_OFFSET_PX, Number(o.dy ?? 0)));
    const scale = Math.max(0.85, Math.min(1.15, Number(o.scale ?? 1)));
    out[itemId] = {
      dx: Number.isFinite(dx) ? Math.round(dx) : 0,
      dy: Number.isFinite(dy) ? Math.round(dy) : 0,
      scale: Number.isFinite(scale) ? Number(scale.toFixed(3)) : 1,
    };
  }
  return out;
}

export async function GET() {
  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  const { data: student, error } = await admin
    .from("students")
    .select(
      "total_points, spent_points, mascot_level, mascot_xp, mascot_owned_items, mascot_equipped, mascot_offsets"
    )
    .eq("id", session.studentId)
    .single();

  if (error || !student) {
    return NextResponse.json(
      { error: "Öğrenci bilgileri alınamadı." },
      { status: 500 }
    );
  }

  const totalPoints = Number(student.total_points ?? 0);
  const spentPoints = Number(student.spent_points ?? 0);

  return NextResponse.json({
    totalPoints,
    spentPoints,
    availablePoints: Math.max(0, totalPoints - spentPoints),
    mascotLevel: Number(student.mascot_level ?? 1),
    mascotXp: Number(student.mascot_xp ?? 0),
    ownedIds: normalizeOwnedIds(student.mascot_owned_items),
    equippedBySlot: normalizeEquipped(student.mascot_equipped),
    offsetsByItem: normalizeOffsets(student.mascot_offsets),
  });
}

interface MascotActionBody {
  action?: "buy" | "equip" | "unequip" | "offset" | "reset_offset";
  itemId?: string;
  slot?: MascotSlot;
  offset?: ItemOffset;
}

export async function POST(request: NextRequest) {
  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }

  let body: MascotActionBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const { action, itemId, slot, offset } = body;
  if (!action) {
    return NextResponse.json({ error: "action zorunludur." }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data: student, error: fetchError } = await admin
    .from("students")
    .select(
      "total_points, spent_points, mascot_owned_items, mascot_equipped, mascot_offsets"
    )
    .eq("id", session.studentId)
    .single();

  if (fetchError || !student) {
    return NextResponse.json(
      { error: "Öğrenci bulunamadı. Lütfen migration dosyasını çalıştırdığından emin ol." },
      { status: 404 }
    );
  }

  const totalPoints = Number(student.total_points ?? 0);
  const spentPoints = Number(student.spent_points ?? 0);
  const availablePoints = Math.max(0, totalPoints - spentPoints);
  const ownedIds = normalizeOwnedIds(student.mascot_owned_items);
  const equippedBySlot = normalizeEquipped(student.mascot_equipped);
  const offsetsByItem = normalizeOffsets(student.mascot_offsets);

  if (action === "buy") {
    if (!itemId || !(itemId in MASCOT_ITEM_MAP)) {
      return NextResponse.json({ error: "Geçersiz eşya." }, { status: 400 });
    }
    const item = MASCOT_ITEM_MAP[itemId];

    if (ownedIds.includes(item.id)) {
      return NextResponse.json({
        ok: true,
        alreadyOwned: true,
        totalPoints,
        spentPoints,
        availablePoints,
        ownedIds,
        equippedBySlot,
        offsetsByItem,
      });
    }

    if (availablePoints < item.price) {
      return NextResponse.json(
        {
          error: `Yeterli puanın yok. ${item.price - availablePoints} puan daha kazanmalısın.`,
        },
        { status: 400 }
      );
    }

    const nextSpent = spentPoints + item.price;
    const nextOwned = Array.from(new Set([...ownedIds, item.id]));
    const nextEquipped: EquippedBySlot = {
      ...equippedBySlot,
      [item.slot]: item.id,
    };

    const { error: updateError } = await admin
      .from("students")
      .update({
        spent_points: nextSpent,
        mascot_owned_items: nextOwned,
        mascot_equipped: nextEquipped,
      })
      .eq("id", session.studentId);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      totalPoints,
      spentPoints: nextSpent,
      availablePoints: Math.max(0, totalPoints - nextSpent),
      ownedIds: nextOwned,
      equippedBySlot: nextEquipped,
      offsetsByItem,
    });
  }

  if (action === "equip") {
    if (!itemId || !(itemId in MASCOT_ITEM_MAP)) {
      return NextResponse.json({ error: "Geçersiz eşya." }, { status: 400 });
    }
    const item = MASCOT_ITEM_MAP[itemId];
    if (!ownedIds.includes(item.id)) {
      return NextResponse.json(
        { error: "Bu eşyayı önce satın almalısın." },
        { status: 400 }
      );
    }

    const nextEquipped: EquippedBySlot = {
      ...equippedBySlot,
      [item.slot]: item.id,
    };

    const { error: updateError } = await admin
      .from("students")
      .update({ mascot_equipped: nextEquipped })
      .eq("id", session.studentId);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      totalPoints,
      spentPoints,
      availablePoints,
      ownedIds,
      equippedBySlot: nextEquipped,
      offsetsByItem,
    });
  }

  if (action === "unequip") {
    const targetSlot =
      slot && VALID_SLOTS.has(slot)
        ? slot
        : itemId && MASCOT_ITEM_MAP[itemId]
        ? MASCOT_ITEM_MAP[itemId].slot
        : null;

    if (!targetSlot) {
      return NextResponse.json({ error: "Geçersiz kategori." }, { status: 400 });
    }

    const nextEquipped: EquippedBySlot = { ...equippedBySlot };
    delete nextEquipped[targetSlot];

    const { error: updateError } = await admin
      .from("students")
      .update({ mascot_equipped: nextEquipped })
      .eq("id", session.studentId);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      totalPoints,
      spentPoints,
      availablePoints,
      ownedIds,
      equippedBySlot: nextEquipped,
      offsetsByItem,
    });
  }

  if (action === "offset" && itemId && itemId in MASCOT_ITEM_MAP && offset) {
    const dx = Math.max(-MAX_OFFSET_PX, Math.min(MAX_OFFSET_PX, Number(offset.dx ?? 0)));
    const dy = Math.max(-MAX_OFFSET_PX, Math.min(MAX_OFFSET_PX, Number(offset.dy ?? 0)));
    const scale = Math.max(0.85, Math.min(1.15, Number(offset.scale ?? 1)));
    const nextOffsets: OffsetsByItem = {
      ...offsetsByItem,
      [itemId]: {
        dx: Math.round(dx),
        dy: Math.round(dy),
        scale: Number(scale.toFixed(3)),
      },
    };

    const { error: updateError } = await admin
      .from("students")
      .update({ mascot_offsets: nextOffsets })
      .eq("id", session.studentId);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      totalPoints,
      spentPoints,
      availablePoints,
      ownedIds,
      equippedBySlot,
      offsetsByItem: nextOffsets,
    });
  }

  if (action === "reset_offset" && itemId) {
    const nextOffsets: OffsetsByItem = { ...offsetsByItem };
    delete nextOffsets[itemId];

    const { error: updateError } = await admin
      .from("students")
      .update({ mascot_offsets: nextOffsets })
      .eq("id", session.studentId);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      totalPoints,
      spentPoints,
      availablePoints,
      ownedIds,
      equippedBySlot,
      offsetsByItem: nextOffsets,
    });
  }

  return NextResponse.json({ error: "Desteklenmeyen işlem." }, { status: 400 });
}
