import { headers } from "next/headers";
import Link from "next/link";
import { getPublishedArcadePackById } from "@/lib/games/arcade-packs";
import SharedGamePlayerClient from "@/components/games/SharedGamePlayerClient";

export const dynamic = "force-dynamic";

export default async function SharedPublicGamePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const pack = await getPublishedArcadePackById(id);

  if (!pack) {
    return (
      <main className="min-h-screen bg-[#F6F3EA] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl bg-white border-2 border-[#202020] p-8 text-center space-y-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/school/logo.png"
            alt="Yaman Dede İmam Hatip Ortaokulu"
            referrerPolicy="no-referrer"
            className="w-16 h-16 mx-auto object-contain"
          />
          <h1 className="text-xl font-black text-[#202020]">
            Oyun Bulunamadı veya Gizlenmiş
          </h1>
          <p className="text-sm font-semibold text-[#6E6759]">
            Öğretmeniniz bu oyunu yayından kaldırmış veya bağlantı hatalı
            olabilir.
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#202020] text-[#F6F3EA] text-sm font-black"
          >
            Ana Sayfaya Dön
          </Link>
        </div>
      </main>
    );
  }

  const hdrs = await headers();
  const host =
    hdrs.get("x-forwarded-host") ?? hdrs.get("host") ?? "localhost:3000";
  const proto = hdrs.get("x-forwarded-proto") ?? "https";
  const shareUrl = `${proto}://${host}/oyun/${pack.id}`;

  return <SharedGamePlayerClient pack={pack} shareUrl={shareUrl} />;
}
