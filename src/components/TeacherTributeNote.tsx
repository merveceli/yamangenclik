"use client";

import { useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Feather,
  GraduationCap,
  Heart,
} from "lucide-react";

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
      <section aria-label="Hasan Kılınç hocaya vefa notu">
        <button
          type="button"
          onClick={toggleCollapsed}
          className="w-full flex items-center justify-between gap-4 rounded-[18px] bg-[#FFFDF7] border border-[#DFD5C0] px-5 py-3.5 text-left shadow-sm hover:border-[#FF7139] transition cursor-pointer group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFF1EA] text-[#D44E18] border border-[#F5CEBA]">
              <Feather className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-[#202020] truncate">
                Saygıdeğer Hasan Kılınç Hocam&apos;a Vefa Notu
              </p>
              <p className="text-xs font-medium text-[#6B6254] truncate">
                Eski bir öğrencinizden, bugün aynı sıranın velisinden küçük bir
                teşekkür mektubu.
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#F6F3EA] px-3 py-1.5 text-xs font-bold text-[#202020] group-hover:bg-[#FFF1EA] group-hover:text-[#D44E18] transition">
            Mektubu Oku
            <ChevronDown className="h-3.5 w-3.5" />
          </span>
        </button>
      </section>
    );
  }

  return (
    <section
      aria-label="Hasan Kılınç hocaya vefa notu"
      className="relative overflow-hidden rounded-[22px] bg-[#FFFDF7] border-2 border-[#E2D6BE] shadow-[6px_6px_0_rgba(32,32,32,0.06)]"
    >
      {/* Left stationery accent ribbon */}
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-[#FF7139] via-[#E59B52] to-[#C5EF54]"
      />

      <div className="pl-7 pr-6 py-6 sm:pl-9 sm:pr-8 sm:py-7">
        {/* Top metadata bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EDE4D3]">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF1EA] border border-[#F5CEBA] px-3 py-1 text-[11px] font-black uppercase tracking-wider text-[#B84314]">
              <Feather className="h-3.5 w-3.5" />
              Vefa Notu
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6B6254]">
              <GraduationCap className="h-3.5 w-3.5 text-[#8A7E6A]" />
              İstanbul Üniversitesi · Bilgisayar Programcılığı
            </span>
          </div>

          <button
            type="button"
            onClick={toggleCollapsed}
            className="inline-flex items-center gap-1 rounded-xl border border-[#DFD5C0] bg-[#F6F3EA] px-3 py-1.5 text-xs font-bold text-[#4A4338] hover:border-[#202020] hover:text-[#202020] transition cursor-pointer"
          >
            Küçült
            <ChevronUp className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Letter content */}
        <div className="mt-5 max-w-3xl space-y-3.5 text-[#2E2A24]">
          <h2 className="font-serif text-2xl sm:text-[26px] font-bold tracking-tight text-[#202020]">
            Saygıdeğer Hasan Kılınç Hocam,
          </h2>

          <p className="text-[15px] leading-relaxed font-medium text-[#3B352C]">
            Yıllar önce ortaokul sıralarında sizden İngilizce öğrenen bir
            öğrenciniz olarak bugün bu satırları yazarken tarif etmesi zor bir
            mutluluk ve gurur duyuyorum. Aradan geçen yıllarda sizin de mezun
            olduğunuz <strong className="font-bold text-[#202020]">İstanbul Üniversitesi</strong>&apos;nde{" "}
            <strong className="font-bold text-[#202020]">Bilgisayar Programcılığı</strong>{" "}
            eğitimimi tamamladım.
          </p>

          <p className="text-[15px] leading-relaxed font-medium text-[#3B352C]">
            Hayat öyle güzel bir daire çizdi ki şimdi kız kardeşim mezun olduğum
            bu okulda 5. sınıfa gidiyor; bir zamanlar benim oturduğum aynı
            sırada bugün o oturuyor ve ben de bu kapıdan bu kez bir veli olarak
            giriyorum. İki hafta önceki veli toplantımızda ihtiyacınızı
            dinlediğimde, hazır platformlardaki kısıtlı planların sizi ve
            öğrencilerimizi ne kadar sınırladığını görünce bu projeyi sizin için
            teklif etmek istedim.
          </p>

          <p className="text-[15px] leading-relaxed font-medium text-[#3B352C]">
            Hem mesleğimi hem de sizin derslerinizden bana kalan o güzel emeği
            bir araya getirip, aynı sıralarda oturan bu minik kardeşlerimize
            faydalı olacak bir araç üretmek benim için büyük bir zevkti.
            Yıllardır azalmayan öğretmenlik heyecanınız ve üzerimizdeki
            emeğiniz için yürekten teşekkür ederim.
          </p>
        </div>

        {/* Closing signature */}
        <div className="mt-6 pt-4 border-t border-[#EDE4D3] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#5C5345]">
            <Heart className="h-4 w-4 text-[#D44E18] fill-[#D44E18]/20 shrink-0" />
            <span>İyi ki varsınız hocam, nice güzel nesiller yetiştirmeniz dileğiyle.</span>
          </div>
          <div className="text-right">
            <p className="font-serif text-base font-bold text-[#202020]">
              Daima minnetle, eski bir öğrenciniz
            </p>
            <p className="text-xs font-semibold text-[#7A7060]">
              Bugün aynı 5. sınıf sırasının velisi
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
