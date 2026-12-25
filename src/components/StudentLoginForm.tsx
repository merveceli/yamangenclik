"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Hash, Loader2, UserRound } from "lucide-react";
import SchoolLogo from "@/components/SchoolLogo";
import { CampusButton } from "@/components/ui/CampusPrimitives";
import { TR } from "@/content/tr";

export const STUDENT_PROFILE_STORAGE_KEY = "yaman_student_profile";

interface ClassOption {
  id: string;
  name: string;
  label: string | null;
}

export default function StudentLoginForm({
  configured,
}: {
  classes: ClassOption[];
  configured: boolean;
}) {
  const router = useRouter();
  const [schoolNumber, setSchoolNumber] = useState("");
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const cleanedNumber = schoolNumber.trim();
    const cleanedName = fullName
      .trim()
      .replace(/\s+/g, " ")
      .toLocaleUpperCase("tr-TR");

    if (!cleanedNumber || !cleanedName) {
      setError("Okul numarası ve isim soyisim alanlarını doldur.");
      return;
    }

    if (!configured) {
      setError(TR.login.setupNoticeBody);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/student-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          schoolNumber: cleanedNumber,
          fullName: cleanedName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? TR.login.loginFailed);
        return;
      }

      if (data.student && typeof window !== "undefined") {
        window.localStorage.setItem(
          STUDENT_PROFILE_STORAGE_KEY,
          JSON.stringify(data.student)
        );
      }

      router.push("/panel");
      router.refresh();
    } catch {
      setError(TR.login.networkError);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative z-[1] w-full max-w-md text-white rounded-[24px] border border-white/25 bg-[rgba(16,20,28,0.68)] shadow-[0_24px_60px_rgba(8,12,20,0.45)] backdrop-blur-xl overflow-hidden">
      <div className="h-1.5 w-full bg-gradient-to-r from-[#FF7139] via-[#C5EF54] to-[#ffffff]" />

      <div className="p-6 sm:p-7">
        <div className="flex items-center gap-3.5 mb-6">
          <SchoolLogo size="md" onDark />
          <div>
            <h2 className="font-display text-xl font-extrabold text-white leading-tight">
              {TR.login.title}
            </h2>
            <p className="text-[14px] text-slate-200 mt-0.5">
              Okul numaranı ve isim soyisim bilgini gir.
            </p>
          </div>
        </div>

        {!configured && (
          <div className="mb-5 rounded-[var(--radius-md)] bg-[var(--owl-amber-soft)] border border-[var(--owl-amber)]/30 p-3.5 text-[14px] text-[#78350F] leading-relaxed">
            <strong>{TR.login.setupNoticeTitle}</strong>{" "}
            {TR.login.setupNoticeBody}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="schoolNumber"
              className="block text-[14px] font-bold text-slate-100 mb-1.5"
            >
              Okul Numaran
            </label>
            <div className="relative">
              <Hash className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="schoolNumber"
                type="text"
                inputMode="numeric"
                autoComplete="username"
                placeholder="Örn: 204"
                value={schoolNumber}
                onChange={(e) => setSchoolNumber(e.target.value)}
                className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-[var(--radius-md)] border border-white/70 bg-white focus:border-[#C5EF54] focus:outline-none text-[15px] font-semibold text-[#202020] placeholder:text-slate-400"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="fullName"
              className="block text-[14px] font-bold text-slate-100 mb-1.5"
            >
              İsim Soyisim
            </label>
            <div className="relative">
              <UserRound className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="fullName"
                type="text"
                autoComplete="name"
                placeholder="Örn: Hatice Kübra Demir"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-[var(--radius-md)] border border-white/70 bg-white focus:border-[#C5EF54] focus:outline-none text-[15px] font-semibold text-[#202020] placeholder:text-slate-400"
              />
            </div>
            <p className="mt-1.5 text-[13px] text-slate-200/90">
              Büyük/küçük harf fark etmez; Türkçe karakterleri doğru yazman yeterli.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-[var(--radius-md)] bg-[var(--school-red-soft)] border border-[var(--school-red)]/30 px-4 py-3 text-[14px] font-semibold text-[var(--school-red)]"
            >
              {error}
            </div>
          )}

          <CampusButton
            type="submit"
            variant="primary"
            disabled={loading || !configured}
            className="w-full py-3.5 text-[16px]"
          >
            <span>{loading ? TR.login.submitting : TR.login.submit}</span>
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ArrowRight className="w-4 h-4" />
            )}
          </CampusButton>
        </form>
      </div>
    </div>
  );
}
