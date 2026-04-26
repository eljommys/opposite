"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { I } from "@/components/icons";
import { useAppState } from "@/components/app-state";

const NAV = [
  { id: "dashboard", href: "/dashboard", label: "Dashboard", icon: I.Dashboard },
  { id: "holdings", href: "/holdings", label: "Holdings", icon: I.Wallet },
  { id: "rebalance", href: "/rebalance", label: "Rebalance", icon: I.Filter },
  { id: "profile", href: "/profile", label: "Perfil", icon: I.User },
  { id: "recommendations", href: "/recommendations", label: "Recomendaciones", icon: I.Sparkles },
  { id: "news", href: "/news", label: "Noticias", icon: I.News },
  { id: "settings", href: "/settings", label: "Settings", icon: I.Settings },
];

export function Sidebar() {
  const { sidebarCollapsed, setSidebarCollapsed } = useAppState();
  const pathname = usePathname();
  const collapsed = sidebarCollapsed;
  const w = collapsed ? 60 : 220;

  return (
    <aside
      style={{
        width: w,
        flexShrink: 0,
        borderRight: "1px solid var(--border)",
        background: "var(--surface)",
        display: "flex",
        flexDirection: "column",
        transition: "width 200ms ease",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          height: 56,
          padding: "0 14px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: "1px solid var(--border)",
        }}
      >
        {!collapsed && (
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Logo />
            <span style={{ fontWeight: 600, fontSize: 13, letterSpacing: ".01em" }}>
              Patrimonio
            </span>
          </div>
        )}
        {collapsed && (
          <div style={{ margin: "0 auto" }}>
            <Logo />
          </div>
        )}
        {!collapsed && (
          <button
            onClick={() => setSidebarCollapsed(true)}
            className="btn ghost"
            style={{
              height: 26,
              width: 26,
              padding: 0,
              justifyContent: "center",
              borderColor: "transparent",
            }}
            title="Colapsar"
          >
            <I.ChevLeft size={14} />
          </button>
        )}
      </div>

      <nav
        style={{
          flex: 1,
          padding: "10px 8px",
          display: "flex",
          flexDirection: "column",
          gap: 2,
        }}
      >
        {NAV.map((n) => {
          const Ic = n.icon;
          const isActive = pathname.startsWith(n.href);
          return (
            <Link
              key={n.id}
              href={n.href}
              title={collapsed ? n.label : undefined}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                height: 34,
                padding: collapsed ? 0 : "0 10px",
                justifyContent: collapsed ? "center" : "flex-start",
                background: isActive ? "var(--surface-2)" : "transparent",
                border:
                  "1px solid " + (isActive ? "var(--border)" : "transparent"),
                color: isActive ? "var(--text)" : "var(--text-2)",
                borderRadius: "var(--r-sm)",
                fontSize: 13,
                width: "100%",
                textDecoration: "none",
                transition: "background 120ms ease",
              }}
            >
              <Ic size={16} />
              {!collapsed && <span>{n.label}</span>}
            </Link>
          );
        })}
      </nav>

      <div style={{ padding: 8, borderTop: "1px solid var(--border)" }}>
        {collapsed ? (
          <button
            onClick={() => setSidebarCollapsed(false)}
            className="btn ghost"
            style={{
              width: "100%",
              height: 32,
              padding: 0,
              justifyContent: "center",
              borderColor: "transparent",
            }}
            title="Expandir"
          >
            <I.ChevRight size={14} />
          </button>
        ) : (
          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="btn ghost"
            style={{
              width: "100%",
              justifyContent: "flex-start",
              borderColor: "transparent",
              color: "var(--text-2)",
            }}
          >
            <I.Logout size={14} /> Salir
          </button>
        )}
      </div>
    </aside>
  );
}

function Logo() {
  return (
    <div
      style={{
        width: 22,
        height: 22,
        borderRadius: 5,
        background: "var(--text)",
        color: "var(--bg)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontWeight: 700,
        fontSize: 12,
        fontFamily: "var(--font-geist-mono), monospace",
      }}
    >
      P
    </div>
  );
}
