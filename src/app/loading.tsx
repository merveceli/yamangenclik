import { Loader2 } from "lucide-react";

export default function GlobalLoading() {
  return (
    <div className="min-h-screen bg-[#F6F3EA] flex flex-col items-center justify-center p-6 gap-3">
      <div className="flex items-center gap-3 rounded-2xl bg-[#FFFDF7] border border-[#DDD7C8] px-5 py-3.5 shadow-sm">
        <Loader2 className="h-5 w-5 animate-spin text-[#FF7139]" />
        <span className="text-sm font-extrabold text-[#202020]">
          Yükleniyor, lütfen bekleyin...
        </span>
      </div>
    </div>
  );
}
