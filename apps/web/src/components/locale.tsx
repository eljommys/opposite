"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { createFmt, type Fmt, type NumberLocale } from "@/lib/format";

type Ctx = {
  locale: NumberLocale;
  setLocale: (l: NumberLocale) => void;
  fmt: Fmt;
};

const LocaleCtx = createContext<Ctx | null>(null);

const COOKIE_KEY = "numLocale";
const ONE_YEAR = 60 * 60 * 24 * 365;

export function LocaleProvider({
  initialLocale,
  children,
}: {
  initialLocale: NumberLocale;
  children: ReactNode;
}) {
  const [locale, setLocaleState] = useState<NumberLocale>(initialLocale);

  const setLocale = useCallback((next: NumberLocale) => {
    setLocaleState(next);
    document.cookie = `${COOKIE_KEY}=${next}; path=/; max-age=${ONE_YEAR}; SameSite=Lax`;
  }, []);

  const fmt = useMemo(() => createFmt(locale), [locale]);

  return (
    <LocaleCtx.Provider value={{ locale, setLocale, fmt }}>
      {children}
    </LocaleCtx.Provider>
  );
}

export function useLocale() {
  const ctx = useContext(LocaleCtx);
  if (!ctx) throw new Error("useLocale must be used within LocaleProvider");
  return ctx;
}

export function useFmt(): Fmt {
  return useLocale().fmt;
}
