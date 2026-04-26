"use client";

import { useMemo, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { I } from "@/components/icons";
import { Sparkline } from "@/components/sparkline";
import { PortfolioDeltasGrid } from "@/components/dashboard/portfolio-deltas";
import { useToast } from "@/components/toast";
import { useFmt } from "@/components/locale";
import { formatDateTime, timeAgo } from "@/lib/format";
import { dismissAlert } from "@/lib/actions";
import { computeTotals, type Totals, type EnrichedHolding } from "@/lib/portfolio";
import type {
  ActiveAlert,
  Holding,
  NewsItem,
  PortfolioDeltas,
  Recommendation,
  Sparks,
} from "@/lib/types";

type Props = {
  holdings: Holding[];
  recommendations: Recommendation[];
  news: NewsItem[];
  alerts: ActiveAlert[];
  sparks: Sparks;
  deltas: PortfolioDeltas;
};

export function Dashboard({
  holdings,
  recommendations,
  news,
  alerts,
  sparks,
  deltas,
}: Props) {
  const router = useRouter();
  const fmt = useFmt();
  const totals = useMemo(() => computeTotals(holdings), [holdings]);

  return (
    <div style={{ padding: 24, overflow: "auto", flex: 1 }}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, 1fr)",
          gap: "var(--d-section-gap)",
          marginBottom: "var(--d-section-gap)",
        }}
      >
        <StatCard
          label="Valor total cartera"
          value={fmt.eur(totals.total, 0)}
          sub={
            <span className="num" style={{ color: "var(--text-2)" }}>
              {holdings.length} posiciones
            </span>
          }
        />
        <StatCard
          label="Δ 24 horas"
          value={
            <span
              className="num"
              style={{ color: totals.d24 >= 0 ? "var(--pos)" : "var(--neg)" }}
            >
              {fmt.signEur(totals.d24Eur)}
            </span>
          }
          sub={
            <span
              className="num"
              style={{ color: totals.d24 >= 0 ? "var(--pos)" : "var(--neg)" }}
            >
              {fmt.sign(totals.d24)}
            </span>
          }
        />
        <StatCard
          label="Δ YTD"
          value={
            <span
              className="num"
              style={{ color: totals.ytd >= 0 ? "var(--pos)" : "var(--neg)" }}
            >
              {fmt.signEur(totals.ytdEur)}
            </span>
          }
          sub={
            <span
              className="num"
              style={{ color: totals.ytd >= 0 ? "var(--pos)" : "var(--neg)" }}
            >
              {fmt.sign(totals.ytd)}
            </span>
          }
        />
      </div>

      <div style={{ marginBottom: "var(--d-section-gap)" }}>
        <Section title="Variación de patrimonio" padding={16}>
          <PortfolioDeltasGrid data={deltas} />
        </Section>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 360px",
          gap: "var(--d-section-gap)",
          marginBottom: "var(--d-section-gap)",
        }}
      >
        <Section
          title="Asignación actual vs. target"
          right={
            <span className="pill">
              <I.Dot size={10} style={{ color: "var(--accent)" }} />
              Banda ±tolerancia
            </span>
          }
        >
          <AllocationChart totals={totals} />
        </Section>

        <Section
          title="Alertas activas"
          right={<span className="pill warn">{alerts.length}</span>}
        >
          <AlertList alerts={alerts} />
        </Section>
      </div>

      <div style={{ marginBottom: "var(--d-section-gap)" }}>
        <Section
          title="Holdings"
          right={
            <button
              className="btn sm ghost"
              onClick={() => router.push("/holdings")}
            >
              Ver todos <I.ChevRight size={12} />
            </button>
          }
          padding={0}
        >
          <HoldingsTable items={totals.items} sparks={sparks} />
        </Section>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: "var(--d-section-gap)",
        }}
      >
        <RecommendationCard
          rec={recommendations[0]}
          onOpen={() => router.push("/recommendations")}
        />
        <NewsTeaser news={news.slice(0, 4)} onOpen={() => router.push("/news")} />
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  sub,
}: {
  label: string;
  value: ReactNode;
  sub: ReactNode;
}) {
  return (
    <div className="card" style={{ padding: 18 }}>
      <div className="label">{label}</div>
      <div
        className="num"
        style={{
          fontSize: 26,
          fontWeight: 500,
          letterSpacing: "-.01em",
          marginTop: 4,
          lineHeight: 1.1,
        }}
      >
        {value}
      </div>
      <div style={{ marginTop: 6, fontSize: 12 }}>{sub}</div>
    </div>
  );
}

