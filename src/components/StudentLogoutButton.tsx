"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

export default function StudentLogoutButton() {
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/student-logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <button
      onClick={handleLogout}
      className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-[#FFFDF7] hover:bg-[#FFFDF7] text-white text-sm font-bold shadow-sm transition cursor-pointer"
    >
      Çıkış Yap
      <LogOut className="w-4 h-4" />
    </button>
  );
}
