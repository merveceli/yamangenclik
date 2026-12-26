import { redirect } from "next/navigation";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { loadTeacherPronunciationPack } from "@/lib/pronunciation-pack";
import { UNIT_LESSONS } from "@/data/unitLessons";
import PronunciationTestClient, {
  type PronunciationUnitGroup,
  type PronunciationWord,
} from "@/components/PronunciationTestClient";

export const dynamic = "force-dynamic";

export default async function PronunciationPage() {
  const session = await getStudentSession();
  if (!session) {
    redirect("/");
  }

  const admin = createSupabaseAdminClient();
  const [teacherPack, { data: schoolWords }] = await Promise.all([
    loadTeacherPronunciationPack(session.schoolId),
    admin
      .from("words")
      .select("id, english, turkish, phonetic, example_sentence, image_url")
      .eq("school_id", session.schoolId)
      .eq("status", "approved")
      .limit(300),
  ]);

  const schoolImageByKey = new Map<string, string>();
  const schoolPhoneticByKey = new Map<string, string>();
  for (const row of schoolWords ?? []) {
    const key = row.english.trim().toLowerCase();
    if (row.image_url) schoolImageByKey.set(key, row.image_url);
    if (row.phonetic) schoolPhoneticByKey.set(key, row.phonetic);
  }

  const teacherWords: PronunciationWord[] = teacherPack.words.map((w) => {
    const key = w.english.trim().toLowerCase();
    return {
      id: w.id,
      english: w.english,
      turkish: w.turkish || "Öğretmen Kelimesi",
      phonetic: w.phonetic ?? schoolPhoneticByKey.get(key) ?? null,
      exampleSentence: w.exampleSentence ?? null,
      imageUrl: schoolImageByKey.get(key) ?? null,
      source: "teacher",
      sourceTag:
        w.source === "unit" && w.unitLabel
          ? `Öğretmen · ${w.unitLabel}`
          : "Öğretmen Seçimi",
    };
  });

  const unitGroups: PronunciationUnitGroup[] = UNIT_LESSONS.map((unit) => ({
    slug: unit.slug,
    number: unit.number,
    titleTr: unit.titleTr,
    titleEn: unit.titleEn,
    words: unit.vocabulary.map((item) => {
      const key = item.en.trim().toLowerCase();
      return {
        id: `unit_${unit.slug}_${item.id}`,
        english: item.en,
        turkish: item.tr,
        phonetic: item.phonetic ?? schoolPhoneticByKey.get(key) ?? null,
        exampleSentence: item.example ?? null,
        imageUrl: schoolImageByKey.get(key) ?? null,
        source: "unit",
        sourceTag: `${unit.number}. ${unit.titleTr}`,
      };
    }),
  }));

  return (
    <PronunciationTestClient
      teacherWords={teacherWords}
      unitGroups={unitGroups}
    />
  );
}