function Section({
  title,
  right,
  children,
  padding = 18,
}: {
  title: string;
  right?: ReactNode;
  children: ReactNode;
  padding?: number;
}) {
  return (
    <div className="card" style={{ display: "flex", flexDirection: "column" }}>
      <div
        style={{
          height: 44,
          padding: "0 16px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: "1px solid var(--border)",
          flexShrink: 0,
        }}
      >
        <div style={{ fontSize: 13, fontWeight: 600 }}>{title}</div>
        <div>{right}</div>
      </div>
      <div style={{ padding }}>{children}</div>
    </div>
  );
}

const PALETTE = [
  "#4ADE80",
  "#60A5FA",
  "#FBBF24",
  "#A78BFA",
  "#F472B6",
  "#34D399",
  "#FB923C",
  "#94A3B8",
];

function AllocationChart({ totals }: { totals: Totals }) {
  const fmt = useFmt();
  const byType = useMemo(() => {
    const map = new Map<
      string,
      {
        type: string;
        value: number;
        target: number;
        aiTarget: number;
        hasAI: boolean;
        items: EnrichedHolding[];
      }
    >();
    totals.items.forEach((h) => {
      if (!map.has(h.type))
        map.set(h.type, { type: h.type, value: 0, target: 0, aiTarget: 0, hasAI: false, items: [] });
      const o = map.get(h.type)!;
      o.value += h.value;
      o.target += h.target;
      if (h.aiTarget != null) {
        o.aiTarget += h.aiTarget;
        o.hasAI = true;
      } else {
        o.aiTarget += h.target;
      }
      o.items.push(h);
    });
    return [...map.values()];
  }, [totals]);

  const showAIRing = byType.some((b) => b.hasAI);

  const size = 220;
  const cx = size / 2;
  const cy = size / 2;
  // Ring radii (outer→inner): actual, target, AI target.
  const rOuter = 96;
  const rOuterIn = 78;
  const rMid = 74;
  const rMidIn = 58;
  const rInner = 54;
  const rInnerIn = 40;

  const arcs = (
    data: typeof byType,
    key: "value" | "target" | "aiTarget",
    divisor: number,
    rOut: number,
    rIn: number,
    opacity = 1,
    ringId = "",
  ) => {
    let acc = 0;
    return data.map((d, i) => {
      const portion = divisor > 0 ? d[key] / divisor : 0;
      const start = acc * Math.PI * 2 - Math.PI / 2;
      acc += portion;
      const end = acc * Math.PI * 2 - Math.PI / 2;
      return arcPath(
        `${ringId}-${i}-${d.type}`,
        cx,
        cy,
        rOut,
        rIn,
        start,
        end,
        PALETTE[i % PALETTE.length],
        opacity,
      );
    });
  };

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: `${size + 20}px 1fr`,
        gap: 24,
        alignItems: "center",
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        style={{ display: "block" }}
      >
        {arcs(byType, "value", totals.total, rOuter, rOuterIn, 1, "actual")}
        {arcs(
          byType,
          "target",
          byType.reduce((s, x) => s + x.target, 0),
          rMid,
          rMidIn,
          0.45,
          "target",
        )}
        {showAIRing &&
          arcs(
            byType,
            "aiTarget",
            byType.reduce((s, x) => s + x.aiTarget, 0),
            rInner,
            rInnerIn,
            0.85,
            "ai",
          )}
        <text
          x={cx}
          y={cy - 4}
          textAnchor="middle"
          style={{
            fontSize: 11,
            fill: "var(--text-2)",
            letterSpacing: ".06em",
            textTransform: "uppercase",
          }}
        >
          Total
        </text>
        <text
          x={cx}
          y={cy + 14}
          textAnchor="middle"
          className="num"
          style={{ fontSize: 16, fontWeight: 600, fill: "var(--text)" }}
        >
          {fmt.eur(totals.total, 0)}
        </text>
      </svg>

      <div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr auto auto auto",
            gap: "8px 14px",
            fontSize: 12,
          }}
        >
          <div className="label" style={{ marginBottom: 0 }}>
            Tipo
          </div>
          <div className="label" style={{ marginBottom: 0, textAlign: "right" }}>
            Actual
          </div>
          <div className="label" style={{ marginBottom: 0, textAlign: "right" }}>
            Target
          </div>
          <div className="label" style={{ marginBottom: 0, textAlign: "right" }}>
            Δ
          </div>
          {byType.map((d, i) => {
            const cur = (d.value / totals.total) * 100;
            const tar = d.target;
            const dev = cur - tar;
            return (
              <div
                key={d.type}
                style={{ display: "contents" }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 2,
                      background: PALETTE[i % PALETTE.length],
                    }}
                  />
                  <span style={{ textTransform: "capitalize" }}>{d.type}</span>
                </div>
                <div className="num" style={{ textAlign: "right" }}>
                  {fmt.pct(cur, 1)}
                </div>
                <div
                  className="num"
                  style={{ textAlign: "right", color: "var(--text-2)" }}
                >
                  {fmt.pct(tar, 0)}
                </div>
                <div
                  className="num"
                  style={{
                    textAlign: "right",
                    color:
                      Math.abs(dev) < 0.5
                        ? "var(--text-2)"
                        : dev > 0
                          ? "var(--warn)"
                          : "var(--neg)",
                  }}
                >
                  {fmt.sign(dev, 1)}
                </div>
              </div>
            );
          })}
        </div>
        <div
          style={{
            marginTop: 14,
            fontSize: 11,
            color: "var(--text-3)",
            display: "flex",
            alignItems: "center",
            gap: 12,
          }}
        >
          <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 12, height: 4, borderRadius: 2, background: "var(--text-2)" }} />
            exterior · actual
          </span>
          <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 12, height: 4, borderRadius: 2, background: "var(--text-3)", opacity: 0.5 }} />
            medio · target
          </span>
          {showAIRing && (
            <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ width: 12, height: 4, borderRadius: 2, background: "var(--accent)", opacity: 0.85 }} />
              interior · AI
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function arcPath(
  reactKey: string,
  cx: number,
  cy: number,
  rOut: number,
  rIn: number,
  start: number,
  end: number,
  color: string,
  opacity: number,
) {
  // Skip empty arcs entirely — avoids degenerate paths and key collisions.
  if (Math.abs(end - start) < 1e-6) return null;
  const large = end - start > Math.PI ? 1 : 0;
  const x1 = cx + rOut * Math.cos(start);
  const y1 = cy + rOut * Math.sin(start);
  const x2 = cx + rOut * Math.cos(end);
  const y2 = cy + rOut * Math.sin(end);
  const x3 = cx + rIn * Math.cos(end);
  const y3 = cy + rIn * Math.sin(end);
  const x4 = cx + rIn * Math.cos(start);
  const y4 = cy + rIn * Math.sin(start);
  const d = [
    `M ${x1} ${y1}`,
    `A ${rOut} ${rOut} 0 ${large} 1 ${x2} ${y2}`,
    `L ${x3} ${y3}`,
    `A ${rIn} ${rIn} 0 ${large} 0 ${x4} ${y4}`,
    "Z",
  ].join(" ");
  return (
    <path
      key={reactKey}
      d={d}
      fill={color}
      fillOpacity={opacity}
      stroke="var(--surface)"
      strokeWidth={1.5}
    />
  );
}

