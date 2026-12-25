import { Loader2 } from "lucide-react";

export default function TeacherLoading() {
  return (
    <main className="min-h-screen bg-[#F6F3EA]">
      <div className="bg-[#202020] px-6 py-5 border-b border-[#202020]">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="space-y-2">
            <div className="h-5 w-48 rounded-lg bg-white/15 animate-pulse" />
            <div className="h-3.5 w-32 rounded-lg bg-white/10 animate-pulse" />
          </div>
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-bold text-[#F6F3EA]">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FF7139]" />
            Yükleniyor...
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-8 space-y-6">
        <div className="h-36 rounded-[20px] bg-[#FFFDF7] border border-[#E2D6BE] animate-pulse" />
        <div className="grid sm:grid-cols-2 gap-5">
          <div className="h-28 rounded-[18px] bg-white border border-[#DDE2D6] animate-pulse" />
          <div className="h-28 rounded-[18px] bg-white border border-[#DDE2D6] animate-pulse" />
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="h-32 rounded-[18px] bg-white border border-[#DDE2D6] animate-pulse" />
          <div className="h-32 rounded-[18px] bg-white border border-[#DDE2D6] animate-pulse" />
          <div className="h-32 rounded-[18px] bg-white border border-[#DDE2D6] animate-pulse" />
        </div>
      </div>
    </main>
  );
}
