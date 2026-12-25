"use client";

import { useState } from "react";
import { Download, Share, X } from "lucide-react";
import { usePWAInstall } from "@/hooks/usePWAInstall";

export default function PWAInstallButton({
  variant = "dark",
}: {
  variant?: "dark" | "light";
}) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  const btnClass =
    variant === "light"
      ? "inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-[#F6F3EA] border border-white/20 px-3 py-2 text-xs font-extrabold transition cursor-pointer"
      : "inline-flex items-center gap-1.5 rounded-xl bg-[#202020] hover:bg-[#333333] text-[#F6F3EA] px-3 py-2 text-xs font-extrabold transition cursor-pointer";

  if (isInstallable) {
    return (
      <button type="button" onClick={install} className={btnClass}>
        <Download className="h-3.5 w-3.5 text-[#FF7139]" />
        Uygulama Olarak Yükle
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={btnClass}
        >
          <Download className="h-3.5 w-3.5 text-[#FF7139]" />
          Ana Ekrana Ekle
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#FFFDF7] border-2 border-[#202020] p-6 shadow-xl space-y-4">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-lg font-black text-[#202020]">
                  iPhone / iPad&apos;e Yükle
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Kapat"
                  className="rounded-lg p-1 text-[#5C5345] hover:bg-[#F6F3EA] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="space-y-2.5 text-sm font-medium text-[#3B352C] leading-relaxed">
                <li className="flex items-center gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FFF1EA] text-[#D44E18] text-xs font-black">
                    1
                  </span>
                  <span>
                    Safari alt çubuğundaki{" "}
                    <strong className="inline-flex items-center gap-1 text-[#202020]">
                      <Share className="h-3.5 w-3.5" /> Paylaş
                    </strong>{" "}
                    düğmesine dokunun.
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FFF1EA] text-[#D44E18] text-xs font-black">
                    2
                  </span>
                  <span>
                    Aşağı kaydırıp{" "}
                    <strong className="text-[#202020]">Ana Ekrana Ekle</strong>{" "}
                    seçeneğine dokunun.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full rounded-xl bg-[#202020] hover:bg-[#333333] text-[#F6F3EA] py-2.5 text-sm font-extrabold transition cursor-pointer"
              >
                Anladım
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
