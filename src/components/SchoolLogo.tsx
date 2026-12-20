import React from "react";
import { TR } from "@/content/tr";

interface SchoolLogoProps {
  /** sm: 44px, md: 64px, lg: 160px (maks. 200px kuralına uygun) */
  size?: "sm" | "md" | "lg";
  /** Koyu zeminde beyaz rozet/plaka içinde gösterir */
  onDark?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: "w-11 h-11 p-1 rounded-[10px]",
  md: "w-16 h-16 p-1.5 rounded-[14px]",
  lg: "w-40 h-40 p-2.5 rounded-[20px]",
} as const;

/**
 * Yaman Dede İmam Hatip Ortaokulu resmi logosu.
 * Kurallar: Yeniden çizilmez, rengi değiştirilmez, gerilmez.
 * Vektör sürümü geldiğinde yalnızca bu dosyadaki src güncellenir.
 */
export default function SchoolLogo({
  size = "sm",
  onDark = false,
  className = "",
}: SchoolLogoProps) {
  return (
    <div
      className={`inline-flex items-center justify-center shrink-0 bg-white overflow-hidden ${
        onDark
          ? "border-2 border-white shadow-sm"
          : "border border-[var(--border-crisp)]"
      } ${SIZE_MAP[size]} ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/school/logo.png"
        alt={TR.brand.schoolFull}
        className="w-full h-full object-contain select-none"
        draggable={false}
      />
    </div>
  );
}
