"use client";

import type { ReactNode } from "react";
import { useAppState } from "@/components/app-state";
import { useLocale } from "@/components/locale";

export function SettingsView() {
  const { theme, setTheme, density, setDensity } = useAppState();
  const { locale, setLocale, fmt } = useLocale();
  return (
    <div style={{ flex: 1, overflow: "auto", padding: 24 }}>
      <div
        style={{
          maxWidth: 640,
          display: "flex",
          flexDirection: "column",
          gap: 20,
        }}
      >
        <SettingRow label="Tema" desc="Apariencia general del panel">
          <div style={{ display: "flex", gap: 6 }}>
            {(["dark", "light"] as const).map((v) => (
              <button
                key={v}
                className={`btn sm ${theme === v ? "primary" : ""}`}
                onClick={() => setTheme(v)}
                style={{ textTransform: "capitalize" }}
              >
                {v}
              </button>
            ))}
          </div>
        </SettingRow>
        <SettingRow
          label="Decimales"
          desc={`Separador de miles y decimales · vista previa: ${fmt.usd(1234567.89)}`}
        >
          <div style={{ display: "flex", gap: 6 }}>
            {(
              [
                ["en-US", "Punto · 1,234.56"],
                ["es-ES", "Coma · 1.234,56"],
              ] as const
            ).map(([v, l]) => (
              <button
                key={v}
                className={`btn sm ${locale === v ? "primary" : ""}`}
                onClick={() => setLocale(v)}
              >
                {l}
              </button>
            ))}
          </div>
        </SettingRow>
        <SettingRow
          label="Densidad"
          desc="Espaciado vertical de tablas y secciones"
        >
          <div style={{ display: "flex", gap: 6 }}>
            {(
              [
                ["compact", "Compacta"],
                ["normal", "Normal"],
                ["comfortable", "Cómoda"],
              ] as const
            ).map(([v, l]) => (
              <button
                key={v}
                className={`btn sm ${density === v ? "primary" : ""}`}
                onClick={() => setDensity(v)}
              >
                {l}
              </button>
            ))}
          </div>
        </SettingRow>
        <SettingRow
          label="Cron de recomendaciones"
          desc="Frecuencia de evaluación automática"
        >
          <select className="select" defaultValue="weekly" style={{ width: 200 }}>
            <option value="daily">Diaria · 07:00 UTC</option>
            <option value="weekly">Semanal · viernes 07:00 UTC</option>
            <option value="biweekly">Quincenal</option>
            <option value="off">Desactivado</option>
          </select>
        </SettingRow>
        <SettingRow
          label="Fuentes de precios"
          desc="Proveedor por tipo de asset"
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "auto 1fr",
              gap: "8px 14px",
              fontSize: 12,
              alignItems: "center",
            }}
          >
            <span style={{ color: "var(--text-2)" }}>Cripto</span>
            <span className="num">CoinGecko Pro</span>
            <span style={{ color: "var(--text-2)" }}>Equity</span>
            <span className="num">Yahoo Finance · 15 min delay</span>
            <span style={{ color: "var(--text-2)" }}>Metales</span>
            <span className="num">LBMA AM Fix</span>
            <span style={{ color: "var(--text-2)" }}>FX</span>
            <span className="num">ECB reference</span>
          </div>
        </SettingRow>
        <SettingRow
          label="Exportar datos"
          desc="Descarga completa de holdings, lots y perfil en JSON"
        >
          <button className="btn sm">Descargar export.json</button>
        </SettingRow>
      </div>
    </div>
  );
}

function SettingRow({
  label,
  desc,
  children,
}: {
  label: string;
  desc: string;
  children: ReactNode;
}) {
  return (
    <div
      className="card"
      style={{
        padding: 18,
        display: "grid",
        gridTemplateColumns: "1fr auto",
        gap: 24,
        alignItems: "center",
      }}
    >
      <div>
        <div style={{ fontSize: 13, fontWeight: 500 }}>{label}</div>
        <div
          style={{
            fontSize: 12,
            color: "var(--text-2)",
            marginTop: 2,
          }}
        >
          {desc}
        </div>
      </div>
      <div>{children}</div>
    </div>
  );
}
