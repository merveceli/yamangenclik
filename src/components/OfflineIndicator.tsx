"use client";

import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

export default function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    queueMicrotask(() => setIsOnline(window.navigator.onLine));

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-[110] inline-flex items-center gap-2 rounded-full bg-amber-600 text-white px-4 py-2 text-xs font-extrabold shadow-lg border border-amber-400/50"
    >
      <WifiOff className="h-3.5 w-3.5" />
      <span>Çevrimdışı Mod — Kayıtlı içerikler kullanılıyor.</span>
    </div>
  );
}
