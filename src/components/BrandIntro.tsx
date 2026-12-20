"use client";

import React, { useEffect, useRef, useState } from "react";
import SchoolLogo from "@/components/SchoolLogo";

const SESSION_KEY = "yd_intro_seen_v1";

const PRELOAD_ASSETS = [
  "/images/school/logo.png",
  "/masqot/owl_base.png",
  "/masqot/item_london_scarf.png",
  "/images/games/01-balloon-pop.png",
  "/images/games/02-whack-a-mole.png",
];

export default function BrandIntro() {
  const [visible, setVisible] = useState(false);
  const [closing, setClosing] = useState(false);
  const [progress, setProgress] = useState(12);
  const [reducedMotion, setReducedMotion] = useState(false);
  const skipBtnRef = useRef<HTMLButtonElement | null>(null);
  const closedRef = useRef(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(SESSION_KEY) === "1") {
        return;
      }
    } catch {
      return;
    }

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const isReduced = mq.matches;
    queueMicrotask(() => {
      setReducedMotion(isReduced);
      setVisible(true);
    });

    const triggerClose = () => {
      if (closedRef.current) return;
      closedRef.current = true;
      try {
        sessionStorage.setItem(SESSION_KEY, "1");
      } catch {
        // ignore
      }
      setClosing(true);
      window.setTimeout(() => {
        setVisible(false);
        const firstFocusable = document.querySelector<HTMLElement>(
          "main a, main button, main input, header a, header button"
        );
        firstFocusable?.focus();
      }, isReduced ? 250 : 500);
    };

    if (isReduced) {
      const t = window.setTimeout(triggerClose, 800);
      return () => window.clearTimeout(t);
    }

    let loadedCount = 0;
    const totalTasks = PRELOAD_ASSETS.length + 1; // +1 for document.fonts.ready

    const updateProgress = () => {
      loadedCount += 1;
      const pct = Math.min(100, Math.round((loadedCount / totalTasks) * 100));
      setProgress((prev) => Math.max(prev, pct));
    };

    PRELOAD_ASSETS.forEach((src) => {
      const img = new Image();
      img.onload = updateProgress;
      img.onerror = updateProgress;
      img.src = src;
    });

    if (document.fonts?.ready) {
      document.fonts.ready.then(updateProgress).catch(updateProgress);
    } else {
      updateProgress();
    }

    // En az 2.0 sn, en fazla 3.0 sn (+0.5 sn perde = max 3.5 sn)
    const minTimer = window.setTimeout(() => {
      setProgress(100);
      window.setTimeout(triggerClose, 350);
    }, 2200);

    const maxTimer = window.setTimeout(triggerClose, 3000);

    return () => {
      window.clearTimeout(minTimer);
      window.clearTimeout(maxTimer);
    };
  }, []);

  useEffect(() => {
    if (!visible) return;
    skipBtnRef.current?.focus();

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleSkip();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [visible]);

  function handleSkip() {
    if (closedRef.current) return;
    closedRef.current = true;
    try {
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      // ignore
    }
    setClosing(true);
    window.setTimeout(() => {
      setVisible(false);
      const firstFocusable = document.querySelector<HTMLElement>(
        "main a, main button, main input, header a, header button"
      );
      firstFocusable?.focus();
    }, reducedMotion ? 200 : 500);
  }

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      onClick={handleSkip}
      className={`fixed inset-0 z-[100] overflow-hidden select-none flex flex-col items-center justify-center ${
        reducedMotion
          ? `bg-[var(--logo-green)] transition-opacity duration-300 ${
              closing ? "opacity-0" : "opacity-100"
            }`
          : ""
      }`}
    >
      {/* Sol ve Sağ Yarım Perdeler */}
      {!reducedMotion && (
        <>
          <div
            className={`absolute inset-y-0 left-0 w-1/2 bg-[var(--school-red)] transition-transform duration-500 ease-in-out z-0 ${
              closing ? "-translate-x-full" : "translate-x-0"
            }`}
          />
          <div
            className={`absolute inset-y-0 right-0 w-1/2 bg-[var(--logo-green)] transition-transform duration-500 ease-in-out z-0 ${
              closing ? "translate-x-full" : "translate-x-0"
            }`}
          />
          {/* 0-0.4 sn tam ekran yeşil + yumuşak ışık dairesi */}
          <div
            className={`absolute inset-0 bg-[var(--logo-green)] transition-opacity duration-500 z-10 ${
              closing ? "opacity-0" : "opacity-100"
            }`}
          >
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[380px] h-[380px] rounded-full bg-white/10 blur-3xl pointer-events-none" />
            <div className="absolute -left-16 -top-16 w-64 h-64 rounded-full border border-white/10 pointer-events-none" />
            <div className="absolute -right-20 bottom-[-5rem] w-72 h-72 rounded-full border border-white/10 pointer-events-none" />
          </div>
        </>
      )}

      {/* Her zaman görünür Geç butonu */}
      <button
        ref={skipBtnRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleSkip();
        }}
        className="absolute top-5 right-5 z-30 min-h-[44px] min-w-[44px] px-4 py-2 rounded-[var(--radius-md)] bg-black/30 hover:bg-black/45 border border-white/25 text-white text-[14px] font-bold transition cursor-pointer"
      >
        Geç
      </button>

      {/* Merkez İçerik */}
      <div
        className={`relative z-20 flex flex-col items-center text-center px-6 transition-opacity duration-300 ${
          closing ? "opacity-0" : "opacity-100"
        }`}
      >
        {/* 0.4-1.2 sn: Okul Logosu */}
        <div
          className="relative transition-all duration-700"
          style={{
            animation: reducedMotion ? "none" : "intro-logo-in 0.8s ease-out both",
          }}
        >
          <div className="absolute inset-[-12px] rounded-[28px] border border-white/20 bg-white/5 shadow-[0_16px_50px_rgba(0,0,0,0.18)]" />
          <SchoolLogo
            size="lg"
            onDark
            className="relative w-[132px] h-[132px] sm:w-[160px] sm:h-[160px]"
          />
        </div>

        {/* 1.0-1.8 sn: Yaman Gençlik + okul adı */}
        <div
          className="mt-5 max-w-[min(90vw,520px)] space-y-2"
          style={{
            animation: reducedMotion ? "none" : "intro-text-in 0.7s 0.4s ease-out both",
          }}
        >
          <div className="font-display text-[28px] sm:text-[38px] font-extrabold text-white tracking-[-0.035em] leading-none">
            Yaman Gençlik
          </div>
          <div className="text-[13px] sm:text-[15px] font-bold text-white/85 leading-snug">
            Yaman Dede İmam Hatip Ortaokulu
          </div>
          <div className="inline-block px-4 py-1.5 mt-1 rounded-full bg-[var(--school-red)] text-white text-[13px] font-extrabold shadow-[0_8px_24px_rgba(92,10,22,0.28)]">
            English Studio
          </div>
        </div>

      </div>

      {/* Altta ince gerçek önyükleme çubuğu */}
      {!reducedMotion && (
        <div
          className={`absolute bottom-8 left-1/2 -translate-x-1/2 w-56 h-1.5 rounded-full bg-white/20 overflow-hidden z-20 transition-opacity duration-300 ${
            closing ? "opacity-0" : "opacity-100"
          }`}
        >
          <div
            className="h-full bg-white rounded-full transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      <style jsx>{`
        @keyframes intro-logo-in {
          from {
            opacity: 0;
            transform: scale(0.85);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }
        @keyframes intro-text-in {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes intro-owl-up {
          from {
            opacity: 0;
            transform: translateY(40px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  );
}
