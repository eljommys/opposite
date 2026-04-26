"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";

type Theme = "dark" | "light";
type Density = "compact" | "normal" | "comfortable";

type AppState = {
  lastSync: number;
  refreshSync: () => void;
  theme: Theme;
  setTheme: Dispatch<SetStateAction<Theme>>;
  density: Density;
  setDensity: Dispatch<SetStateAction<Density>>;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: Dispatch<SetStateAction<boolean>>;
};

const Ctx = createContext<AppState | null>(null);

export function AppStateProvider({
  children,
  initialLastSync,
}: {
  children: ReactNode;
  initialLastSync?: number;
}) {
  const [lastSync, setLastSync] = useState<number>(
    () => initialLastSync ?? Date.now(),
  );
  const [theme, setTheme] = useState<Theme>("dark");
  const [density, setDensity] = useState<Density>("normal");
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", theme);
    root.setAttribute("data-density", density);
  }, [theme, density]);

  const refreshSync = useCallback(() => setLastSync(Date.now()), []);

  return (
    <Ctx.Provider
      value={{
        lastSync,
        refreshSync,
        theme,
        setTheme,
        density,
        setDensity,
        sidebarCollapsed,
        setSidebarCollapsed,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useAppState() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAppState must be used within AppStateProvider");
  return ctx;
}
