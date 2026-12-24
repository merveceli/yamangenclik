"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

export default function StudentLogoutButton() {
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/student-logout", { method: "POST" });
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("yaman_student_profile");
    }
    router.push("/");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      className="inline-flex items-center gap-2 px-3.5 py-2 text-[12px] font-extrabold uppercase tracking-[0.06em] transition cursor-pointer"
      style={{
        borderRadius: "8px",
        background: "transparent",
        border: "1px solid rgba(32, 32, 32, 0.22)",
        color: "#202020",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = "#202020";
        e.currentTarget.style.borderColor = "#202020";
        e.currentTarget.style.color = "#F6F3EA";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = "transparent";
        e.currentTarget.style.borderColor = "rgba(32, 32, 32, 0.22)";
        e.currentTarget.style.color = "#202020";
      }}
    >
      <span>Çıkış</span>
      <LogOut className="h-3.5 w-3.5" />
    </button>
  );
}
