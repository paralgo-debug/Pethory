// Hooks do painel superadmin: carregamento com cancelamento (seguro no StrictMode), debounce e contador de não lidas.
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchAdminUnreadCount } from "./adminApi";
import { ADMIN_NOTIFICATIONS_CHANGED } from "./adminEvents";

const GENERIC_ERROR = "Não foi possível carregar os dados. Toque em Tentar de novo.";

/**
 * Executa `load` ao montar, quando `key` muda e quando `reload()` é chamado.
 * Mantém os dados antigos durante a recarga; ignora respostas de execuções canceladas.
 */
export function useAdminLoader<T>(load: () => Promise<T>, key = "") {
  const loadRef = useRef(load);
  loadRef.current = load;
  const [state, setState] = useState<{ data: T | null; error: string | null; loading: boolean }>({
    data: null,
    error: null,
    loading: true,
  });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: null }));
    loadRef
      .current()
      .then((data) => {
        if (!cancelled) setState({ data, error: null, loading: false });
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setState((s) => ({
            data: s.data,
            error: e instanceof Error && e.message ? e.message : GENERIC_ERROR,
            loading: false,
          }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [tick, key]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}

export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(id);
  }, [value, delayMs]);
  return debounced;
}

/** Não lidas: atualiza ao abrir, ao voltar o foco para a aba e após marcar como lida (sem tempo real). */
export function useAdminUnreadCount(enabled: boolean): number | null {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    let seq = 0;
    const refresh = () => {
      seq += 1;
      const mine = seq;
      void fetchAdminUnreadCount().then((value) => {
        if (!cancelled && mine === seq && value !== null) setCount(value);
      });
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    refresh();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener(ADMIN_NOTIFICATIONS_CHANGED, refresh);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener(ADMIN_NOTIFICATIONS_CHANGED, refresh);
    };
  }, [enabled]);

  return count;
}
