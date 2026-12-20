"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Hash, KeyRound, UserRound } from "lucide-react";
import SchoolLogo from "@/components/SchoolLogo";
import { CampusButton } from "@/components/ui/CampusPrimitives";
import { TR } from "@/content/tr";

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
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [schoolNumber, setSchoolNumber] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!firstName.trim() || !lastName.trim() || !schoolNumber.trim() || !pin.trim()) {
      setError("Ad, soyad, okul numarası ve PIN alanlarının tamamını doldur.");
      return;
    }

    if (!/^\d{4,6}$/.test(pin)) {
      setError("PIN 4-6 rakamdan oluşmalıdır.");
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
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          schoolNumber: schoolNumber.trim(),
          pin: pin.trim(),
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
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="firstName" className="block text-[14px] font-bold mb-1.5">Ad</label>
              <div className="relative">
                <UserRound className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input id="firstName" value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" className="w-full min-h-[44px] pl-10 pr-4 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)]" placeholder="Adın" />
              </div>
            </div>
            <div>
              <label htmlFor="lastName" className="block text-[14px] font-bold mb-1.5">Soyad</label>
              <div className="relative">
                <UserRound className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input id="lastName" value={lastName} onChange={(e) => setLastName(e.target.value)} autoComplete="family-name" className="w-full min-h-[44px] pl-10 pr-4 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)]" placeholder="Soyadın" />
              </div>
            </div>
          </div>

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

          {/* Ek doğrulama: her öğrenciye öğretmen tarafından verilen PIN */}
          <div>
            <label
              htmlFor="studentPin"
              className="block text-[14px] font-bold text-[var(--text-primary)] mb-1.5"
            >
              Öğrenci PIN&apos;i
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="studentPin"
                type="password"
                inputMode="numeric"
                minLength={4}
                maxLength={6}
                pattern="[0-9]{4,6}"
                autoComplete="current-password"
                placeholder="4-6 haneli PIN"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)] focus:border-[var(--school-red)] focus:outline-none text-[15px] font-semibold text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
            </div>
            <p className="mt-1.5 text-[14px] text-[var(--text-secondary)]">
              PIN&apos;ini unuttuysan İngilizce öğretmenine söyle.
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
            <ArrowRight className="w-4 h-4" />
          </CampusButton>
        </form>
      </div>
    </div>
  );
}
