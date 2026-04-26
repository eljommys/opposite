"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { I } from "@/components/icons";

export function LoginView() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [pwd, setPwd] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email || !pwd) {
      setErr("Email y contraseña requeridos");
      return;
    }
    setErr(null);
    setLoading(true);
    try {
      const res = await signIn("credentials", {
        email,
        password: pwd,
        redirect: false,
      });
      if (res?.error || !res?.ok) {
        setErr("Credenciales incorrectas");
        setLoading(false);
        return;
      }
      router.replace("/dashboard");
    } catch (e) {
      setErr("Error de red");
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        width: "100vw",
        height: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        position: "relative",
      }}
    >
      <div className="login-bg" />
      <form onSubmit={submit} style={{ position: "relative", width: 360 }}>
        <div className="card" style={{ padding: 28 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              marginBottom: 24,
            }}
          >
            <div
              style={{
                width: 26,
                height: 26,
                borderRadius: 6,
                background: "var(--text)",
                color: "var(--bg)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 700,
                fontSize: 13,
                fontFamily: "var(--font-geist-mono), monospace",
              }}
            >
              P
            </div>
            <div>
              <div style={{ fontWeight: 600, fontSize: 14 }}>Patrimonio</div>
              <div style={{ fontSize: 11, color: "var(--text-2)" }}>
                Panel privado
              </div>
            </div>
          </div>

          <label className="label">Email</label>
          <div style={{ position: "relative", marginBottom: 14 }}>
            <I.Mail
              size={14}
              style={{
                position: "absolute",
                left: 10,
                top: 10,
                color: "var(--text-3)",
              }}
            />
            <input
              type="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@email.com"
              style={{ paddingLeft: 32 }}
              autoComplete="email"
              autoFocus
            />
          </div>

          <label className="label">Contraseña</label>
          <div style={{ position: "relative", marginBottom: 18 }}>
            <I.Lock
              size={14}
              style={{
                position: "absolute",
                left: 10,
                top: 10,
                color: "var(--text-3)",
              }}
            />
            <input
              type={showPwd ? "text" : "password"}
              className="input"
              value={pwd}
              onChange={(e) => setPwd(e.target.value)}
              placeholder="••••••••"
              style={{ paddingLeft: 32, paddingRight: 32 }}
              autoComplete="current-password"
            />
            <button
              type="button"
              onClick={() => setShowPwd((s) => !s)}
              style={{
                position: "absolute",
                right: 6,
                top: 5,
                background: "transparent",
                border: 0,
                cursor: "pointer",
                color: "var(--text-3)",
                padding: 6,
              }}
              tabIndex={-1}
            >
              {showPwd ? <I.EyeOff size={14} /> : <I.Eye size={14} />}
            </button>
          </div>

          {err && (
            <div
              style={{
                fontSize: 12,
                color: "var(--neg)",
                marginBottom: 12,
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <I.AlertTriangle size={12} /> {err}
            </div>
          )}

          <button
            type="submit"
            className="btn primary"
            style={{
              width: "100%",
              height: 36,
              justifyContent: "center",
            }}
            disabled={loading}
          >
            {loading ? (
              <>
                <span className="spin" style={{ display: "inline-block" }}>
                  <I.Refresh size={14} />
                </span>{" "}
                Verificando…
              </>
            ) : (
              "Entrar"
            )}
          </button>
        </div>

        <div
          style={{
            marginTop: 14,
            textAlign: "center",
            fontSize: 11,
            color: "var(--text-3)",
            fontFamily: "var(--font-geist-mono), monospace",
          }}
        >
          v0.4.2 · build 2026.04.26
        </div>
      </form>
    </div>
  );
}
