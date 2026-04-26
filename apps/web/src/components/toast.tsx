"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";

type ToastKind = "info" | "pos" | "neg" | "warn";
type ToastInput = { message: string; kind?: ToastKind; ttl?: number };
type ToastItem = { id: string; message: string; kind: ToastKind; ttl: number };

const ToastCtx = createContext<((t: ToastInput) => void) | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<ToastItem[]>([]);

  const push = useCallback((t: ToastInput) => {
    const id = Math.random().toString(36).slice(2);
    const item: ToastItem = { id, kind: "info", ttl: 2600, ...t };
    setList((l) => [...l, item]);
    setTimeout(
      () => setList((l) => l.filter((x) => x.id !== id)),
      item.ttl,
    );
  }, []);

  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toast-wrap">
        {list.map((t) => {
          const color =
            t.kind === "pos"
              ? "var(--pos)"
              : t.kind === "neg"
                ? "var(--neg)"
                : t.kind === "warn"
                  ? "var(--warn)"
                  : "var(--text-2)";
          return (
            <div key={t.id} className="toast">
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: 999,
                  background: color,
                }}
              />
              <span>{t.message}</span>
            </div>
          );
        })}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastCtx);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
