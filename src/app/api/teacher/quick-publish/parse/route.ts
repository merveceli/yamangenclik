import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  VocabFileError,
  normalizeWordKey,
  parseVocabFile,
} from "@/lib/files/vocab-file-parser";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Dosya verisi okunamadı." }, { status: 400 });
  }

  const file = formData.get("file");
  const subsectionId = String(formData.get("subsectionId") ?? "").trim() || null;
  const unitId = String(formData.get("unitId") ?? "").trim() || null;

  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json(
      { error: "Lütfen Word (.docx/.doc), PDF (.pdf) veya Excel (.xlsx/.xls) dosyası seçin." },
      { status: 400 }
    );
  }

  try {
    const parsed = await parseVocabFile(file);

    // Check which words already exist in this subsection / unit
    const existingKeys = new Set<string>();
    if (subsectionId || unitId) {
      const supabase = await createSupabaseServerClient();
      let q = supabase
        .from("words")
        .select("english")
        .eq("school_id", teacher.school_id);
      if (subsectionId) q = q.eq("subsection_id", subsectionId);
      else if (unitId) q = q.eq("unit_id", unitId);

      const { data: existingRows } = await q;
      for (const row of existingRows ?? []) {
        if (row.english) existingKeys.add(normalizeWordKey(row.english));
      }
    }

    const enrichedWords = parsed.words.map((w, idx) => ({
      localId: `row_${Date.now()}_${idx}`,
      english: w.english,
      turkish: w.turkish,
      rowNumber: w.rowNumber ?? idx + 1,
      source: w.source ?? parsed.format,
      existsInDb: existingKeys.has(normalizeWordKey(w.english)),
    }));

    const existingDuplicateCount = enrichedWords.filter((w) => w.existsInDb).length;
    const warnings = [...parsed.warnings];
    if (existingDuplicateCount > 0) {
      warnings.push(
        `Bu bölümde zaten kayıtlı olan ${existingDuplicateCount} kelime tespit edildi (kayıtta atlanabilir).`
      );
    }

    return NextResponse.json({
      ok: true,
      format: parsed.format,
      filename: parsed.filename,
      words: enrichedWords,
      duplicatesInFile: parsed.duplicatesInFile,
      existingDuplicateCount,
      invalidRows: parsed.invalidRows,
      warnings,
    });
  } catch (err) {
    if (err instanceof VocabFileError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Dosya işlenirken beklenmeyen bir hata oluştu." },
      { status: 500 }
    );
  }
}
