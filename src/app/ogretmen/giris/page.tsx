"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Mail, Lock, ArrowLeft, LogIn, Loader2 } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function TeacherLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const supabase = createSupabaseBrowserClient();
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (authError) {
        setError("E-posta veya şifre hatalı.");
        return;
      }

      router.push("/ogretmen");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Giriş sırasında bir hata oluştu."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#F6F3EA] flex flex-col">
      <div className="h-2 w-full bg-[#FF7139]" />

      <div className="flex-1 flex flex-col items-center justify-center p-5">
        <div className="w-full max-w-md mb-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-extrabold text-slate-600 hover:text-[#0F7A3E] transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Öğrenci Girişine Dön
          </Link>
        </div>

        <div className="w-full max-w-md bg-[#FFFDF7] rounded-[14px] shadow-[7px_7px_0_rgba(32,32,32,0.12)] p-8 border border-[#202020] relative overflow-hidden">
          <div className="flex items-center gap-3.5 mb-6">
            <div className="w-12 h-12 rounded-2xl bg-white border-2 border-[#0F7A3E]/25 p-1 flex items-center justify-center shadow-sm shrink-0">
              <img
                src="/images/school/logo.png"
                alt="Yaman Gençlik"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <h1 className="font-display text-xl font-black text-slate-900">
                Öğretmen Paneli Girişi
              </h1>
              <p className="text-sm text-slate-500 font-semibold">
                Yaman Gençlik • Sınıf Yönetimi
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-extrabold text-slate-700 mb-1.5">
                E-posta Adresi
              </label>
              <div className="relative">
                <Mail className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ogretmen@okul.edu.tr"
                  className="w-full pl-11 pr-4 py-3 rounded-2xl border-2 border-slate-200 bg-slate-50/60 focus:bg-white focus:border-[#0F7A3E] focus:outline-none font-bold text-slate-900 transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-extrabold text-slate-700 mb-1.5">
                Şifre
              </label>
              <div className="relative">
                <Lock className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-11 pr-4 py-3 rounded-2xl border-2 border-slate-200 bg-slate-50/60 focus:bg-white focus:border-[#0F7A3E] focus:outline-none font-bold text-slate-900 transition"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-2xl bg-rose-50 border-2 border-rose-200 px-4 py-3 text-sm font-bold text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-2xl bg-[#0F7A3E] hover:bg-[#138D49] active:translate-y-0.5 disabled:opacity-70 text-white font-black border-b-4 border-[#09542A] flex items-center justify-center gap-2 shadow-lg shadow-emerald-900/15 transition-all cursor-pointer"
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <LogIn className="w-5 h-5" />
              )}
              {loading ? "Giriş Yapılıyor..." : "Giriş Yap"}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
