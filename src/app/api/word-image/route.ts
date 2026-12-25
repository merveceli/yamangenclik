import { NextResponse, type NextRequest } from "next/server";
import { getStudentSession } from "@/lib/auth/student-session";
import {
  createSupabaseAdminClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";
import { findWordImageWithAI } from "@/lib/ai/find-word-image";

export async function POST(request: NextRequest) {
  let body: {
    english?: string;
    turkish?: string | null;
    exampleSentence?: string | null;
    flashcardId?: string | null;
    wordId?: string | null;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const english = body.english?.trim() ?? "";
  if (!english || english.length > 120) {
    return NextResponse.json(
      { error: "Geçerli bir İngilizce kelime gerekli." },
      { status: 400 }
    );
  }

  let session = null;
  try {
    session = await getStudentSession();
  } catch {
    session = null;
  }

  const canUseDb = Boolean(
    session && isSupabaseConfigured() && process.env.SUPABASE_SERVICE_ROLE_KEY
  );

  // If authenticated student + DB configured, check cached DB image_url first
  if (canUseDb && session && (body.flashcardId || body.wordId)) {
    try {
      const admin = createSupabaseAdminClient();
      if (body.flashcardId) {
        const { data: fcRow } = await admin
          .from("flashcards")
          .select("image_url")
          .eq("id", body.flashcardId)
          .maybeSingle();
        if (fcRow?.image_url) {
          return NextResponse.json({
            imageUrl: fcRow.image_url,
            source: "cached_db",
            alt: `${english} görseli`,
          });
        }
      }

      if (body.wordId) {
        const { data: wordRow } = await admin
          .from("words")
          .select("image_url")
          .eq("id", body.wordId)
          .eq("school_id", session.schoolId)
          .maybeSingle();
        if (wordRow?.image_url) {
          return NextResponse.json({
            imageUrl: wordRow.image_url,
            source: "cached_db",
            alt: `${english} görseli`,
          });
        }
      }
    } catch {
      // Proceed to live multi-source lookup if DB cache check fails
    }
  }

  const result = await findWordImageWithAI({
    english,
    turkish: body.turkish ?? null,
    exampleSentence: body.exampleSentence ?? null,
  });

  // Persist found image in Supabase when an authenticated student triggers it
  if (result.imageUrl && canUseDb && session && (body.flashcardId || body.wordId)) {
    try {
      const admin = createSupabaseAdminClient();
      if (body.flashcardId) {
        await admin
          .from("flashcards")
          .update({ image_url: result.imageUrl })
          .eq("id", body.flashcardId)
          .is("image_url", null);
      }
      if (body.wordId) {
        await admin
          .from("words")
          .update({ image_url: result.imageUrl })
          .eq("id", body.wordId)
          .eq("school_id", session.schoolId)
          .is("image_url", null);
      }
    } catch {
      // Non-fatal: still return the resolved image URL to the player
    }
  }

  return NextResponse.json(
    {
      imageUrl: result.imageUrl,
      source: result.source,
      alt: result.alt,
      queryUsed: result.queryUsed,
      attribution: result.attribution ?? null,
    },
    {
      headers: {
        "Cache-Control": "public, max-age=300",
      },
    }
  );
}
