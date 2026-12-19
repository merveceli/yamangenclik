"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Hash, KeyRound, Check } from "lucide-react";
import SchoolLogo from "@/components/SchoolLogo";
import { CampusButton } from "@/components/ui/CampusPrimitives";
import { TR } from "@/content/tr";

interface ClassOption {
  id: string;
  name: string;
  label: string | null;
}

export default function StudentLoginForm({
  classes,
  configured,
}: {
  classes: ClassOption[];
  configured: boolean;
}) {
  const router = useRouter();
  const [selectedClassId, setSelectedClassId] = useState<string>(
    classes[0]?.id ?? ""
  );
  const [schoolNumber, setSchoolNumber] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!selectedClassId || !schoolNumber.trim() || !password.trim()) {
      setError(TR.login.missingFields);
      return;
    }

    if (selectedClassId.startsWith("demo-") || !configured) {
      router.push("/panel");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/student-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classId: selectedClassId,
          schoolNumber: schoolNumber.trim(),
          password: password.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? TR.login.loginFailed);
        return;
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
    <div className="relative z-[1] w-full max-w-md text-[var(--text-primary)] rounded-[24px] border border-white/20 bg-[rgba(20,15,38,0.62)] shadow-[0_24px_60px_rgba(8,6,20,0.45)] backdrop-blur-xl overflow-hidden">
      <div className="h-1.5 w-full bg-gradient-to-r from-[#f5b971] via-[#8c62f7] to-[#9fd7ff]" />

      <div className="p-6 sm:p-7">
        <div className="flex items-center gap-3.5 mb-6">
          <SchoolLogo size="md" />
          <div>
            <h2 className="font-display text-xl font-extrabold text-[var(--text-primary)] leading-tight">
              {TR.login.title}
            </h2>
            <p className="text-[14px] text-[var(--text-secondary)] mt-0.5">
              {TR.login.subtitle}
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
          {/* 1. Sınıf Seçimi */}
          <div>
            <label className="block text-[14px] font-bold text-[var(--text-primary)] mb-2">
              {TR.login.classLabel}
            </label>
            {classes.length === 0 ? (
              <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--border-strong)] p-4 text-center text-[14px] text-[var(--text-secondary)]">
                {TR.login.noClasses}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                {classes.map((cls) => {
                  const isSelected = selectedClassId === cls.id;
                  return (
                    <button
                      key={cls.id}
                      type="button"
                      onClick={() => setSelectedClassId(cls.id)}
                      aria-pressed={isSelected}
                      className={`min-h-[48px] relative rounded-[var(--radius-md)] px-3.5 py-2.5 text-left transition-all border cursor-pointer flex items-center justify-between gap-2 ${
                        isSelected
                          ? "border-[var(--logo-green)] bg-[var(--logo-green-soft)] text-[var(--logo-green)]"
                          : "border-[var(--border-crisp)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <div>
                        <div className="font-display font-extrabold text-[15px] leading-tight">
                          {cls.name}
                        </div>
                        {cls.label && (
                          <div className="text-[14px] text-[var(--text-secondary)] leading-tight mt-0.5">
                            {cls.label}
                          </div>
                        )}
                      </div>
                      {isSelected && (
                        <Check className="w-4 h-4 text-[var(--logo-green)] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 2. Öğrenci Numarası */}
          <div>
            <label
              htmlFor="schoolNumber"
              className="block text-[14px] font-bold text-[var(--text-primary)] mb-1.5"
            >
              {TR.login.numberLabel}
            </label>
            <div className="relative">
              <Hash className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="schoolNumber"
                type="text"
                inputMode="numeric"
                autoComplete="username"
                placeholder={TR.login.numberPlaceholder}
                value={schoolNumber}
                onChange={(e) => setSchoolNumber(e.target.value)}
                className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)] focus:border-[var(--school-red)] focus:outline-none text-[15px] font-semibold text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
            </div>
          </div>

          {/* 3. Şifre */}
          <div>
            <label
              htmlFor="studentPassword"
              className="block text-[14px] font-bold text-[var(--text-primary)] mb-1.5"
            >
              {TR.login.passwordLabel}
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="studentPassword"
                type="password"
                autoComplete="current-password"
                placeholder={TR.login.passwordPlaceholder}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)] focus:border-[var(--school-red)] focus:outline-none text-[15px] font-semibold text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
            </div>
            <p className="mt-1.5 text-[14px] text-[var(--text-secondary)]">
              {TR.login.forgotPassword}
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
            disabled={loading || classes.length === 0}
            className="w-full py-3.5 text-[16px]"
          >
            <span>{loading ? TR.login.submitting : TR.login.submit}</span>
            <ArrowRight className="w-4 h-4" />
          </CampusButton>
        </form>
      </div>
    </div>
  );
}
