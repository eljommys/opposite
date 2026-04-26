"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { I } from "@/components/icons";
import { useToast } from "@/components/toast";
import { renderMD } from "@/lib/markdown";
import { saveProfile } from "@/lib/actions";

type InterviewMessage = { role: "user" | "assistant"; content: string };

export function ProfileView({ profile }: { profile: string }) {
  const toast = useToast();
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [draft, setDraft] = useState(profile);
  const [dirty, setDirty] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);

  useEffect(() => {
    setDraft(profile);
    setDirty(false);
  }, [profile]);

  const save = () => {
    startTransition(async () => {
      try {
        await saveProfile(draft);
        toast({ message: "Perfil guardado", kind: "pos" });
        setDirty(false);
        router.refresh();
      } catch (e) {
        toast({ message: "Error guardando perfil", kind: "neg" });
      }
    });
  };

  const onAccept = (newMd: string) => {
    setDraft(newMd);
    setDirty(true);
    setChatOpen(false);
    toast({ message: "Perfil regenerado · revisa y guarda", kind: "info" });
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden" }}>
      <div
        style={{
          height: 44,
          padding: "0 24px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: "1px solid var(--border)",
        }}
      >
        <div style={{ fontSize: 12, color: "var(--text-2)", display: "flex", alignItems: "center", gap: 10 }}>
          <span>perfil-inversor.md</span>
          {dirty && <span className="pill warn">cambios sin guardar</span>}
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button className="btn sm" onClick={() => setChatOpen(true)}>
            <I.Sparkles size={12} /> Rehacer entrevista
          </button>
          <button className="btn primary sm" disabled={!dirty} onClick={save}>
            <I.Check size={12} /> Guardar
          </button>
        </div>
      </div>

      <div style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 1fr", overflow: "hidden" }}>
        <div style={{ borderRight: "1px solid var(--border)", display: "flex", flexDirection: "column" }}>
          <div
            style={{
              padding: "8px 16px",
              fontSize: 11,
              color: "var(--text-3)",
              textTransform: "uppercase",
              letterSpacing: ".08em",
              borderBottom: "1px solid var(--border)",
            }}
          >
            Editor
          </div>
          <textarea
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setDirty(e.target.value !== profile);
            }}
            spellCheck={false}
            style={{
              flex: 1,
              background: "var(--bg)",
              border: 0,
              outline: 0,
              padding: "20px 28px",
              fontFamily: "var(--font-geist-mono), monospace",
              fontSize: 13,
              lineHeight: 1.7,
              color: "var(--text)",
              resize: "none",
            }}
          />
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              padding: "8px 16px",
              fontSize: 11,
              color: "var(--text-3)",
              textTransform: "uppercase",
              letterSpacing: ".08em",
              borderBottom: "1px solid var(--border)",
            }}
          >
            Preview
          </div>
          <div style={{ flex: 1, overflow: "auto", padding: "20px 32px" }}>
            {renderMD(draft)}
          </div>
        </div>
      </div>

      {chatOpen && <InterviewPanel onClose={() => setChatOpen(false)} onAccept={onAccept} />}
    </div>
  );
}

