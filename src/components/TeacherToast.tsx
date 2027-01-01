"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import "./TeacherToast.css";

export type TeacherToastKind = "success" | "error" | "warning" | "info";

interface ToastEntry {
  id: number;
  kind: TeacherToastKind;
  message: string;
}

interface TeacherToastContextValue {
  showToast: (kind: TeacherToastKind, message: string, durationMs?: number) => void;
  dismissToast: (id: number) => void;
}

const NOOP_CONTEXT: TeacherToastContextValue = {
  showToast: () => {},
  dismissToast: () => {},
};

const TeacherToastContext = createContext<TeacherToastContextValue>(NOOP_CONTEXT);

export function useTeacherToast() {
  return useContext(TeacherToastContext);
}

export function TeacherToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastEntry[]>([]);
  const nextIdRef = useRef(1);
  const timersRef = useRef<Map<number, number>>(new Map());
  const recentRef = useRef<Map<string, number>>(new Map());

  const dismissToast = useCallback((id: number) => {
    const timer = timersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (kind: TeacherToastKind, message: string, durationMs?: number) => {
      const cleaned = String(message ?? "").trim();
      if (!cleaned) return;

      // Deduplicate identical messages triggered within 1.5s
      const dedupKey = `${kind}:${cleaned}`;
      const now = Date.now();
      const lastSeen = recentRef.current.get(dedupKey) ?? 0;
      if (now - lastSeen < 1500) return;
      recentRef.current.set(dedupKey, now);

      const id = nextIdRef.current++;
      setToasts((prev) => {
        const filtered = prev.filter((t) => !(t.kind === kind && t.message === cleaned));
        return [...filtered.slice(-3), { id, kind, message: cleaned }];
      });

      const autoMs =
        durationMs ?? (kind === "error" ? 6000 : kind === "warning" ? 4800 : 3500);
      if (autoMs > 0) {
        const timer = window.setTimeout(() => dismissToast(id), autoMs);
        timersRef.current.set(id, timer);
      }
    },
    [dismissToast]
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const value = useMemo(
    () => ({ showToast, dismissToast }),
    [showToast, dismissToast]
  );

  return (
    <TeacherToastContext.Provider value={value}>
      {children}
      <div className="ttoast-region" aria-live="polite" aria-atomic="false">
        {toasts.map((toast) => {
          const isAlert = toast.kind === "error" || toast.kind === "warning";
          const Icon =
            toast.kind === "success"
              ? CheckCircle2
              : toast.kind === "error"
                ? XCircle
                : toast.kind === "warning"
                  ? AlertTriangle
                  : Info;

          return (
            <div
              key={toast.id}
              className={`ttoast-item is-${toast.kind}`}
              role={isAlert ? "alert" : "status"}
              aria-live={isAlert ? "assertive" : "polite"}
            >
              <Icon size={18} className="ttoast-icon" aria-hidden="true" />
              <div className="ttoast-message">{toast.message}</div>
              <button
                type="button"
                className="ttoast-close"
                aria-label="Bildirimi kapat"
                onClick={() => dismissToast(toast.id)}
              >
                <X size={16} />
              </button>
            </div>
          );
        })}
      </div>
    </TeacherToastContext.Provider>
  );
}
