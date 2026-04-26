"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { I } from "@/components/icons";
import { useToast } from "@/components/toast";

type Props = {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  lastSync: number;
};

export function Header({ title, subtitle, right, lastSync }: Props) {
  const toast = useToast();
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  const ago = useMemo(() => {
    const s = Math.max(0, Math.floor((now - lastSync) / 1000));
    if (s < 60) return `hace ${s}s`;
    const m = Math.floor(s / 60);
    if (m < 60) return `hace ${m} min`;
    const h = Math.floor(m / 60);
    return `hace ${h}h`;
  }, [now, lastSync]);

  const onRefresh = () => {
    toast({ message: "Actualizando precios…", kind: "info" });
    // Trigger a soft refresh by reloading the route data.
    if (typeof window !== "undefined") window.location.reload();
  };

  return (
    <header
      style={{
        height: 56,
        padding: "0 24px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        borderBottom: "1px solid var(--border)",
        background: "var(--bg)",
        flexShrink: 0,
      }}
    >
      <div>
        <div style={{ fontSize: 15, fontWeight: 600, letterSpacing: "-.005em" }}>
          {title}
        </div>
        {subtitle && (
          <div style={{ fontSize: 12, color: "var(--text-2)", marginTop: 2 }}>
            {subtitle}
          </div>
        )}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        {right}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            fontSize: 12,
            color: "var(--text-2)",
          }}
        >
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: 999,
              background: "var(--pos)",
            }}
          />
          <span>
            Precios actualizados <span className="num">{ago}</span>
          </span>
          <button
            onClick={onRefresh}
            className="btn ghost sm"
            style={{
              padding: 0,
              width: 26,
              justifyContent: "center",
              borderColor: "transparent",
            }}
            title="Recargar"
          >
            <I.Refresh size={13} />
          </button>
        </div>
      </div>
    </header>
  );
}
