export const BASE_CURRENCY = "USD";

export type NumberLocale = "en-US" | "es-ES";

export type Fmt = ReturnType<typeof createFmt>;

export function createFmt(locale: NumberLocale = "en-US") {
  const moneyFmt = (currency: string, d: number) =>
    new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      minimumFractionDigits: d,
      maximumFractionDigits: d,
    });

  const numFmt = (d: number) =>
    new Intl.NumberFormat(locale, {
      minimumFractionDigits: d,
      maximumFractionDigits: d,
    });

  const qtyFmt = (d: number) =>
    new Intl.NumberFormat(locale, {
      minimumFractionDigits: 0,
      maximumFractionDigits: d,
    });

  const decSep = locale === "es-ES" ? "," : ".";
  const pctNum = (n: number, d: number) => {
    const fixed = n.toFixed(d);
    return decSep === "," ? fixed.replace(".", ",") : fixed;
  };

  return {
    locale,
    money: (n: number, currency = BASE_CURRENCY, d = 2) =>
      moneyFmt(currency, d).format(n),
    usd: (n: number, d = 2) => moneyFmt("USD", d).format(n),
    eur: (n: number, d = 2) => moneyFmt(BASE_CURRENCY, d).format(n),
    num: (n: number, d = 2) => numFmt(d).format(n),
    pct: (n: number, d = 2) => `${pctNum(n, d)}%`,
    sign: (n: number, d = 2) =>
      `${n >= 0 ? "+" : "−"}${pctNum(Math.abs(n), d)}%`,
    signMoney: (n: number, currency = BASE_CURRENCY, d = 0) =>
      `${n >= 0 ? "+" : "−"}${moneyFmt(currency, d).format(Math.abs(n))}`,
    signEur: (n: number, d = 0) =>
      `${n >= 0 ? "+" : "−"}${moneyFmt(BASE_CURRENCY, d).format(Math.abs(n))}`,
    signUsd: (n: number, d = 0) =>
      `${n >= 0 ? "+" : "−"}${moneyFmt("USD", d).format(Math.abs(n))}`,
    qty: (n: number, d = 4) => qtyFmt(d).format(n),
  };
}

// Default formatter for non-context contexts (server-only paths).
export const fmt = createFmt("en-US");

export function timeAgo(iso: string | number) {
  const then = typeof iso === "number" ? iso : new Date(iso).getTime();
  const s = Math.floor((Date.now() - then) / 1000);
  if (s < 60) return `hace ${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `hace ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `hace ${h}h`;
  const d = Math.floor(h / 24);
  if (d < 30) return `hace ${d}d`;
  const mo = Math.floor(d / 30);
  return `hace ${mo} mes${mo > 1 ? "es" : ""}`;
}

export function formatDateTime(iso: string) {
  const dt = new Date(iso);
  const date = dt.toLocaleDateString("es-ES", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const time = dt.toLocaleTimeString("es-ES", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${date} · ${time}`;
}
