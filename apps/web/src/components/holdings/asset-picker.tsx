"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { I } from "@/components/icons";
import { useToast } from "@/components/toast";
import { useFmt } from "@/components/locale";
import { createAsset } from "@/lib/actions";

type Tab = "crypto" | "metal" | "equity" | "cash" | "manual";

type CatalogEntry = {
  symbol: string;
  name: string;
  kind: "crypto" | "metal" | "equity" | "cash";
  priceSource: "coinbase" | "metalsdev" | "yahoo" | "manual";
  priceSourceId: string;
  currency: string;
  category?: string;
};

const TABS: { id: Tab; label: string }[] = [
  { id: "crypto", label: "Cripto" },
  { id: "metal", label: "Metales" },
  { id: "equity", label: "Equity" },
  { id: "cash", label: "Cash" },
  { id: "manual", label: "Manual" },
];

export function AssetPicker({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("crypto");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CatalogEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [picked, setPicked] = useState<CatalogEntry | null>(null);
  const [manualDraft, setManualDraft] = useState({ symbol: "", name: "" });
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setQuery("");
    setPicked(null);
  }, [tab]);

  useEffect(() => {
    if (tab === "manual") {
      setResults([]);
      return;
    }
    setLoading(true);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/catalog/search?kind=${tab}&q=${encodeURIComponent(query)}`,
        );
        if (res.ok) {
          const data = (await res.json()) as { results: CatalogEntry[] };
          setResults(data.results);
        }
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [tab, query]);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 100,
        background: "rgba(0,0,0,.45)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
      onClick={onClose}
    >
      <div
        className="card"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 720,
          maxHeight: "88vh",
          display: "flex",
          flexDirection: "column",
        }}
      >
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
          <span style={{ fontSize: 13, fontWeight: 600 }}>Añadir asset</span>
          <button
            className="btn ghost sm"
            onClick={onClose}
            style={{
              width: 26,
              padding: 0,
              justifyContent: "center",
              borderColor: "transparent",
            }}
          >
            <I.X size={13} />
          </button>
        </div>

        {!picked && tab !== "manual" && (
          <>
            <Tabs value={tab} onChange={setTab} />
            <div style={{ padding: "10px 16px", borderBottom: "1px solid var(--border)" }}>
              <input
                className="input"
                placeholder={`Buscar ${TABS.find((t) => t.id === tab)?.label.toLowerCase()}…`}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                autoFocus
              />
            </div>
            <div style={{ flex: 1, overflow: "auto" }}>
              {loading && results.length === 0 && (
                <div style={{ padding: 18, fontSize: 12, color: "var(--text-3)" }}>
                  Buscando…
                </div>
              )}
              {!loading && results.length === 0 && (
                <div style={{ padding: 18, fontSize: 12, color: "var(--text-3)" }}>
                  Sin resultados.
                </div>
              )}
              {results.map((r) => (
                <button
                  key={`${r.priceSource}:${r.priceSourceId || r.symbol}`}
                  onClick={() => setPicked(r)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    width: "100%",
                    padding: "10px 16px",
                    background: "transparent",
                    border: 0,
                    borderBottom: "1px solid var(--border)",
                    cursor: "pointer",
                    color: "inherit",
                    textAlign: "left",
                  }}
                  className="hover:bg"
                >
                  <span
                    className="num"
                    style={{ fontWeight: 600, minWidth: 100, fontSize: 13 }}
                  >
                    {r.symbol}
                  </span>
                  <span style={{ flex: 1, fontSize: 12, color: "var(--text-2)" }}>
                    {r.name}
                  </span>
                  <span className="pill" style={{ fontSize: 10 }}>
                    {r.priceSource}
                  </span>
                  {r.category === "live" && (
                    <span className="pill warn" style={{ fontSize: 10 }}>
                      live
                    </span>
                  )}
                </button>
              ))}
            </div>
          </>
        )}

        {!picked && tab === "manual" && (
          <>
            <Tabs value={tab} onChange={setTab} />
            <ManualForm
              draft={manualDraft}
              setDraft={setManualDraft}
              onContinue={() => {
                if (!manualDraft.symbol || !manualDraft.name) return;
                setPicked({
                  symbol: manualDraft.symbol.toUpperCase(),
                  name: manualDraft.name,
                  kind: "cash", // unused for manual; createAsset routes by type
                  priceSource: "manual",
                  priceSourceId: "",
                  currency: "USD",
                });
              }}
            />
          </>
        )}

        {picked && (
          <FinalForm
            entry={picked}
            isManual={tab === "manual"}
            onBack={() => setPicked(null)}
            onClose={onClose}
          />
        )}
      </div>
    </div>
  );
}

function Tabs({ value, onChange }: { value: Tab; onChange: (t: Tab) => void }) {
  return (
    <div
      style={{
        display: "flex",
        gap: 4,
        padding: "8px 16px",
        borderBottom: "1px solid var(--border)",
      }}
    >
      {TABS.map((t) => (
        <button
          key={t.id}
          className={`btn sm ${value === t.id ? "primary" : "ghost"}`}
          onClick={() => onChange(t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

function ManualForm({
  draft,
  setDraft,
  onContinue,
}: {
  draft: { symbol: string; name: string };
  setDraft: (d: { symbol: string; name: string }) => void;
  onContinue: () => void;
}) {
  const valid = draft.symbol.trim().length > 0 && draft.name.trim().length > 0;
  return (
    <div style={{ padding: 18, display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ fontSize: 12, color: "var(--text-2)" }}>
        Activos sin price feed. Tú mantienes la valoración.
      </div>
      <div>
        <label className="label">Símbolo</label>
        <input
          className="input"
          placeholder="HOUSE"
          value={draft.symbol}
          onChange={(e) => setDraft({ ...draft, symbol: e.target.value.toUpperCase() })}
        />
      </div>
      <div>
        <label className="label">Nombre</label>
        <input
          className="input"
          placeholder="Real Estate Madrid"
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
        />
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <button className="btn primary" disabled={!valid} onClick={onContinue}>
          Continuar
        </button>
      </div>
    </div>
  );
}

function FinalForm({
  entry,
  isManual,
  onBack,
  onClose,
}: {
  entry: CatalogEntry;
  isManual: boolean;
  onBack: () => void;
  onClose: () => void;
}) {
  const fmt = useFmt();
  const router = useRouter();
  const toast = useToast();
  const [, startTransition] = useTransition();
  const [qty, setQty] = useState(0);
  const [price, setPrice] = useState(0);
  const [target, setTarget] = useState(0);
  const [tol, setTol] = useState(2);
  const [submitting, setSubmitting] = useState(false);

  const type: "crypto" | "metal" | "equity" | "cash" | "manual" = isManual
    ? "manual"
    : entry.kind;

  const valid = qty >= 0 && (type === "manual" ? price >= 0 : true);

  const submit = () => {
    setSubmitting(true);
    startTransition(async () => {
      try {
        await createAsset({
          symbol: entry.symbol,
          name: entry.name,
          type,
          priceSource: entry.priceSource,
          priceSourceId: entry.priceSourceId || null,
          currency: entry.currency,
          qty,
          price,
          target,
          tol,
        });
        toast({ message: `${entry.symbol} añadido`, kind: "pos" });
        router.refresh();
        onClose();
      } catch (e) {
        toast({
          message: e instanceof Error ? e.message : "Error añadiendo",
          kind: "neg",
        });
        setSubmitting(false);
      }
    });
  };

  return (
    <div style={{ flex: 1, overflow: "auto", padding: 18 }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "12px 14px",
          background: "var(--surface-2)",
          border: "1px solid var(--border)",
          borderRadius: "var(--r-sm)",
          marginBottom: 16,
        }}
      >
        <span className="num" style={{ fontWeight: 600 }}>
          {entry.symbol}
        </span>
        <span style={{ fontSize: 12, color: "var(--text-2)", flex: 1 }}>
          {entry.name}
        </span>
        <span className="pill" style={{ fontSize: 10 }}>
          {type}
        </span>
        <span className="pill" style={{ fontSize: 10 }}>
          {entry.priceSource}
        </span>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 12,
          marginBottom: 12,
        }}
      >
        <div>
          <label className="label">Cantidad</label>
          <input
            type="number"
            className="input num"
            value={qty}
            step="any"
            onChange={(e) => setQty(parseFloat(e.target.value) || 0)}
          />
        </div>
        <div>
          <label className="label">
            {type === "cash" ? `Precio (FX a USD)` : "Precio inicial"}
          </label>
          <input
            type="number"
            className="input num"
            value={price}
            step="any"
            onChange={(e) => setPrice(parseFloat(e.target.value) || 0)}
            disabled={type !== "manual" && type !== "cash"}
            title={
              type !== "manual" && type !== "cash"
                ? "El precio se cargará automáticamente del proveedor"
                : ""
            }
          />
        </div>
        <div>
          <label className="label">Target %</label>
          <input
            type="number"
            className="input num"
            value={target}
            step="0.5"
            min={0}
            max={100}
            onChange={(e) => setTarget(parseFloat(e.target.value) || 0)}
          />
        </div>
        <div>
          <label className="label">Tolerancia ±%</label>
          <input
            type="number"
            className="input num"
            value={tol}
            step="0.5"
            min={0}
            max={100}
            onChange={(e) => setTol(parseFloat(e.target.value) || 0)}
          />
        </div>
      </div>

      {type !== "manual" && (
        <div style={{ fontSize: 11, color: "var(--text-3)", marginBottom: 12 }}>
          Provider: <span className="num">{entry.priceSource}</span> · ID:{" "}
          <span className="num">{entry.priceSourceId}</span>. El worker actualizará el precio en su próximo tick.
        </div>
      )}

      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
        <button className="btn ghost" onClick={onBack} disabled={submitting}>
          Atrás
        </button>
        <button
          className="btn primary"
          onClick={submit}
          disabled={!valid || submitting}
        >
          {submitting ? "Guardando…" : `Añadir ${entry.symbol}`}
        </button>
      </div>

      <div style={{ marginTop: 12, fontSize: 11, color: "var(--text-3)" }}>
        Total inicial:{" "}
        <span className="num">{fmt.usd(qty * (price || 0), 2)}</span>
      </div>
    </div>
  );
}