function InterviewPanel({
  onClose,
  onAccept,
}: {
  onClose: () => void;
  onAccept: (md: string) => void;
}) {
  const [messages, setMessages] = useState<InterviewMessage[]>([]);
  const [input, setInput] = useState("");
  const [phase, setPhase] = useState<"idle" | "loading" | "done">("idle");
  const [savedMd, setSavedMd] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    // Kick off with an empty user message so Claude asks first question.
    if (messages.length === 0) {
      void next([{ role: "user", content: "Hola, empezamos la entrevista." }]);
    }
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, phase]);

  async function next(msgs: InterviewMessage[]) {
    setPhase("loading");
    setError(null);
    try {
      const res = await fetch("/api/profile/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: msgs }),
      });
      if (!res.ok) {
        const body = await res.text();
        if (res.status === 500 && /ANTHROPIC_API_KEY/i.test(body)) {
          throw new Error(
            "Falta OPPOSITE_ANTHROPIC_API_KEY (o ANTHROPIC_API_KEY) en el servidor. " +
              "Si tu shell exporta ANTHROPIC_API_KEY vacío (Claude Code CLI), usa OPPOSITE_ANTHROPIC_API_KEY en .env.local. " +
              "Reinicia el proceso tras editar.",
          );
        }
        throw new Error(`HTTP ${res.status}: ${body.slice(0, 200)}`);
      }
      const data = (await res.json()) as {
        assistantText: string;
        savedMarkdown: string | null;
      };
      const updated: InterviewMessage[] = [
        ...msgs,
        { role: "assistant", content: data.assistantText },
      ];
      setMessages(updated);
      if (data.savedMarkdown) {
        setSavedMd(data.savedMarkdown);
        setPhase("done");
      } else {
        setPhase("idle");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error desconocido");
      setPhase("idle");
    }
  }

  const send = () => {
    if (!input.trim() || phase !== "idle") return;
    const updated: InterviewMessage[] = [
      ...messages,
      { role: "user", content: input.trim() },
    ];
    setInput("");
    void next(updated);
  };

  // Filter the bootstrap user message from display.
  const visible = messages.slice(1);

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
        style={{ width: 720, maxHeight: "88vh", display: "flex", flexDirection: "column" }}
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
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <I.Sparkles size={14} style={{ color: "var(--accent)" }} />
            <span style={{ fontSize: 13, fontWeight: 600 }}>Entrevista de perfil</span>
            <span style={{ fontSize: 11, color: "var(--text-3)" }} className="num">
              {phase === "loading" && "pensando…"}
              {phase === "done" && "perfil listo"}
            </span>
          </div>
          <button
            className="btn ghost sm"
            onClick={onClose}
            style={{ width: 26, padding: 0, justifyContent: "center", borderColor: "transparent" }}
          >
            <I.X size={13} />
          </button>
        </div>

        <div
          ref={scrollRef}
          style={{
            flex: 1,
            overflow: "auto",
            padding: 18,
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}
        >
          {visible.map((m, i) => (
            <ChatBubble key={i} role={m.role}>{m.content}</ChatBubble>
          ))}
          {phase === "loading" && (
            <div style={{ fontSize: 12, color: "var(--text-2)", display: "flex", alignItems: "center", gap: 8 }}>
              <span className="spin" style={{ display: "inline-flex" }}>
                <I.Refresh size={12} />
              </span>
              Pensando…
            </div>
          )}
          {savedMd && (
            <div style={{ marginTop: 8 }}>
              <div className="label">Borrador final</div>
              <div className="card" style={{ padding: 16, background: "var(--bg)" }}>
                {renderMD(savedMd)}
              </div>
            </div>
          )}
          {error && (
            <div
              style={{
                fontSize: 12,
                color: "var(--neg)",
                background: "color-mix(in oklab, var(--neg) 8%, transparent)",
                border: "1px solid color-mix(in oklab, var(--neg) 30%, var(--border))",
                borderRadius: "var(--r-sm)",
                padding: "10px 12px",
                display: "flex",
                gap: 8,
                alignItems: "flex-start",
                lineHeight: 1.5,
              }}
            >
              <I.AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{error}</span>
            </div>
          )}
        </div>

        <div style={{ padding: 12, borderTop: "1px solid var(--border)", display: "flex", gap: 8 }}>
          {phase !== "done" && (
            <>
              <input
                className="input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                placeholder="Tu respuesta…"
                disabled={phase === "loading"}
                autoFocus
              />
              <button className="btn primary" onClick={send} disabled={!input.trim() || phase === "loading"}>
                <I.Send size={13} /> Enviar
              </button>
            </>
          )}
          {phase === "done" && savedMd && (
            <>
              <button className="btn ghost" onClick={onClose}>Descartar</button>
              <span style={{ flex: 1 }} />
              <button className="btn primary" onClick={() => onAccept(savedMd)}>
                <I.Check size={13} /> Aplicar al perfil
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function ChatBubble({ role, children }: { role: "user" | "assistant"; children: ReactNode }) {
  const isUser = role === "user";
  return (
    <div style={{ display: "flex", justifyContent: isUser ? "flex-end" : "flex-start" }}>
      <div
        style={{
          maxWidth: "78%",
          padding: "10px 14px",
          borderRadius: 10,
          background: isUser ? "var(--surface-2)" : "transparent",
          border: "1px solid var(--border)",
          fontSize: 13,
          lineHeight: 1.5,
          color: isUser ? "var(--text)" : "var(--text-2)",
          whiteSpace: "pre-wrap",
        }}
      >
        {children}
      </div>
    </div>
  );
}
