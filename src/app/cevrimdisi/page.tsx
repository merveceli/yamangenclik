"use client";

import Link from "next/link";
import { WifiOff, RefreshCw, Home } from "lucide-react";

export default function OfflinePage() {
  return (
    <main className="min-h-screen bg-[#F6F3EA] flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-[22px] bg-[#FFFDF7] border-2 border-[#202020] shadow-[7px_7px_0_rgba(32,32,32,0.12)] p-8 text-center space-y-5">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FFF1EA] text-[#D44E18] border border-[#F5CEBA]">
          <WifiOff className="h-8 w-8" />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-black text-[#202020]">
            İnternet Bağlantısı Yok
          </h1>
          <p className="text-sm font-medium text-[#5C5345] leading-relaxed">
            Şu an çevrimdışı görünüyorsunuz. Daha önce açtığınız sayfalar ve
            kaydedilmiş kelime görselleri cihazınızda önbellekte tutulur; ancak
            giriş yapma, puan kaydetme, yapay zekâ ve canlı yarışma için
            internet bağlantısı gerekir.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#202020] hover:bg-[#333333] text-[#F6F3EA] px-4 py-3 text-sm font-extrabold transition cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" />
            Tekrar Dene
          </button>
          <Link
            href="/"
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#F6F3EA] hover:bg-[#EAE3D2] text-[#202020] border border-[#DDD7C8] px-4 py-3 text-sm font-extrabold transition"
          >
            <Home className="h-4 w-4" />
            Ana Sayfa
          </Link>
        </div>
      </div>
    </main>
  );
}
