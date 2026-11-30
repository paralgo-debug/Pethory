// hooks.ts — hooks do painel: fuso do pet shop, atualização ao voltar para a aba e contador de pendentes.
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../auth";
import { countPending, subscribeAppointmentsChanged } from "./api";
import { safeTimeZone, startOfTodayIso } from "./datetime";

/** Fuso do pet shop (validado) ou o padrão. */
export function useShopTimeZone(): string {
  const { establishment } = useAuth();
  return safeTimeZone(establishment?.timezone);
}

/**
 * Chama `callback` quando a aba volta a ficar visível/recebe foco e quando um agendamento muda.
 * Ignora chamadas repetidas em menos de 1,5 s (focus e visibilitychange costumam vir juntos).
 */
export function useAutoRefresh(callback: () => void, enabled = true): void {
  const cbRef = useRef(callback);
  cbRef.current = callback;

  useEffect(() => {
    if (!enabled) return undefined;
    let last = 0;
    const run = (force: boolean) => {
      const now = Date.now();
      if (!force && now - last < 1500) return;
      last = now;
      cbRef.current();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") run(false);
    };
    const onFocus = () => run(false);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    const unsubscribe = subscribeAppointmentsChanged(() => run(true));
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
      unsubscribe();
    };
  }, [enabled]);
}

/**
 * Quantidade de agendamentos pendentes de hoje em diante (no fuso do pet shop).
 * Atualiza ao montar, ao voltar para a aba, após ações e a cada 60 s só com a aba visível.
 */
export function usePendingCount(establishmentId: string | null, timeZone: string): number | null {
  const [count, setCount] = useState<number | null>(null);
  const requestRef = useRef(0);

  const refresh = useRef<() => void>(() => undefined);
  refresh.current = () => {
    if (!establishmentId) return;
    const requestId = ++requestRef.current;
    countPending(establishmentId, startOfTodayIso(timeZone))
      .then((n) => {
        if (requestId === requestRef.current) setCount(n);
      })
      .catch(() => {
        // Mantém o último valor conhecido; o contador é só um indicador.
      });
  };

  useEffect(() => {
    if (!establishmentId) {
      setCount(null);
      return undefined;
    }
    refresh.current();
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") refresh.current();
    }, 60_000);
    return () => {
      window.clearInterval(interval);
      requestRef.current++; // descarta respostas pendentes
    };
  }, [establishmentId, timeZone]);

  useAutoRefresh(() => refresh.current(), Boolean(establishmentId));

  return count;
}
