import { UNIT_LESSONS } from "@/data/unitLessons";
import type { ArcadeGamePack, ArcadeGameTargetSlug } from "@/lib/games/arcade-pack-shared";

export interface ArcadeGameShareMeta {
  isGrammar: boolean;
  modeSlug: ArcadeGameTargetSlug;
  modeLabel: string;
  modeBadge: string;
  difficultyLabel: string;
  unitLabel: string | null;
  itemCount: number;
  itemCountLabel: string;
  notesPreview: string | null;
  ogTitle: string;
  ogDescription: string;
  altText: string;
  accentColor: string;
  previewItems: string[];
  cacheVersion: string;
}

const MODE_LABELS: Record<ArcadeGameTargetSlug, { label: string; badge: string; accent: string }> = {
  all: { label: "İngilizce Kelime Oyunu", badge: "5 Oyun Modu", accent: "#FF7139" },
  "balon-patlat": { label: "Balon Patlat", badge: "Balon Patlat", accent: "#FF7139" },
  "kostebek-yakala": { label: "Köstebek Yakala", badge: "Köstebek Yakala", accent: "#0F7A3E" },
  "labirent-avcisi": { label: "Labirent Avcısı", badge: "Labirent Avcısı", accent: "#D97706" },
  "ucak-yolculugu": { label: "Uçak Yolculuğu", badge: "Uçak Yolculuğu", accent: "#0E7490" },
  "hafiza-kartlari": { label: "Hafıza Kartları", badge: "Hafıza Kartları", accent: "#0F7A3E" },
  matching: { label: "Eşleştirme", badge: "Eşleştirme", accent: "#1D4ED8" },
  quiz_marathon: { label: "Quiz Maratonu", badge: "Quiz Maratonu", accent: "#7C3AED" },
  "bosluk-doldurma": { label: "Grammar Boşluk Doldurma", badge: "Grammar Testi", accent: "#FF7139" },
  word_search: { label: "Kelime Avı", badge: "Kelime Avı", accent: "#0E7490" },
  "bilgi-kartlari": { label: "Bilgi Kartları", badge: "Bilgi Kartları", accent: "#0F7A3E" },
  true_false: { label: "Doğru / Yanlış", badge: "Doğru / Yanlış", accent: "#2563EB" },
  ordering: { label: "Sıralama", badge: "Sıralama", accent: "#9333EA" },
  grouping: { label: "Gruplama", badge: "Gruplama", accent: "#059669" },
  crossword: { label: "Bulmaca", badge: "Çengel Bulmaca", accent: "#D97706" },
};

const DIFFICULTY_LABELS: Record<string, string> = {
  easy: "Kolay",
  medium: "Orta",
  hard: "Zor",
};

function truncate(text: string, maxLen: number): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, Math.max(0, maxLen - 1)).trimEnd()}…`;
}

export function getArcadeGameShareMeta(pack: ArcadeGamePack): ArcadeGameShareMeta {
  const isGrammar =
    pack.payload.mode === "grammar_fill" ||
    pack.payload.gameSlug === "bosluk-doldurma";

  const modeSlug: ArcadeGameTargetSlug = isGrammar
    ? "bosluk-doldurma"
    : pack.payload.gameSlug in MODE_LABELS
      ? pack.payload.gameSlug
      : "all";

  const modeInfo = MODE_LABELS[modeSlug];
  const difficultyLabel = DIFFICULTY_LABELS[pack.payload.difficulty] ?? "Kolay";

  const unitMeta = pack.payload.unitSlug
    ? UNIT_LESSONS.find((u) => u.slug === pack.payload.unitSlug)
    : undefined;
  const unitLabel = unitMeta
    ? `${unitMeta.number}. Ünite: ${unitMeta.titleTr}`
    : null;

  const itemCount = isGrammar
    ? (pack.payload.grammarQuestions?.length ?? pack.questionCount)
    : (pack.payload.words.length || pack.questionCount);
  const itemCountLabel = isGrammar ? `${itemCount} soru` : `${itemCount} kelime`;

  const rawNotes = pack.payload.notes?.replace(/\s+/g, " ").trim() || "";
  const notesPreview = rawNotes ? truncate(rawNotes, 90) : null;

  const baseTitle = truncate(pack.title, 48);
  const ogTitle =
    modeSlug !== "all" && !baseTitle.toLowerCase().includes(modeInfo.label.toLowerCase())
      ? `${baseTitle} – ${modeInfo.label} | EngTeach`
      : `${baseTitle} | EngTeach`;

  const detailParts = [
    unitLabel,
    itemCountLabel,
    isGrammar ? "5. Sınıf İngilizce" : `${difficultyLabel} seviye`,
  ].filter(Boolean) as string[];

  const summaryPrefix = detailParts.join(" · ");
  const ctaSuffix = "Telefonda veya bilgisayarda hemen oyna!";
  const ogDescription = truncate(
    notesPreview
      ? `${summaryPrefix}. ${notesPreview} ${ctaSuffix}`
      : `${summaryPrefix}. ${
          isGrammar
            ? "Boşlukları doldur, doğru cevabı anında gör."
            : "Eğlenerek İngilizce kelimeleri pekiştir."
        } ${ctaSuffix}`,
    160
  );

  const previewItems = isGrammar
    ? Array.from(
        new Set(
          (pack.payload.grammarQuestions ?? [])
            .map((q) => q.grammarTopic?.trim())
            .filter((t): t is string => Boolean(t))
        )
      )
        .slice(0, 3)
        .map((t) => truncate(t, 28))
    : pack.payload.words
        .slice(0, 3)
        .map((w) => truncate(`${w.en} — ${w.tr}`, 28));

  const altText = `${pack.title} (${modeInfo.label}, ${itemCountLabel}) – EngTeach`;

  const parsedDate = Date.parse(pack.createdAt);
  const cacheVersion = Number.isFinite(parsedDate)
    ? String(Math.floor(parsedDate / 1000))
    : "1";

  return {
    isGrammar,
    modeSlug,
    modeLabel: modeInfo.label,
    modeBadge: modeInfo.badge,
    difficultyLabel,
    unitLabel,
    itemCount,
    itemCountLabel,
    notesPreview,
    ogTitle,
    ogDescription,
    altText,
    accentColor: modeInfo.accent,
    previewItems,
    cacheVersion,
  };
}

export function resolvePublicOriginFromHeaders(hdrs: Headers): string {
  const configured = process.env.APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  const rawHost =
    hdrs.get("x-forwarded-host") ?? hdrs.get("host") ?? "localhost:3000";
  const host = rawHost.split(",")[0].trim() || "localhost:3000";
  const isLocal =
    host.startsWith("localhost") ||
    host.startsWith("127.0.0.1") ||
    host.startsWith("0.0.0.0");
  const rawProto = hdrs.get("x-forwarded-proto") ?? (isLocal ? "http" : "https");
  const proto = rawProto.split(",")[0].trim() || (isLocal ? "http" : "https");
  return `${proto}://${host}`;
}
