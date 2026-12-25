"use client";

import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Heart } from "lucide-react";

const STORAGE_KEY = "yg_teacher_vefa_note_collapsed_v1";

export default function TeacherTributeNote() {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(STORAGE_KEY) === "1") {
        queueMicrotask(() => setCollapsed(true));
      }
    } catch {
      // Ignore storage read errors
    }
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        if (next) {
          window.localStorage.setItem(STORAGE_KEY, "1");
        } else {
          window.localStorage.removeItem(STORAGE_KEY);
        }
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  };

  if (collapsed) {
    return (
      <section aria-label="Hasan Kılınç hocaya teşekkür notu">
        <button
          type="button"
          onClick={toggleCollapsed}
          className="w-full flex items-center justify-between gap-4 rounded-[18px] bg-[#FFFDF7] border border-[#DFD5C0] px-5 py-3 text-left shadow-sm hover:border-[#FF7139] transition cursor-pointer group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FFF1EA] text-[#D44E18] border border-[#F5CEBA]">
              <Heart className="h-4 w-4" />
            </span>
            <p className="text-sm font-extrabold text-[#202020] truncate">
              Değerli Hasan Kılınç Hocam&apos;a Küçük Bir Not
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#F6F3EA] px-3 py-1.5 text-xs font-bold text-[#202020] group-hover:bg-[#FFF1EA] group-hover:text-[#D44E18] transition">
            Oku
            <ChevronDown className="h-3.5 w-3.5" />
          </span>
        </button>
      </section>
    );
  }

  return (
    <section
      aria-label="Hasan Kılınç hocaya teşekkür notu"
      className="relative overflow-hidden rounded-[20px] bg-[#FFFDF7] border border-[#E2D6BE] shadow-sm"
    >
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-1.5 bg-[#FF7139]"
      />

      <div className="pl-6 pr-5 py-5 sm:pl-8 sm:pr-7 sm:py-6 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#B84314]">
              <Heart className="h-3.5 w-3.5 fill-[#D44E18]/15" />
              Teşekkür Notu
            </span>
            <h2 className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-[#202020]">
              Değerli Hasan Kılınç Hocam,
            </h2>
          </div>

          <button
            type="button"
            onClick={toggleCollapsed}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#DFD5C0] bg-[#F6F3EA] px-2.5 py-1 text-xs font-bold text-[#4A4338] hover:border-[#202020] hover:text-[#202020] transition cursor-pointer"
          >
            Küçült
            <ChevronUp className="h-3.5 w-3.5" />
          </button>
        </div>

        <p className="max-w-2xl text-[15px] leading-relaxed font-medium text-[#3B352C]">
          Bu projeyi hazırlarken her detayına severek emek verdim; size olan
          saygım ve değerimden dolayı bu çalışmanın hem sizin işinizi
          kolaylaştırmasını hem de öğrencilerin keyifle faydalanmasını istedim.
          Emeğiniz için çok teşekkürler, iyi ki varsınız hocam.
        </p>

        <p className="font-serif text-sm font-bold text-[#5C5345] text-right pt-1">
          Saygı ve sevgiyle, eski bir öğrenciniz
        </p>
      </div>
    </section>
  );
}
