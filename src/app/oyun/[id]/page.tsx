import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import {
  getCrossUnitDistractorsForPack,
  getPublishedArcadePackById,
  parseArcadePackRow,
} from "@/lib/games/arcade-packs";
import { getStudentSession } from "@/lib/auth/student-session";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  getArcadeGameShareMeta,
  resolvePublicOriginFromHeaders,
} from "@/lib/games/share-meta";
import SharedGamePlayerClient from "@/components/games/SharedGamePlayerClient";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const [pack, hdrs] = await Promise.all([
    getPublishedArcadePackById(id),
    headers(),
  ]);

  const origin = resolvePublicOriginFromHeaders(hdrs);
  const shareUrl = `${origin}/oyun/${encodeURIComponent(id)}`;
  const metadataBase = (() => {
    try {
      return new URL(origin);
    } catch {
      return undefined;
    }
  })();

  if (!pack) {
    const fallbackOgImageUrl = `${origin}/api/og/game/${encodeURIComponent(id)}`;
    return {
      metadataBase,
      title: "Oyun Bulunamadı | Yaman Gençlik",
      description:
        "Bu oyun yayından kaldırılmış veya bağlantı hatalı olabilir. Yaman Gençlik English Studio oyunlarını keşfet.",
      robots: { index: false, follow: false },
      openGraph: {
        type: "website",
        locale: "tr_TR",
        siteName: "Yaman Gençlik | English Studio",
        url: shareUrl,
        title: "Oyun Bulunamadı | Yaman Gençlik",
        description:
          "Bu oyun yayından kaldırılmış veya bağlantı hatalı olabilir.",
        images: [
          {
            url: fallbackOgImageUrl,
            secureUrl: fallbackOgImageUrl.startsWith("https://")
              ? fallbackOgImageUrl
              : undefined,
            width: 1200,
            height: 630,
            type: "image/png",
            alt: "Yaman Gençlik | English Studio",
          },
        ],
      },
      twitter: {
        card: "summary_large_image",
        title: "Oyun Bulunamadı | Yaman Gençlik",
        description:
          "Bu oyun yayından kaldırılmış veya bağlantı hatalı olabilir.",
        images: [fallbackOgImageUrl],
      },
    };
  }

  const meta = getArcadeGameShareMeta(pack);
  const ogImageUrl = `${origin}/api/og/game/${encodeURIComponent(pack.id)}?v=${meta.cacheVersion}`;

  return {
    metadataBase,
    title: meta.ogTitle,
    description: meta.ogDescription,
    alternates: {
      canonical: shareUrl,
    },
    openGraph: {
      type: "website",
      locale: "tr_TR",
      siteName: "Yaman Gençlik | English Studio",
      url: shareUrl,
      title: meta.ogTitle,
      description: meta.ogDescription,
      images: [
        {
          url: ogImageUrl,
          secureUrl: ogImageUrl.startsWith("https://") ? ogImageUrl : undefined,
          width: 1200,
          height: 630,
          type: "image/png",
          alt: meta.altText,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: meta.ogTitle,
      description: meta.ogDescription,
      images: [ogImageUrl],
    },
  };
}

export default async function SharedPublicGamePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [publishedPack, teacher, student] = await Promise.all([
    getPublishedArcadePackById(id),
    getTeacherSession(),
    getStudentSession(),
  ]);

  let pack = publishedPack;
  if (!pack && teacher) {
    try {
      const admin = createSupabaseAdminClient();
      const { data: draftRow } = await admin
        .from("activities")
        .select(
          "id, title, description, type, target_class_ids, question_count, is_published, created_at, due_date, time_limit_sec"
        )
        .eq("id", id)
        .eq("school_id", teacher.school_id)
        .eq("type", "game")
        .maybeSingle();
      if (draftRow) {
        pack = parseArcadePackRow(draftRow);
      }
    } catch {
      pack = null;
    }
  }

  if (!pack) {
    return (
      <main className="min-h-screen bg-[#FAF5EE] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl bg-white border-2 border-[#E2DAC9] p-8 text-center space-y-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/school/logo.png"
            alt="Yaman Dede İmam Hatip Ortaokulu"
            referrerPolicy="no-referrer"
            className="w-16 h-16 mx-auto object-contain"
          />
          <h1 className="text-xl font-black text-[#232120]">
            Oyun Bulunamadı veya Gizlenmiş
          </h1>
          <p className="text-sm font-semibold text-[#6E5A46]">
            Öğretmeniniz bu oyunu yayından kaldırmış veya henüz yayınlamamış
            olabilir.
          </p>
          <Link href="/" className="yg-toy-btn yg-toy-btn--orange text-sm">
            Ana Sayfaya Dön
          </Link>
        </div>
      </main>
    );
  }

  // Soft class authorization check for logged-in students (never blocks teachers)
  if (
    !teacher &&
    student &&
    pack.targetClassIds.length > 0 &&
    !pack.targetClassIds.includes(student.classId)
  ) {
    return (
      <main className="min-h-screen bg-[#FAF5EE] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl bg-white border-2 border-[#E2DAC9] p-8 text-center space-y-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/school/logo.png"
            alt="Yaman Dede İmam Hatip Ortaokulu"
            referrerPolicy="no-referrer"
            className="w-16 h-16 mx-auto object-contain"
          />
          <h1 className="text-xl font-black text-[#232120]">
            Bu Etkinlik Sınıfınıza Atanmamış
          </h1>
          <p className="text-sm font-semibold text-[#6E5A46]">
            Bu etkinlik yalnızca öğretmeninizin seçtiği sınıf için yayınlandı.
          </p>
          <Link href="/oyunlar" className="yg-toy-btn yg-toy-btn--orange text-sm">
            Oyunlarıma Dön
          </Link>
        </div>
      </main>
    );
  }

  const [hdrs, distractors] = await Promise.all([
    headers(),
    getCrossUnitDistractorsForPack(pack),
  ]);
  const origin = resolvePublicOriginFromHeaders(hdrs);
  const shareUrl = `${origin}/oyun/${encodeURIComponent(pack.id)}`;
  const meta = getArcadeGameShareMeta(pack);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "LearningResource",
    name: pack.title,
    description: meta.ogDescription,
    url: shareUrl,
    inLanguage: "tr",
    learningResourceType: meta.modeLabel,
    educationalLevel: "5. Sınıf",
    isAccessibleForFree: true,
    provider: {
      "@type": "Organization",
      name: "Yaman Dede İmam Hatip Ortaokulu – Yaman Gençlik English Studio",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <SharedGamePlayerClient
        pack={pack}
        distractors={distractors}
        shareUrl={shareUrl}
      />
    </>
  );
}
