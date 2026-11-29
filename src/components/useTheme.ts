// Hook do tema claro/escuro. Exemplo: const { isDark, toggle } = useTheme();
// Salva em localStorage ("pethory-theme") e alterna a classe "dark" no <html>.
// Várias partes da tela podem usar o hook ao mesmo tempo: elas se sincronizam por um evento.
import { useCallback, useEffect, useState } from "react";

export type Theme = "light" | "dark";

const STORAGE_KEY = "pethory-theme";
const EVENT_NAME = "pethory-theme-change";

function readTheme(): Theme {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // localStorage indisponível: segue para a preferência do sistema
  }
  try {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  } catch {
    return "light";
  }
}

export interface UseThemeResult {
  theme: Theme;
  isDark: boolean;
  toggle: () => void;
  setTheme: (theme: Theme) => void;
}

export function useTheme(): UseThemeResult {
  const [theme, setThemeState] = useState<Theme>(readTheme);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  useEffect(() => {
    const onChange = (event: Event) => {
      const detail = (event as CustomEvent<Theme>).detail;
      if (detail === "light" || detail === "dark") setThemeState(detail);
    };
    window.addEventListener(EVENT_NAME, onChange);
    return () => window.removeEventListener(EVENT_NAME, onChange);
  }, []);

  const setTheme = useCallback((next: Theme) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // sem permissão para salvar: o tema vale só nesta visita
    }
    setThemeState(next);
    window.dispatchEvent(new CustomEvent<Theme>(EVENT_NAME, { detail: next }));
  }, []);

  const toggle = useCallback(() => {
    setTheme(readCurrent() === "dark" ? "light" : "dark");
  }, [setTheme]);

  return { theme, isDark: theme === "dark", toggle, setTheme };
}

function readCurrent(): Theme {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}
