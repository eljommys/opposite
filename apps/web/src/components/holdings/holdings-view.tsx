"use client";

import { useMemo, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { I } from "@/components/icons";
import { useToast } from "@/components/toast";
import { useFmt } from "@/components/locale";
import { AssetPicker } from "@/components/holdings/asset-picker";
import {
  addLot as addLotAction,
  deleteAsset,
  removeLot as removeLotAction,
  updateAsset,
} from "@/lib/actions";
import { Sparkline } from "@/components/sparkline";
import { renderMD } from "@/lib/markdown";
import { formatDateTime } from "@/lib/format";
import type {
  AssetType,
  Holding,
  Lot,
  RiskAssessment,
} from "@/lib/types";

type RiskSeries = { t: number; aiTarget: number; risk: number }[];

type Reco = {
  state: "in" | "over" | "under";
  dev: number;
  pct: number;
  action: "vender" | "comprar" | null;
  qtyDelta: number;
  amountEur: number;
};

export function HoldingsView({
  holdings,
  riskHistory,
  latestRisk,
}: {
  holdings: Holding[];
  riskHistory: Record<string, RiskSeries>;
  latestRisk: RiskAssessment[];
}) {
  const latestByAssetId = new Map(latestRisk.map((r) => [r.assetId, r]));
  const toast = useToast();
  const fmt = useFmt();
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<Partial<Holding> | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const totalValue = useMemo(
    () => holdings.reduce((s, h) => s + h.qty * h.price, 0),
    [holdings],
  );

  const reco = useMemo<Record<string, Reco>>(() => {
    const map: Record<string, Reco> = {};
    holdings.forEach((h) => {
      const value = h.qty * h.price;
      const pct = totalValue > 0 ? (value / totalValue) * 100 : 0;
      const dev = pct - h.target;
      let state: Reco["state"] = "in";
      if (dev > h.tol) state = "over";
      else if (dev < -h.tol) state = "under";
      const targetVal = totalValue * (h.target / 100);
      const diff = value - targetVal;
      const action: Reco["action"] =
        state === "in" ? null : diff > 0 ? "vender" : "comprar";
      const qtyDelta = h.price > 0 ? Math.abs(diff) / h.price : 0;
      map[h.id] = {
        state,
        dev,
        pct,
        action,
        qtyDelta,
        amountEur: Math.abs(diff),
      };
    });
    return map;
  }, [holdings, totalValue]);

  const alertsCount = Object.values(reco).filter((r) => r.state !== "in").length;

  const startEdit = (h: Holding) => {
    setEditingId(h.id);
    setEditDraft({ qty: h.qty, target: h.target, tol: h.tol });
  };

  const saveEdit = (id: string) => {
    if (!editDraft) return;
    startTransition(async () => {
      try {
        await updateAsset({ id, ...editDraft });
        toast({ message: "Cambios guardados", kind: "pos" });
        setEditingId(null);
        setEditDraft(null);
        router.refresh();
      } catch (e) {
        toast({ message: "Error guardando", kind: "neg" });
      }
    });
  };

  const remove = (id: string) => {
    startTransition(async () => {
      try {
        await deleteAsset(id);
        toast({ message: "Posición eliminada", kind: "info" });
        router.refresh();
      } catch (e) {
        toast({ message: "Error eliminando", kind: "neg" });
      }
    });
  };

  const onAddLot = (assetId: string, lot: Omit<Lot, "id">) => {
    startTransition(async () => {
      try {
        await addLotAction({
          assetId,
          qty: lot.qty,
          cost: lot.cost,
          date: lot.date,
        });
        toast({ message: "Lote registrado", kind: "pos" });
        router.refresh();
      } catch (e) {
        toast({ message: "Error en lote", kind: "neg" });
      }
    });
  };

  const onRemoveLot = (lotId: string) => {
    startTransition(async () => {
      try {
        await removeLotAction(lotId);
        router.refresh();
      } catch (e) {
        toast({ message: "Error eliminando lote", kind: "neg" });
      }
    });
  };

  return (
    <div style={{ padding: 24, overflow: "auto", flex: 1 }}>
      <div className="card">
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
            <span style={{ fontSize: 13, fontWeight: 600 }}>Posiciones</span>
            <span className="num" style={{ fontSize: 12, color: "var(--text-2)" }}>
              {holdings.length} · {fmt.eur(totalValue, 0)}
            </span>
            {alertsCount > 0 && (
              <span className="pill warn">
                <I.AlertTriangle size={10} /> {alertsCount} fuera de banda
              </span>
            )}
          </div>
          <button className="btn primary sm" onClick={() => setAdding(true)}>
            <I.Plus size={12} /> Añadir asset
          </button>
          {adding && <AssetPicker onClose={() => setAdding(false)} />}
        </div>

        <table className="t">
          <thead>
            <tr>
              <th style={{ width: 28 }}></th>
              <th>Símbolo</th>
              <th>Tipo</th>
              <th className="r">Cantidad</th>
              <th className="r">Precio</th>
              <th className="r">Valor</th>
              <th className="r">% actual</th>
              <th className="r">Target %</th>
              <th className="r">
                <HelpHeader
                  label="Tol ±%"
                  help="Banda de tolerancia alrededor del target. No se dispara alerta si el % actual está dentro de target ± tol. Ej: target 30%, tol 5% → alerta solo si <25% o >35%."
                  align="right"
                />
              </th>
              <th className="r">
                <HelpHeader
                  label="AI %"
                  help="Target sugerido por Claude considerando tu perfil + macro + noticias. Servidor lo recorta a la banda target ± tol como protección. Advisory: no dispara alertas, solo opinión."
                  align="right"
                />
              </th>
              <th>
                <HelpHeader
                  label="Riesgo"
                  help="Score 0–100 estimado por Claude. 50 = baseline neutral del activo. >50 = más riesgo del que asumirías hoy. <50 = menos. Verde <40, ámbar 40–70, rojo >70. Se actualiza tras cada recomendación."
                  align="left"
                />
              </th>
              <th>Recomendación</th>
              <th style={{ width: 84 }}></th>
            </tr>
          </thead>
          <tbody>
            {holdings.length === 0 && !adding && (
              <tr>
                <td colSpan={13} style={{ textAlign: "center", color: "var(--text-3)", padding: "32px 0" }}>
                  Sin posiciones. Pulsa "Añadir asset".
                </td>
              </tr>
            )}
            {holdings.map((h) => {
              const value = h.qty * h.price;
              const isEditing = editingId === h.id;
              const isExpanded = expandedId === h.id;
              const r = reco[h.id];
              const draftView: Holding = {
                ...h,
                qty: editDraft?.qty ?? h.qty,
                target: editDraft?.target ?? h.target,
                tol: editDraft?.tol ?? h.tol,
              };
              return (
                <Row
                  key={h.id}
                  h={isEditing ? draftView : h}
                  value={value}
                  isEditing={isEditing}
                  isExpanded={isExpanded}
                  reco={r}
                  riskSeries={riskHistory[h.id] ?? []}
                  riskLatest={latestByAssetId.get(h.id) ?? null}
                  onToggleExpand={() => setExpandedId(isExpanded ? null : h.id)}
                  onDraftChange={(field, v) =>
                    setEditDraft((d) => ({ ...(d ?? {}), [field]: v }))
                  }
                  onToggleEdit={() => {
                    if (isEditing) saveEdit(h.id);
                    else startEdit(h);
                  }}
                  onCancelEdit={() => {
                    setEditingId(null);
                    setEditDraft(null);
                  }}
                  onRemove={() => remove(h.id)}
                  onAddLot={(lot) => onAddLot(h.id, lot)}
                  onRemoveLot={onRemoveLot}
                />
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Row({
  h,
  value,
  isEditing,
  isExpanded,
  reco,
  riskSeries,
  riskLatest,
  onToggleExpand,
  onDraftChange,
  onToggleEdit,
  onCancelEdit,
  onRemove,
  onAddLot,
  onRemoveLot,
}: {
  h: Holding;
  value: number;
  isEditing: boolean;
  isExpanded: boolean;
  reco: Reco | undefined;
  riskSeries: RiskSeries;
  riskLatest: RiskAssessment | null;
  onToggleExpand: () => void;
  onDraftChange: (field: "qty" | "target" | "tol", v: number) => void;
  onToggleEdit: () => void;
  onCancelEdit: () => void;
  onRemove: () => void;
  onAddLot: (lot: Omit<Lot, "id">) => void;
  onRemoveLot: (lotId: string) => void;
}) {
  const fmt = useFmt();
  return (
    <>
      <tr>
        <td>
          <button
            className="btn ghost sm"
            style={{
              width: 22,
              padding: 0,
              justifyContent: "center",
              borderColor: "transparent",
            }}
            onClick={onToggleExpand}
          >
            {isExpanded ? <I.ChevDown size={12} /> : <I.ChevRight size={12} />}
          </button>
        </td>
        <td>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontWeight: 600 }}>{h.symbol}</span>
            <span style={{ fontSize: 11, color: "var(--text-3)" }}>{h.name}</span>
          </div>
        </td>
        <td>
          <span style={{ textTransform: "capitalize", color: "var(--text-2)" }}>
            {h.type}
          </span>
        </td>
        <td className="r num">
          {isEditing ? (
            <InlineNum value={h.qty} onChange={(v) => onDraftChange("qty", v)} />
          ) : (
            <>
              {fmt.qty(h.qty, h.type === "cash" ? 2 : 4)}
              {h.type === "cash" && (
                <span style={{ color: "var(--text-3)", marginLeft: 4, fontSize: 11 }}>
                  {h.currency}
                </span>
              )}
            </>
          )}
        </td>
        <td className="r num" style={{ color: "var(--text-2)" }}>
          {h.type === "cash" && h.currency !== "USD" ? (
            <>
              {fmt.num(h.price, 4)}
              <span style={{ color: "var(--text-3)", marginLeft: 4, fontSize: 10 }}>
                USD/{h.currency}
              </span>
            </>
          ) : h.type === "cash" ? (
            "1.00"
          ) : (
            fmt.usd(h.price, 2)
          )}
        </td>
        <td className="r num" style={{ fontWeight: 500 }}>
          {fmt.eur(value, 0)}
        </td>
        <td
          className="r num"
          style={{
            color:
              reco?.state === "in"
                ? "var(--text)"
                : reco?.state === "over"
                  ? "var(--warn)"
                  : "var(--neg)",
          }}
        >
          {fmt.pct(reco?.pct ?? 0, 1)}
        </td>
        <td className="r num">
          {isEditing ? (
            <InlineNum value={h.target} onChange={(v) => onDraftChange("target", v)} step="0.5" />
          ) : (
            <span style={{ color: "var(--text-2)" }}>{fmt.pct(h.target, 0)}</span>
          )}
        </td>
        <td className="r num" style={{ color: "var(--text-3)" }}>
          {isEditing ? (
            <InlineNum value={h.tol} onChange={(v) => onDraftChange("tol", v)} step="0.5" />
          ) : (
            `±${h.tol}%`
          )}
        </td>
        <td className="r num">
          <AITargetCell h={h} />
        </td>
        <td>
          <RiskBar score={h.aiRiskScore} />
        </td>
        <td>
          <RecoCell r={reco} symbol={h.symbol} />
        </td>
        <td>
          <div style={{ display: "flex", gap: 4, justifyContent: "flex-end" }}>
            <button
              className="btn ghost sm"
              style={{
                width: 26,
                padding: 0,
                justifyContent: "center",
                borderColor: "transparent",
              }}
              onClick={onToggleEdit}
              title={isEditing ? "Guardar" : "Editar"}
            >
              {isEditing ? (
                <I.Check size={13} style={{ color: "var(--pos)" }} />
              ) : (
                <I.Edit size={13} />
              )}
            </button>
            {isEditing ? (
              <button
                className="btn ghost sm"
                style={{
                  width: 26,
                  padding: 0,
                  justifyContent: "center",
                  borderColor: "transparent",
                }}
                onClick={onCancelEdit}
                title="Cancelar"
              >
                <I.X size={13} style={{ color: "var(--text-3)" }} />
              </button>
            ) : (
              <button
                className="btn ghost sm"
                style={{
                  width: 26,
                  padding: 0,
                  justifyContent: "center",
                  borderColor: "transparent",
                }}
                onClick={onRemove}
                title="Eliminar"
              >
                <I.Trash size={13} style={{ color: "var(--text-3)" }} />
              </button>
            )}
          </div>
        </td>
      </tr>
      {isExpanded && (
        <tr>
          <td
            colSpan={13}
            style={{
              padding: 0,
              background: "var(--bg)",
              borderBottom: "1px solid var(--border)",
            }}
          >
            <RiskPanel
              h={h}
              series={riskSeries}
              latest={riskLatest}
            />
            <LotsPanel holding={h} onAddLot={onAddLot} onRemoveLot={onRemoveLot} />
          </td>
        </tr>
      )}
    </>
  );
}

function RiskPanel({
  h,
  series,
  latest,
}: {
  h: Holding;
  series: RiskSeries;
  latest: RiskAssessment | null;
}) {
  const fmt = useFmt();
  const lo = Math.max(0, h.target - h.tol);
  const hi = Math.min(100, h.target + h.tol);
  const aiSpark = series.map((p) => ({ t: p.t, v: p.aiTarget }));
  const riskSpark = series.map((p) => ({ t: p.t, v: p.risk }));
  const clamped =
    latest && Math.abs(latest.aiTargetRaw - latest.aiTargetPct) > 0.01;

  return (
    <div
      style={{
        padding: "14px 24px 4px 56px",
        display: "flex",
        flexDirection: "column",
        gap: 12,
        borderBottom: "1px dashed var(--border)",
      }}
    >
      <div style={{ display: "flex", alignItems: "baseline", gap: 14, fontSize: 12 }}>
        <span className="label" style={{ marginBottom: 0 }}>
          Riesgo & AI · {h.symbol}
        </span>
        <span style={{ color: "var(--text-2)" }}>
          Banda permitida{" "}
          <span className="num" style={{ color: "var(--text)" }}>
            {fmt.pct(lo, 1)} – {fmt.pct(hi, 1)}
          </span>
        </span>
        {h.aiTargetUpdatedAt && (
          <span style={{ color: "var(--text-3)", fontSize: 11 }}>
            Actualizado {formatDateTime(h.aiTargetUpdatedAt)}
          </span>
        )}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "auto auto auto auto 1fr",
          gap: "0 24px",
          alignItems: "center",
          fontSize: 12,
        }}
      >
        <Stat label="Target manual" value={fmt.pct(h.target, 1)} />
        <Stat
          label="AI target"
          value={
            h.aiTarget != null ? (
              <span style={{ color: "var(--accent)" }}>{fmt.pct(h.aiTarget, 1)}</span>
            ) : (
              <span style={{ color: "var(--text-3)" }}>—</span>
            )
          }
        />
        <Stat
          label="AI raw"
          value={
            latest ? (
              <span title={clamped ? `Recortado a ${fmt.pct(latest.aiTargetPct, 1)} para mantener banda` : "Dentro de banda"}>
                {fmt.pct(latest.aiTargetRaw, 1)}
                {clamped && <span style={{ color: "var(--warn)", marginLeft: 4 }}>✂</span>}
              </span>
            ) : (
              <span style={{ color: "var(--text-3)" }}>—</span>
            )
          }
        />
        <Stat
          label="Riesgo"
          value={
            h.aiRiskScore != null ? (
              <RiskInline score={h.aiRiskScore} />
            ) : (
              <span style={{ color: "var(--text-3)" }}>—</span>
            )
          }
        />
        <div
          style={{
            display: "flex",
            gap: 16,
            justifyContent: "flex-end",
            alignItems: "center",
          }}
        >
          {aiSpark.length >= 2 && (
            <SparkLabel
              label="AI %"
              points={aiSpark}
              color="var(--accent)"
            />
          )}
          {riskSpark.length >= 2 && (
            <SparkLabel
              label="Risk"
              points={riskSpark}
              color="var(--warn)"
            />
          )}
        </div>
      </div>

      {latest?.rationale && (
        <div
          className="card"
          style={{
            padding: "10px 14px",
            background: "var(--surface)",
            fontSize: 12.5,
            lineHeight: 1.5,
          }}
        >
          {renderMD(latest.rationale)}
        </div>
      )}
      {!latest && (
        <div style={{ fontSize: 12, color: "var(--text-3)" }}>
          Sin análisis AI todavía. Genera una recomendación para poblar este panel.
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <span className="label" style={{ marginBottom: 0 }}>{label}</span>
      <span className="num" style={{ fontSize: 14, fontWeight: 500 }}>{value}</span>
    </div>
  );
}

function RiskInline({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const color =
    clamped < 40 ? "var(--pos)" : clamped < 70 ? "var(--warn)" : "var(--neg)";
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
      <span style={{ color }}>{clamped.toFixed(0)}</span>
      <span
        style={{
          width: 50,
          height: 5,
          background: "var(--surface-2)",
          borderRadius: 3,
          overflow: "hidden",
          border: "1px solid var(--border)",
        }}
      >
        <span
          style={{
            display: "block",
            width: `${clamped}%`,
            height: "100%",
            background: color,
          }}
        />
      </span>
    </span>
  );
}

function SparkLabel({
  label,
  points,
  color,
}: {
  label: string;
  points: { t: number; v: number }[];
  color: string;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 2 }}>
      <span className="label" style={{ marginBottom: 0 }}>{label}</span>
      <Sparkline points={points} width={80} height={22} color={color} />
    </div>
  );
}

function InlineNum({
  value,
  onChange,
  step = "any",
}: {
  value: number;
  onChange: (v: number) => void;
  step?: string;
}) {
  return (
    <input
      type="number"
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
      className="input num"
      style={{
        width: 100,
        padding: "4px 8px",
        textAlign: "right",
        display: "inline-block",
        height: 26,
      }}
    />
  );
}

function LotsPanel({
  holding,
  onAddLot,
  onRemoveLot,
}: {
  holding: Holding;
  onAddLot: (lot: Omit<Lot, "id">) => void;
  onRemoveLot: (lotId: string) => void;
}) {
  const fmt = useFmt();
  const [showForm, setShowForm] = useState(false);
  const [draft, setDraft] = useState<Omit<Lot, "id">>({
    qty: 0,
    cost: 0,
    date: new Date().toISOString().slice(0, 10),
  });
  const totalCost = holding.lots.reduce((s, l) => s + l.qty * l.cost, 0);
  const totalQty = holding.lots.reduce((s, l) => s + l.qty, 0);
  const avgCost = totalQty > 0 ? totalCost / totalQty : 0;
  const pnl = (holding.price - avgCost) * totalQty;
  const pnlPct = avgCost > 0 ? (holding.price / avgCost - 1) * 100 : 0;

  return (
    <div style={{ padding: "14px 24px 18px 56px", display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 12 }}>
        <span className="label" style={{ marginBottom: 0 }}>Lotes de {holding.symbol}</span>
        {holding.lots.length > 0 && (
          <>
            <span style={{ color: "var(--text-2)" }}>
              Coste medio <span className="num" style={{ color: "var(--text)" }}>{fmt.eur(avgCost, 2)}</span>
            </span>
            <span style={{ color: "var(--text-2)" }}>
              P&L{" "}
              <span className="num" style={{ color: pnl >= 0 ? "var(--pos)" : "var(--neg)" }}>
                {fmt.signEur(pnl, 0)} · {fmt.sign(pnlPct, 1)}
              </span>
            </span>
          </>
        )}
        <span style={{ flex: 1 }} />
        <button className="btn sm" onClick={() => setShowForm(true)}>
          <I.Plus size={12} /> Lote
        </button>
      </div>

      {holding.lots.length === 0 && !showForm && (
        <div style={{ fontSize: 12, color: "var(--text-3)" }}>Sin lotes registrados.</div>
      )}

      {(holding.lots.length > 0 || showForm) && (
        <table className="t" style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--r-sm)", overflow: "hidden" }}>
          <thead>
            <tr>
              <th>Fecha</th>
              <th className="r">Cantidad</th>
              <th className="r">Coste unitario</th>
              <th className="r">Coste total</th>
              <th style={{ width: 40 }}></th>
            </tr>
          </thead>
          <tbody>
            {holding.lots.map((l) => (
              <tr key={l.id}>
                <td className="num" style={{ color: "var(--text-2)" }}>{l.date}</td>
                <td className="r num">{fmt.qty(l.qty, 4)}</td>
                <td className="r num">{fmt.eur(l.cost, 2)}</td>
                <td className="r num">{fmt.eur(l.qty * l.cost, 0)}</td>
                <td>
                  <button
                    className="btn ghost sm"
                    style={{ width: 22, padding: 0, justifyContent: "center", borderColor: "transparent" }}
                    onClick={() => onRemoveLot(l.id)}
                  >
                    <I.X size={11} style={{ color: "var(--text-3)" }} />
                  </button>
                </td>
              </tr>
            ))}
            {showForm && (
              <tr style={{ background: "var(--surface-2)" }}>
                <td>
                  <input
                    type="date"
                    className="input num"
                    value={draft.date}
                    onChange={(e) => setDraft({ ...draft, date: e.target.value })}
                    style={{ height: 26 }}
                  />
                </td>
                <td className="r">
                  <InlineNum value={draft.qty} onChange={(v) => setDraft({ ...draft, qty: v })} />
                </td>
                <td className="r">
                  <InlineNum value={draft.cost} onChange={(v) => setDraft({ ...draft, cost: v })} />
                </td>
                <td className="r num" style={{ color: "var(--text-3)" }}>
                  {fmt.eur(draft.qty * draft.cost, 0)}
                </td>
                <td>
                  <div style={{ display: "flex", gap: 2 }}>
                    <button
                      className="btn primary sm"
                      disabled={!(draft.qty > 0 && draft.cost > 0)}
                      onClick={() => {
                        onAddLot(draft);
                        setShowForm(false);
                        setDraft({
                          qty: 0,
                          cost: 0,
                          date: new Date().toISOString().slice(0, 10),
                        });
                      }}
                      style={{ padding: "0 6px" }}
                    >
                      <I.Check size={12} />
                    </button>
                    <button
                      className="btn ghost sm"
                      onClick={() => setShowForm(false)}
                      style={{ padding: "0 6px", borderColor: "transparent" }}
                    >
                      <I.X size={12} />
                    </button>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      )}
    </div>
  );
}

function AITargetCell({ h }: { h: Holding }) {
  const fmt = useFmt();
  if (h.aiTarget == null) {
    return <span style={{ color: "var(--text-3)" }}>—</span>;
  }
  const diff = h.aiTarget - h.target;
  const diffSig = Math.abs(diff) >= 0.5;
  const color = !diffSig
    ? "var(--text-2)"
    : diff > 0
      ? "var(--warn)"
      : "var(--neg)";
  const tooltip = [
    `AI sugiere ${h.aiTarget.toFixed(1)}% (manual ${h.target}%)`,
    h.aiTargetUpdatedAt
      ? `Actualizado: ${new Date(h.aiTargetUpdatedAt).toLocaleString("es-ES")}`
      : "",
    h.aiRationale ? `\n${h.aiRationale}` : "",
  ]
    .filter(Boolean)
    .join("\n");
  return (
    <span style={{ color }} title={tooltip}>
      {fmt.pct(h.aiTarget, 1)}
      {diffSig && (
        <span style={{ fontSize: 10, marginLeft: 4 }}>
          {diff > 0 ? "↑" : "↓"}
          {fmt.num(Math.abs(diff), 1)}
        </span>
      )}
    </span>
  );
}

function RiskBar({ score }: { score: number | null }) {
  if (score == null) {
    return <span style={{ color: "var(--text-3)", fontSize: 11 }}>—</span>;
  }
  const clamped = Math.max(0, Math.min(100, score));
  const color =
    clamped < 40 ? "var(--pos)" : clamped < 70 ? "var(--warn)" : "var(--neg)";
  return (
    <div
      style={{ display: "flex", alignItems: "center", gap: 8 }}
      title={`Risk score ${clamped.toFixed(0)}/100`}
    >
      <div
        style={{
          width: 60,
          height: 6,
          background: "var(--surface-2)",
          borderRadius: 3,
          overflow: "hidden",
          border: "1px solid var(--border)",
        }}
      >
        <div
          style={{
            width: `${clamped}%`,
            height: "100%",
            background: color,
            transition: "width 200ms ease",
          }}
        />
      </div>
      <span className="num" style={{ fontSize: 11, color, minWidth: 22 }}>
        {clamped.toFixed(0)}
      </span>
    </div>
  );
}

function HelpHeader({
  label,
  help,
  align = "left",
}: {
  label: string;
  help: string;
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  return (
    <span
      style={{
        position: "relative",
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        cursor: "help",
      }}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      tabIndex={0}
    >
      {label}
      <I.Info size={11} style={{ color: "var(--text-3)" }} />
      {open && (
        <span
          role="tooltip"
          style={{
            position: "absolute",
            top: "calc(100% + 6px)",
            [align]: 0,
            zIndex: 50,
            width: 260,
            padding: "10px 12px",
            background: "var(--surface)",
            border: "1px solid var(--border-2)",
            borderRadius: "var(--r-sm)",
            boxShadow: "0 6px 24px rgba(0,0,0,.4)",
            color: "var(--text)",
            fontSize: 11.5,
            fontWeight: 400,
            textTransform: "none",
            letterSpacing: 0,
            lineHeight: 1.5,
            textAlign: "left",
            whiteSpace: "normal",
          }}
        >
          {help}
        </span>
      )}
    </span>
  );
}

function RecoCell({ r, symbol }: { r: Reco | undefined; symbol: string }) {
  const fmt = useFmt();
  if (!r || r.state === "in") {
    return (
      <span className="pill pos" style={{ fontSize: 10 }}>
        <span style={{ width: 5, height: 5, borderRadius: 999, background: "var(--pos)" }} />
        en banda
      </span>
    );
  }
  const isOver = r.state === "over";
  const color = isOver ? "var(--warn)" : "var(--neg)";
  const Arrow = isOver ? I.ArrowDown : I.ArrowUp;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}>
        <Arrow size={11} style={{ color }} />
        <span style={{ color, fontWeight: 500 }}>{r.action}</span>
        <span className="num">{fmt.qty(r.qtyDelta, 4)}</span>
        <span style={{ color: "var(--text-3)" }}>{symbol}</span>
      </div>
      <div style={{ fontSize: 11, color: "var(--text-3)", display: "flex", gap: 6 }}>
        <span className="num">≈ {fmt.eur(r.amountEur, 0)}</span>
        <span>·</span>
        <span className="num" style={{ color }}>{fmt.sign(r.dev, 1)}</span>
      </div>
    </div>
  );
}
