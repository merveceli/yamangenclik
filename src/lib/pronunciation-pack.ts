import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const PRONUNCIATION_PACK_PREFIX = "[PRONUNCIATION_PACK]";
export const PRONUNCIATION_PACK_TITLE = "Telaffuz Testi Kelime Listesi";
export const MAX_PRONUNCIATION_WORDS = 120;

export interface TeacherPronunciationWord {
  id: string;
  english: string;
  turkish: string;
  source: "custom" | "unit";
  unitSlug?: string | null;
  unitLabel?: string | null;
  phonetic?: string | null;
  exampleSentence?: string | null;
}

interface PronunciationPackPayload {
  words: TeacherPronunciationWord[];
  updatedAt: string;
}

export function isPronunciationPackDescription(desc?: string | null): boolean {
  return Boolean(desc && desc.startsWith(PRONUNCIATION_PACK_PREFIX));
}

export function serializePronunciationPack(
  words: TeacherPronunciationWord[]
): string {
  const payload: PronunciationPackPayload = {
    words: words.slice(0, MAX_PRONUNCIATION_WORDS),
    updatedAt: new Date().toISOString(),
  };
  return `${PRONUNCIATION_PACK_PREFIX}${JSON.stringify(payload)}`;
}

export function parsePronunciationPackDescription(
  desc?: string | null
): TeacherPronunciationWord[] {
  if (!isPronunciationPackDescription(desc)) return [];
  try {
    const rawJson = (desc ?? "").slice(PRONUNCIATION_PACK_PREFIX.length);
    const parsed = JSON.parse(rawJson) as Partial<PronunciationPackPayload>;
    if (!Array.isArray(parsed.words)) return [];

    const seen = new Set<string>();
    const result: TeacherPronunciationWord[] = [];

    for (let i = 0; i < parsed.words.length; i += 1) {
      const item = parsed.words[i];
      if (!item || typeof item.english !== "string") continue;
      const english = item.english.trim();
      const key = english.toLowerCase();
      if (!english || english.length > 80 || seen.has(key)) continue;
      seen.add(key);

      result.push({
        id:
          typeof item.id === "string" && item.id.trim()
            ? item.id.trim()
            : `tpw_${key.replace(/[^a-z0-9]/g, "_")}_${i}`,
        english,
        turkish:
          typeof item.turkish === "string" ? item.turkish.trim().slice(0, 120) : "",
        source: item.source === "unit" ? "unit" : "custom",
        unitSlug:
          typeof item.unitSlug === "string" && item.unitSlug.trim()
            ? item.unitSlug.trim()
            : null,
        unitLabel:
          typeof item.unitLabel === "string" && item.unitLabel.trim()
            ? item.unitLabel.trim()
            : null,
        phonetic:
          typeof item.phonetic === "string" && item.phonetic.trim()
            ? item.phonetic.trim()
            : null,
        exampleSentence:
          typeof item.exampleSentence === "string" && item.exampleSentence.trim()
            ? item.exampleSentence.trim()
            : null,
      });
    }

    return result.slice(0, MAX_PRONUNCIATION_WORDS);
  } catch {
    return [];
  }
}

export async function loadTeacherPronunciationPack(schoolId: string): Promise<{
  activityId: string | null;
  words: TeacherPronunciationWord[];
}> {
  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("activities")
      .select("id, description, created_at")
      .eq("school_id", schoolId)
      .eq("type", "game")
      .ilike("description", `${PRONUNCIATION_PACK_PREFIX}%`)
      .order("created_at", { ascending: false })
      .limit(1);

    if (error || !data || data.length === 0) {
      return { activityId: null, words: [] };
    }

    const row = data[0];
    return {
      activityId: row.id,
      words: parsePronunciationPackDescription(row.description),
    };
  } catch {
    return { activityId: null, words: [] };
  }
}

export async function saveTeacherPronunciationPack(params: {
  schoolId: string;
  teacherId: string;
  existingId: string | null;
  words: TeacherPronunciationWord[];
}): Promise<{ ok: true; activityId: string } | { ok: false; error: string }> {
  const admin = createSupabaseAdminClient();
  const cleanWords = params.words.slice(0, MAX_PRONUNCIATION_WORDS);
  const description = serializePronunciationPack(cleanWords);

  if (params.existingId) {
    const { error } = await admin
      .from("activities")
      .update({
        title: PRONUNCIATION_PACK_TITLE,
        description,
        question_count: cleanWords.length,
        is_published: true,
      })
      .eq("id", params.existingId)
      .eq("school_id", params.schoolId);

    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true, activityId: params.existingId };
  }

  const { data, error } = await admin
    .from("activities")
    .insert({
      school_id: params.schoolId,
      created_by: params.teacherId,
      title: PRONUNCIATION_PACK_TITLE,
      description,
      type: "game",
      target_class_ids: [],
      question_count: cleanWords.length,
      is_published: true,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Liste kaydedilemedi." };
  }
  return { ok: true, activityId: data.id };
}
