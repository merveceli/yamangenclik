import { createSupabaseAdminClient } from "@/lib/supabase/server";

const AUDIO_BUCKET = "word-audio";

/**
 * Generates and caches an MP3 pronunciation in Supabase Storage (`word-audio` bucket).
 * Returns public URL on success, or null if storage/TTS is unavailable (client falls back to Web Speech API).
 */
export async function generateAndStoreWordAudio(
  wordId: string,
  englishText: string
): Promise<string | null> {
  try {
    const cleanWord = englishText.trim().toLowerCase();
    if (!cleanWord) return null;

    const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(
      cleanWord
    )}&tl=en&client=tw-ob`;

    const res = await fetch(ttsUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0",
      },
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) return null;
    const arrayBuffer = await res.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const admin = createSupabaseAdminClient();
    const filePath = `${wordId}.mp3`;

    const { error: uploadError } = await admin.storage
      .from(AUDIO_BUCKET)
      .upload(filePath, buffer, {
        contentType: "audio/mpeg",
        cacheControl: "31536000",
        upsert: true,
      });

    if (uploadError) {
      return null;
    }

    const { data } = admin.storage.from(AUDIO_BUCKET).getPublicUrl(filePath);
    return data?.publicUrl ?? null;
  } catch {
    return null;
  }
}
