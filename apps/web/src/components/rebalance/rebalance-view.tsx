"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { I } from "@/components/icons";
import { useToast } from "@/components/toast";
import { useFmt } from "@/components/locale";
import { setTargets } from "@/lib/actions";
import type { Holding } from "@/lib/types";

type Row = { id: string; target: number; tol: number };

export function RebalanceView({ holdings }: { holdings: Holding[] }) {
  const toast = useToast();
  const router = useRouter();
  const fmt = useFmt();
  const [, startTransition] = useTransition();
  const [rows, setRows] = useState<Row[]>(() =>
    holdings.map((h) => ({ id: h.id, target: h.target, tol: h.tol })),
  );
  // Snapshot taken at drag-start so others scale relative to original
  // weights — preserves ratios when user drags through 100% and back.
  const dragSnapshotRef = useRef<Row[] | null>(null);

  const total = useMemo(
    () => holdings.reduce((s, h) => s + h.qty * h.price, 0),
    [holdings],
  );

  const sumTargets = rows.reduce((s, r) => s + r.target, 0);
  const dirty = rows.some((r, i) => r.target !== holdings[i]?.target || r.tol !== holdings[i]?.tol);
  const valid = Math.abs(sumTargets - 100) < 0.5;

  const setRow = (id: string, patch: Partial<Row>) => {
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  // Move a target and redistribute the delta across the other rows so sum
  // stays 100. If `useSnapshot` is true and a drag snapshot exists, others
  // scale relative to that snapshot — preserves ratios across the drag and
  // lets users return to original weights after passing through 100%.
  const setTargetRedistribute = (id: string, raw: number, useSnapshot = false) => {
    const newT = Math.max(0, Math.min(100, raw));
    setRows((rs) => {
      const base = useSnapshot && dragSnapshotRef.current ? dragSnapshotRef.current : rs;
      const idx = base.findIndex((r) => r.id === id);
      if (idx < 0) return rs;
      const others = base.filter((_, i) => i !== idx);
      const sumOthers = others.reduce((s, r) => s + r.target, 0);
      const remaining = 100 - newT;

      let next: Row[];
      if (others.length === 0) {
        next = base.map((r) => ({ ...r, target: 100 }));
      } else if (sumOthers <= 0.0001) {
        const each = remaining / others.length;
        next = base.map((r) =>
          r.id === id ? { ...r, target: newT } : { ...r, target: each },
        );
      } else {
        const factor = remaining / sumOthers;
        next = base.map((r) =>
          r.id === id ? { ...r, target: newT } : { ...r, target: Math.max(0, r.target * factor) },
        );
      }

      // Round to 0.1.
      next = next.map((r) => ({ ...r, target: Math.round(r.target * 10) / 10 }));

      // Absorb rounding drift in the largest non-edited row.
      const drift = 100 - next.reduce((s, r) => s + r.target, 0);
      if (Math.abs(drift) > 0.0001) {
        let absorbIdx = -1;
        let max = -1;
        for (let i = 0; i < next.length; i++) {
          if (i === idx) continue;
          if (next[i].target > max) {
            max = next[i].target;
            absorbIdx = i;
          }
        }
        if (absorbIdx >= 0) {
          next[absorbIdx] = {
            ...next[absorbIdx],
            target: Math.max(
              0,
              Math.round((next[absorbIdx].target + drift) * 10) / 10,
            ),
          };
        }
      }
      return next;
    });
  };

  const onSliderDown = () => {
    dragSnapshotRef.current = rows.map((r) => ({ ...r }));
  };
  const onSliderUp = () => {
    dragSnapshotRef.current = null;
  };

  const reset = () => {
    setRows(holdings.map((h) => ({ id: h.id, target: h.target, tol: h.tol })));
  };

  const hasAITargets = holdings.some((h) => h.aiTarget != null);
  const loadAI = () => {
    const next = holdings.map((h) => ({
      id: h.id,
      target: h.aiTarget ?? h.target,
      tol: h.tol,
    }));
    // Re-normalize to 100% in case AI targets don't quite sum.
    const sum = next.reduce((s, r) => s + r.target, 0);
    if (sum > 0 && Math.abs(sum - 100) > 0.5) {
      const factor = 100 / sum;
      next.forEach((r) => (r.target = Math.round(r.target * factor * 10) / 10));
    }
    setRows(next);
  };

  const save = () => {
    if (!valid) {
      toast({ message: `Suma debe ser 100% (actual ${sumTargets.toFixed(1)}%)`, kind: "warn" });
      return;
    }
    startTransition(async () => {
      try {
        await setTargets({ targets: rows });
        toast({ message: "Targets guardados", kind: "pos" });
        router.refresh();
      } catch (e) {
        toast({ message: e instanceof Error ? e.message : "Error", kind: "neg" });
      }
    });
  };

  return (
    <div style={{ padding: 24, overflow: "auto", flex: 1 }}>
      <div className="card" style={{ marginBottom: 16 }}>
        <div
          style={{
            height: 48,
            padding: "0 16px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottom: "1px solid var(--border)",
          }}
        >
          <div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>
              Asignación manual
            </span>
            <span className="num" style={{ fontSize: 12, color: "var(--text-2)" }}>
              {fmt.usd(total, 0)}
            </span>
            <span
              className={`pill ${valid ? "pos" : "warn"}`}
              style={{ fontSize: 11 }}
            >
              suma {sumTargets.toFixed(1)}%
            </span>
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <button
              className="btn ghost sm"
              onClick={loadAI}
              disabled={!hasAITargets}
              title={hasAITargets ? "Sustituir sliders por sugerencia AI" : "Sin AI targets aún. Genera una recomendación primero."}
            >
              <I.Sparkles size={11} /> Cargar AI
            </button>
            <button className="btn ghost sm" onClick={reset} disabled={!dirty}>
              <I.X size={11} /> Reset
            </button>
            <button
              className="btn primary sm"
              onClick={save}
              disabled={!valid || !dirty}
            >
              <I.Check size={11} /> Guardar
            </button>
          </div>
        </div>

        <table className="t" style={{ tableLayout: "fixed" }}>
          <colgroup>
            <col style={{ width: "16%" }} />
            <col style={{ width: "11%" }} />
            <col style={{ width: "9%" }} />
            <col style={{ width: "30%" }} />
            <col style={{ width: "8%" }} />
            <col style={{ width: "8%" }} />
            <col style={{ width: "18%" }} />
          </colgroup>
          <thead>
            <tr>
              <th>Símbolo</th>
              <th className="r">Valor actual</th>
              <th className="r">% actual</th>
              <th>Target %</th>
              <th className="r">Tol ±%</th>
              <th className="r">Δ</th>
              <th className="r">Acción</th>
            </tr>
          </thead>
          <tbody>
            {holdings.map((h) => {
              const value = h.qty * h.price;
              const currentPct = total > 0 ? (value / total) * 100 : 0;
              const row = rows.find((r) => r.id === h.id)!;
              const target = row.target;
              const dev = currentPct - target;
              const targetVal = total * (target / 100);
              const diff = value - targetVal;
              const action = Math.abs(diff) < 1 ? null : diff > 0 ? "vender" : "comprar";
              const color = action === "vender" ? "var(--warn)" : action === "comprar" ? "var(--neg)" : "var(--text-3)";
              return (
                <tr key={h.id}>
                  <td>
                    <div style={{ display: "flex", flexDirection: "column" }}>
                      <span style={{ fontWeight: 600 }}>{h.symbol}</span>
                      <span style={{ fontSize: 11, color: "var(--text-3)" }}>{h.name}</span>
                    </div>
                  </td>
                  <td className="r num">{fmt.usd(value, 0)}</td>
                  <td className="r num">{fmt.pct(currentPct, 1)}</td>
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={0.5}
                        value={target}
                        onPointerDown={onSliderDown}
                        onPointerUp={onSliderUp}
                        onPointerCancel={onSliderUp}
                        onKeyDown={onSliderDown}
                        onKeyUp={onSliderUp}
                        onChange={(e) => setTargetRedistribute(h.id, parseFloat(e.target.value), true)}
                        style={{ flex: 1, accentColor: "var(--accent)", minWidth: 0 }}
                      />
                      <input
                        type="number"
                        className="input num"
                        min={0}
                        max={100}
                        step={0.5}
                        value={target}
                        onChange={(e) => setTargetRedistribute(h.id, parseFloat(e.target.value) || 0)}
                        style={{ width: 70, flexShrink: 0, height: 26, padding: "2px 6px", textAlign: "right" }}
                      />
                    </div>
                  </td>
                  <td className="r">
                    <input
                      type="number"
                      className="input num"
                      min={0}
                      max={100}
                      step={0.5}
                      value={row.tol}
                      onChange={(e) => setRow(h.id, { tol: parseFloat(e.target.value) || 0 })}
                      style={{ width: 64, height: 26, padding: "2px 6px", textAlign: "right" }}
                    />
                  </td>
                  <td className="r num" style={{ color: Math.abs(dev) < 0.5 ? "var(--text-3)" : dev > 0 ? "var(--warn)" : "var(--neg)" }}>
                    {fmt.sign(dev, 1)}
                  </td>
                  <td className="r" style={{ fontSize: 12, color, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {action ? (
                      <span title={`${action} ${fmt.qty(Math.abs(diff) / (h.price || 1), 4)} ${h.symbol} ≈ ${fmt.usd(Math.abs(diff), 0)}`}>
                        {action} {fmt.qty(Math.abs(diff) / (h.price || 1), 4)}{" "}
                        <span style={{ color: "var(--text-3)" }}>≈ {fmt.usd(Math.abs(diff), 0)}</span>
                      </span>
                    ) : (
                      <span style={{ color: "var(--text-3)" }}>—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div style={{ fontSize: 11, color: "var(--text-3)", maxWidth: 700 }}>
        Sin Claude. Mover un slider redistribuye automáticamente el resto proporcionalmente para mantener suma 100%. Las acciones de la columna derecha se calculan con tus targets en tiempo real. Pulsa Guardar para persistir.
      </div>
    </div>
  );
}
