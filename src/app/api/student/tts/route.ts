import { NextResponse, type NextRequest } from "next/server";
import { getStudentSession } from "@/lib/auth/student-session";
import { getTeacherSession } from "@/lib/auth/teacher-session";

export const runtime = "nodejs";

const MAX_TEXT_LENGTH = 180;

export async function GET(request: NextRequest) {
  const [studentSession, teacherSession] = await Promise.all([
    getStudentSession(),
    getTeacherSession(),
  ]);

  if (!studentSession && !teacherSession) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  const rawText = request.nextUrl.searchParams.get("text") ?? "";
  const rawLang = request.nextUrl.searchParams.get("lang") ?? "en";

  const lang = rawLang === "tr" ? "tr" : "en";
  const cleaned = rawText
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_TEXT_LENGTH);

  if (!cleaned) {
    return NextResponse.json({ error: "Metin boş olamaz." }, { status: 400 });
  }

  const ttsUrl = new URL("https://translate.google.com/translate_tts");
  ttsUrl.searchParams.set("ie", "UTF-8");
  ttsUrl.searchParams.set("client", "tw-ob");
  ttsUrl.searchParams.set("tl", lang);
  ttsUrl.searchParams.set("q", cleaned);

  try {
    const upstream = await fetch(ttsUrl.toString(), {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; YamanGenclikStudio/1.0)",
        Accept: "audio/mpeg, audio/*;q=0.9",
      },
      signal: AbortSignal.timeout(4500),
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: "Ses servisi yanıt vermedi." },
        { status: 502 }
      );
    }

    const buffer = await upstream.arrayBuffer();
    if (buffer.byteLength === 0) {
      return NextResponse.json(
        { error: "Boş ses yanıtı." },
        { status: 502 }
      );
    }

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "public, max-age=86400, immutable",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Seslendirme şu an kullanılamıyor." },
      { status: 504 }
    );
  }
}
