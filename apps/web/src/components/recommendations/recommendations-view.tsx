"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { I } from "@/components/icons";
import { useToast } from "@/components/toast";
import { formatDateTime } from "@/lib/format";
import { renderMD } from "@/lib/markdown";
import type { Recommendation } from "@/lib/types";

type Phase = "idle" | "running" | "done" | "error";

export function RecommendationsView({
  recommendations,
}: {
  recommendations: Recommendation[];
}) {
  const toast = useToast();
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("idle");
  const [status, setStatus] = useState<string>("");
  const [stream, setStream] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(
    () => new Set(recommendations[0]?.id ? [recommendations[0].id] : []),
  );

  const toggle = (id: string) => {
    setExpanded((s) => {
      const ns = new Set(s);
      if (ns.has(id)) ns.delete(id);
      else ns.add(id);
      return ns;
    });
  };

  const cancel = () => {
    abortRef.current?.abort();
    setPhase("idle");
    setStatus("");
    setStream("");
  };

  const recalc = async () => {
    setPhase("running");
    setStatus("Conectando…");
    setStream("");
    setError(null);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const res = await fetch("/api/recommend", {
        method: "POST",
        signal: ctrl.signal,
      });
      if (!res.ok || !res.body) {
        const txt = await res.text().catch(() => "");
        throw new Error(`HTTP ${res.status}: ${txt.slice(0, 200)}`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let acc = "";
      let savedId: string | null = null;
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (!payload) continue;
          let ev:
            | { type: "status"; message: string }
            | { type: "delta"; text: string }
            | { type: "done"; id: string }
            | { type: "error"; message: string };
          try {
            ev = JSON.parse(payload);
          } catch {
            continue;
          }
          if (ev.type === "status") setStatus(ev.message);
          else if (ev.type === "delta") {
            acc += ev.text;
            setStream(acc);
          } else if (ev.type === "error") {
            throw new Error(ev.message);
          } else if (ev.type === "done") {
            savedId = ev.id;
          }
        }
      }
      if (!savedId) throw new Error("Stream cerrado sin done");
      setPhase("done");
      setStatus("Guardado.");
      toast({ message: "Recomendación generada", kind: "pos" });
      router.refresh();
      // Auto-clear after a moment so the user sees the done state.
      setTimeout(() => {
        setPhase("idle");
        setStream("");
      }, 2000);
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      const msg = e instanceof Error ? e.message : "Error";
      setError(msg);
      setPhase("error");
      toast({ message: msg, kind: "neg" });
    }
  };

  return (
    <div style={{ flex: 1, position: "relative", overflow: "auto" }}>
      <div style={{ padding: 24, maxWidth: 880, margin: "0 auto" }}>
        {phase !== "idle" && (
          <div
            className="card"
            style={{
              padding: 16,
              marginBottom: 16,
              border: phase === "error"
                ? "1px solid color-mix(in oklab, var(--neg) 40%, var(--border))"
                : undefined,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                marginBottom: 8,
              }}
            >
              {phase === "running" && (
                <span className="spin" style={{ display: "inline-flex" }}>
                  <I.Refresh size={14} />
                </span>
              )}
              {phase === "done" && (
                <I.Check size={14} style={{ color: "var(--pos)" }} />
              )}
              {phase === "error" && (
                <I.AlertTriangle size={14} style={{ color: "var(--neg)" }} />
              )}
              <span style={{ fontSize: 12, color: "var(--text-2)" }}>
                {error ?? status}
              </span>
              <span style={{ flex: 1 }} />
              {phase === "running" && (
                <button className="btn ghost sm" onClick={cancel}>
                  <I.X size={11} /> Cancelar
                </button>
              )}
            </div>
            {stream && (
              <pre
                style={{
                  margin: 0,
                  padding: "10px 12px",
                  background: "var(--bg)",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--r-sm)",
                  fontFamily: "var(--font-geist-mono), monospace",
                  fontSize: 11,
                  lineHeight: 1.5,
                  maxHeight: 320,
                  overflow: "auto",
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-word",
                }}
              >
                {stream}
                {phase === "running" && (
                  <span className="caret" style={{ display: "inline" }} />
                )}
              </pre>
            )}
          </div>
        )}

        {recommendations.length === 0 && phase === "idle" && (
          <div
            className="card"
            style={{ padding: 24, textAlign: "center", color: "var(--text-3)" }}
          >
            Sin recomendaciones aún. Pulsa "Recalcular ahora" para generar la primera.
          </div>
        )}
        <div style={{ display: "flex", flexDirection: "column" }}>
          {recommendations.map((r, idx) => {
            const isOpen = expanded.has(r.id);
            const isLast = idx === recommendations.length - 1;
            return (
              <div
                key={r.id}
                style={{
                  display: "grid",
                  gridTemplateColumns: "24px 1fr",
                  gap: 16,
                  position: "relative",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    paddingTop: 14,
                  }}
                >
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 999,
                      background: idx === 0 ? "var(--accent)" : "var(--surface-2)",
                      border:
                        "2px solid " +
                        (idx === 0 ? "var(--accent)" : "var(--border-2)"),
                      flexShrink: 0,
                    }}
                  />
                  {!isLast && (
                    <span
                      style={{
                        flex: 1,
                        width: 1,
                        background: "var(--border)",
                        marginTop: 4,
                      }}
                    />
                  )}
                </div>
                <div className="card" style={{ marginBottom: 14, overflow: "hidden" }}>
                  <button
                    onClick={() => toggle(r.id)}
                    style={{
                      width: "100%",
                      padding: "14px 16px",
                      background: "transparent",
                      border: 0,
                      color: "inherit",
                      display: "flex",
                      alignItems: "center",
                      gap: 14,
                      cursor: "pointer",
                      textAlign: "left",
                    }}
                  >
                    <div style={{ flex: 1 }}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                          marginBottom: 4,
                        }}
                      >
                        <span
                          className="num"
                          style={{ fontSize: 12, color: "var(--text-2)" }}
                        >
                          {formatDateTime(r.date)}
                        </span>
                        <span className="pill" style={{ textTransform: "lowercase" }}>
                          {r.trigger === "cron" ? (
                            <I.Clock size={10} />
                          ) : (
                            <I.Sparkles size={10} />
                          )}
                          {r.trigger}
                        </span>
                        {idx === 0 && <span className="pill pos">más reciente</span>}
                      </div>
                      <div style={{ fontSize: 13.5, lineHeight: 1.5 }}>{r.summary}</div>
                    </div>
                    <span style={{ color: "var(--text-3)" }}>
                      {isOpen ? <I.ChevUp size={14} /> : <I.ChevDown size={14} />}
                    </span>
                  </button>
                  {isOpen && (
                    <div
                      style={{
                        padding: "0 20px 20px",
                        borderTop: "1px solid var(--border)",
                      }}
                    >
                      <div style={{ paddingTop: 14 }}>{renderMD(r.body)}</div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <button
        onClick={recalc}
        disabled={phase === "running"}
        style={{
          position: "fixed",
          bottom: 24,
          right: 24,
          height: 44,
          padding: "0 18px",
          background: "var(--text)",
          color: "var(--bg)",
          border: 0,
          borderRadius: 999,
          fontWeight: 500,
          fontSize: 13,
          display: "flex",
          alignItems: "center",
          gap: 8,
          cursor: phase === "running" ? "progress" : "pointer",
          boxShadow: "0 4px 16px rgba(0,0,0,.4), 0 1px 2px rgba(0,0,0,.3)",
          zIndex: 50,
        }}
      >
        {phase === "running" ? (
          <>
            <span className="spin" style={{ display: "inline-flex" }}>
              <I.Refresh size={14} />
            </span>{" "}
            Recalculando…
          </>
        ) : (
          <>
            <I.Sparkles size={14} /> Recalcular ahora
          </>
        )}
      </button>
    </div>
  );
}
