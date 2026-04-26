"use client";

import { useFmt } from "@/components/locale";
import type { PortfolioDeltas } from "@/lib/types";

export function PortfolioDeltasGrid({ data }: { data: PortfolioDeltas }) {
  const fmt = useFmt();

  if (data.deltas.length === 0) {
    return (
      <div
        style={{
          padding: 24,
          textAlign: "center",
          color: "var(--text-3)",
          fontSize: 13,
        }}
      >
        Sin histórico aún. El primer snapshot se genera al editar holdings o cuando ejecute el cron diario (23:55 Europe/Madrid).
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 14, marginBottom: 14 }}>
        <span className="num" style={{ fontSize: 24, fontWeight: 600 }}>
          {fmt.usd(data.current, 0)}
        </span>
        {data.earliestDate && (
          <span style={{ fontSize: 11, color: "var(--text-3)" }}>
            histórico desde {data.earliestDate}
          </span>
        )}
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))",
          gap: 8,
        }}
      >
        {data.deltas.map((d) => {
          const pct = d.deltaPct ?? 0;
          const abs = d.deltaAbs ?? 0;
          const hasData = d.deltaPct != null;
          const color =
            !hasData
              ? "var(--text-3)"
              : pct > 0
                ? "var(--pos)"
                : pct < 0
                  ? "var(--neg)"
                  : "var(--text-2)";
          return (
            <div
              key={d.label}
              style={{
                padding: "10px 12px",
                borderRadius: "var(--r-sm)",
                border: "1px solid var(--border)",
                background: "var(--surface-2)",
                display: "flex",
                flexDirection: "column",
                gap: 2,
              }}
              title={d.refDate ? `Ref: ${d.refDate} = ${fmt.usd(d.refValue ?? 0, 0)}` : "Sin datos"}
            >
              <span
                style={{
                  fontSize: 10,
                  color: "var(--text-2)",
                  textTransform: "uppercase",
                  letterSpacing: ".06em",
                }}
              >
                {d.label}
              </span>
              <span
                className="num"
                style={{ fontSize: 16, fontWeight: 500, color }}
              >
                {hasData ? fmt.sign(pct, 2) : "—"}
              </span>
              <span className="num" style={{ fontSize: 11, color: "var(--text-3)" }}>
                {hasData ? fmt.signMoney(abs, "USD", 0) : ""}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
