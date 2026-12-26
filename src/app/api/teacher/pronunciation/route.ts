import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import {
  loadTeacherPronunciationPack,
  MAX_PRONUNCIATION_WORDS,
  saveTeacherPronunciationPack,
  type TeacherPronunciationWord,
} from "@/lib/pronunciation-pack";

function buildWordId(english: string): string {
  const slug = english
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 32);
  return `tpw_${slug || "word"}_${Date.now().toString(36)}`;
}

function parseCustomEntries(rawInput: string, fallbackTurkish = ""): Array<{
  english: string;
  turkish: string;
}> {
  const parts = rawInput
    .split(/[,\n;]+/)
    .map((part) => part.trim())
    .filter(Boolean);

  const parsed: Array<{ english: string; turkish: string }> = [];
  for (const part of parts) {
    // Support optional "apple - elma" or "apple: elma"
    const sepMatch = part.split(/\s*[-:=]\s*/);
    const english = (sepMatch[0] ?? "").trim().slice(0, 60);
    const turkish = (
      sepMatch.length > 1 ? sepMatch.slice(1).join(" - ") : fallbackTurkish
    )
      .trim()
      .slice(0, 100);

    if (english && /[a-zA-Z]/.test(english)) {
      parsed.push({ english, turkish });
    }
  }
  return parsed;
}

export async function GET() {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const pack = await loadTeacherPronunciationPack(teacher.school_id);
  return NextResponse.json({ ok: true, words: pack.words });
}

export async function POST(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  let body: {
    action?: unknown;
    input?: unknown;
    turkish?: unknown;
    english?: unknown;
    word?: {
      english?: unknown;
      turkish?: unknown;
      unitSlug?: unknown;
      unitLabel?: unknown;
      phonetic?: unknown;
      exampleSentence?: unknown;
    };
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
  }

  const action = typeof body.action === "string" ? body.action : "";
  const pack = await loadTeacherPronunciationPack(teacher.school_id);
  const current = [...pack.words];

  let nextWords: TeacherPronunciationWord[] = current;
  let addedCount = 0;
  let mode: "added" | "removed" = "added";

  if (action === "add_custom") {
    const rawInput = typeof body.input === "string" ? body.input : "";
    const fallbackTr = typeof body.turkish === "string" ? body.turkish : "";
    const entries = parseCustomEntries(rawInput, fallbackTr);

    if (entries.length === 0) {
      return NextResponse.json(
        { error: "Lütfen en az bir geçerli İngilizce kelime girin." },
        { status: 400 }
      );
    }

    const existingKeys = new Set(
      current.map((w) => w.english.trim().toLowerCase())
    );
    const additions: TeacherPronunciationWord[] = [];

    for (const entry of entries) {
      const key = entry.english.toLowerCase();
      if (existingKeys.has(key)) continue;
      if (current.length + additions.length >= MAX_PRONUNCIATION_WORDS) break;
      existingKeys.add(key);
      additions.push({
        id: buildWordId(entry.english),
        english: entry.english,
        turkish: entry.turkish,
        source: "custom",
      });
    }

    if (additions.length === 0) {
      return NextResponse.json(
        { error: "Girilen kelimeler zaten listede bulunuyor." },
        { status: 400 }
      );
    }

    addedCount = additions.length;
    nextWords = [...additions, ...current];
  } else if (action === "toggle_unit_word") {
    const raw = body.word;
    const english = typeof raw?.english === "string" ? raw.english.trim() : "";
    if (!english) {
      return NextResponse.json(
        { error: "Kelime bilgisi eksik." },
        { status: 400 }
      );
    }
    const key = english.toLowerCase();
    const existingIndex = current.findIndex(
      (w) => w.english.trim().toLowerCase() === key
    );

    if (existingIndex >= 0) {
      nextWords = current.filter((_, i) => i !== existingIndex);
      mode = "removed";
    } else {
      if (current.length >= MAX_PRONUNCIATION_WORDS) {
        return NextResponse.json(
          { error: `En fazla ${MAX_PRONUNCIATION_WORDS} kelime eklenebilir.` },
          { status: 400 }
        );
      }
      const newWord: TeacherPronunciationWord = {
        id: buildWordId(english),
        english: english.slice(0, 60),
        turkish:
          typeof raw?.turkish === "string" ? raw.turkish.trim().slice(0, 100) : "",
        source: "unit",
        unitSlug:
          typeof raw?.unitSlug === "string" ? raw.unitSlug.trim() : null,
        unitLabel:
          typeof raw?.unitLabel === "string" ? raw.unitLabel.trim() : null,
        phonetic:
          typeof raw?.phonetic === "string" ? raw.phonetic.trim() : null,
        exampleSentence:
          typeof raw?.exampleSentence === "string"
            ? raw.exampleSentence.trim()
            : null,
      };
      nextWords = [newWord, ...current];
      addedCount = 1;
      mode = "added";
    }
  } else if (action === "remove") {
    const english =
      typeof body.english === "string" ? body.english.trim().toLowerCase() : "";
    if (!english) {
      return NextResponse.json(
        { error: "Silinecek kelime belirtilmedi." },
        { status: 400 }
      );
    }
    nextWords = current.filter(
      (w) => w.english.trim().toLowerCase() !== english
    );
    mode = "removed";
  } else if (action === "clear_all") {
    nextWords = [];
    mode = "removed";
  } else {
    return NextResponse.json({ error: "Geçersiz işlem." }, { status: 400 });
  }

  const saved = await saveTeacherPronunciationPack({
    schoolId: teacher.school_id,
    teacherId: teacher.id,
    existingId: pack.activityId,
    words: nextWords,
  });

  if (!saved.ok) {
    return NextResponse.json(
      { error: "Telaffuz listesi kaydedilemedi." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    mode,
    addedCount,
    words: nextWords,
  });
}