function AlertList({ alerts }: { alerts: ActiveAlert[] }) {
  const toast = useToast();
  const router = useRouter();
  const fmt = useFmt();
  const [pending, startTransition] = useTransition();

  const onDismiss = (id: string) => {
    startTransition(async () => {
      try {
        await dismissAlert(id);
        toast({ message: "Alerta descartada", kind: "info" });
        router.refresh();
      } catch (e) {
        toast({ message: "Error descartando", kind: "neg" });
      }
    });
  };

  if (!alerts.length) {
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          padding: "20px 0",
          color: "var(--text-2)",
          gap: 8,
        }}
      >
        <I.Check size={20} style={{ color: "var(--pos)" }} />
        <div style={{ fontSize: 13 }}>Cartera dentro de bandas</div>
      </div>
    );
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {alerts.map((a) => (
        <div
          key={a.id}
          style={{
            padding: "10px 12px",
            borderRadius: "var(--r-sm)",
            background: "var(--surface-2)",
            border: "1px solid var(--border)",
            display: "flex",
            flexDirection: "column",
            gap: 6,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span className="num" style={{ fontWeight: 600 }}>
                {a.symbol}
              </span>
              <span style={{ fontSize: 11, color: "var(--text-3)" }}>
                {a.name}
              </span>
            </div>
            <span className={`pill ${a.state === "over" ? "warn" : "neg"}`}>
              {a.state === "over" ? "sobre" : "bajo"} {fmt.sign(a.dev, 1)}
            </span>
          </div>
          <div style={{ fontSize: 12, color: "var(--text-2)" }}>
            Sugerencia: <span style={{ color: "var(--text)" }}>{a.action}</span> ≈{" "}
            <span className="num" style={{ color: "var(--text)" }}>
              {fmt.qty(a.qtyDelta, 4)}
            </span>{" "}
            {a.symbol} ({fmt.eur(a.amountEur, 0)})
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 2 }}>
            <span className="num" style={{ fontSize: 11, color: "var(--text-3)" }}>
              {timeAgo(a.createdAt)}
            </span>
            <button
              className="btn ghost sm"
              onClick={() => onDismiss(a.id)}
              disabled={pending}
              style={{ height: 22, padding: "0 8px", fontSize: 11 }}
            >
              <I.X size={11} /> descartar
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

function HoldingsTable({
  items,
  sparks,
}: {
  items: EnrichedHolding[];
  sparks: Sparks;
}) {
  const fmt = useFmt();
  return (
    <div style={{ overflow: "auto" }}>
      <table className="t">
        <thead>
          <tr>
            <th>Símbolo</th>
            <th>Tipo</th>
            <th className="r">Cantidad</th>
            <th className="r">Precio</th>
            <th className="c">24h</th>
            <th className="r">Valor</th>
            <th className="r">% actual</th>
            <th className="r">% target</th>
            <th className="r">Banda</th>
            <th className="c">Estado</th>
          </tr>
        </thead>
        <tbody>
          {items.map((h) => {
            const stateLabel =
              h.state === "in" ? "en banda" : h.state === "over" ? "sobre" : "bajo";
            const stateClass =
              h.state === "in" ? "pos" : h.state === "over" ? "warn" : "neg";
            return (
              <tr key={h.id}>
                <td>
                  <div style={{ display: "flex", flexDirection: "column" }}>
                    <span style={{ fontWeight: 600 }}>{h.symbol}</span>
                    <span style={{ fontSize: 11, color: "var(--text-3)" }}>
                      {h.name}
                    </span>
                  </div>
                </td>
                <td>
                  <span style={{ textTransform: "capitalize", color: "var(--text-2)" }}>
                    {h.type}
                  </span>
                </td>
                <td className="r num">{fmt.qty(h.qty, 4)}</td>
                <td className="r num">{fmt.eur(h.price, 2)}</td>
                <td className="c">
                  <Sparkline points={sparks[h.id] ?? []} />
                </td>
                <td className="r num" style={{ fontWeight: 500 }}>
                  {fmt.eur(h.value, 0)}
                </td>
                <td className="r num">{fmt.pct(h.pct, 1)}</td>
                <td className="r num" style={{ color: "var(--text-2)" }}>
                  {fmt.pct(h.target, 0)}
                </td>
                <td className="r num" style={{ color: "var(--text-3)" }}>
                  ±{h.tol}%
                </td>
                <td className="c">
                  <span className={`pill ${stateClass}`}>
                    <span
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: 999,
                        background:
                          stateClass === "pos"
                            ? "var(--pos)"
                            : stateClass === "warn"
                              ? "var(--warn)"
                              : "var(--neg)",
                      }}
                    />
                    {stateLabel}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function RecommendationCard({
  rec,
  onOpen,
}: {
  rec: Recommendation | undefined;
  onOpen: () => void;
}) {
  if (!rec) return null;
  return (
    <div className="card" style={{ display: "flex", flexDirection: "column" }}>
      <div
        style={{
          height: 44,
          padding: "0 16px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: "1px solid var(--border)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <I.Sparkles size={14} style={{ color: "var(--accent)" }} />
          <span style={{ fontSize: 13, fontWeight: 600 }}>Última recomendación</span>
        </div>
        <span style={{ fontSize: 11, color: "var(--text-3)" }} className="num">
          {timeAgo(rec.date)}
        </span>
      </div>
      <div
        style={{
          padding: 18,
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        <div style={{ fontSize: 13, lineHeight: 1.55 }}>{rec.summary}</div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            fontSize: 11,
            color: "var(--text-3)",
          }}
        >
          <span className="pill" style={{ textTransform: "lowercase" }}>
            {rec.trigger}
          </span>
          <span className="num">{formatDateTime(rec.date)}</span>
        </div>
        <button
          className="btn sm"
          style={{ alignSelf: "flex-start" }}
          onClick={onOpen}
        >
          Ver detalle <I.ChevRight size={12} />
        </button>
      </div>
    </div>
  );
}

function NewsTeaser({
  news,
  onOpen,
}: {
  news: NewsItem[];
  onOpen: () => void;
}) {
  return (
    <div className="card" style={{ display: "flex", flexDirection: "column" }}>
      <div
        style={{
          height: 44,
          padding: "0 16px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: "1px solid var(--border)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <I.News size={14} />
          <span style={{ fontSize: 13, fontWeight: 600 }}>Titulares relevantes</span>
        </div>
        <button className="btn sm ghost" onClick={onOpen}>
          Ver feed <I.ChevRight size={12} />
        </button>
      </div>
      <div style={{ padding: 6 }}>
        {news.map((n) => (
          <a
            key={n.id}
            href={n.url}
            onClick={(e) => e.preventDefault()}
            style={{
              display: "block",
              padding: "10px 12px",
              borderRadius: "var(--r-sm)",
              color: "var(--text)",
              textDecoration: "none",
            }}
            className="hover:bg"
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                fontSize: 11,
                color: "var(--text-3)",
                marginBottom: 4,
              }}
            >
              <span>{n.source}</span>
              <span>·</span>
              <span className="num">{timeAgo(n.time)}</span>
              <span style={{ flex: 1 }} />
              {n.tags.map((t) => (
                <span
                  key={t}
                  style={{
                    fontFamily: "var(--font-geist-mono), monospace",
                    fontSize: 10,
                    color: "var(--text-2)",
                  }}
                >
                  {t}
                </span>
              ))}
            </div>
            <div style={{ fontSize: 13, lineHeight: 1.4 }}>{n.title}</div>
          </a>
        ))}
      </div>
    </div>
  );
}
