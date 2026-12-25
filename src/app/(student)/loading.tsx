import { Loader2 } from "lucide-react";

export default function StudentLoading() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[55vh] p-6 gap-4">
      <div className="inline-flex items-center gap-2.5 rounded-2xl bg-[#FFFDF7] border border-[#DDD7C8] px-5 py-3 shadow-sm">
        <Loader2 className="h-5 w-5 animate-spin text-[#FF7139]" />
        <span className="text-sm font-extrabold text-[#202020]">
          Sayfa hazırlanıyor...
        </span>
      </div>
      <div className="w-full max-w-2xl grid sm:grid-cols-2 gap-4">
        <div className="h-28 rounded-2xl bg-white/80 border border-[#DDD7C8] animate-pulse" />
        <div className="h-28 rounded-2xl bg-white/80 border border-[#DDD7C8] animate-pulse" />
      </div>
    </div>
  );
}
