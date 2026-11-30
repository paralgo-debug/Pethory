/**
 * useSaveQueue.ts — Pethory onboarding
 * Fila simples de salvamento: tarefas rodam uma de cada vez; por chave, a última tarefa vence;
 * `delay` faz debounce; `flush` espera tudo terminar; falhas ficam guardadas para `retry`.
 */
import { useCallback, useEffect, useRef, useState } from "react";

export type SaveStatus = "idle" | "saving" | "saved" | "error";
export type SaveTask = () => Promise<boolean>;

export interface SaveQueue {
  status: SaveStatus;
  queue: (key: string, task: SaveTask, delayMs?: number) => void;
  flush: () => Promise<boolean>;
  retry: () => void;
}

export function useSaveQueue(): SaveQueue {
  const [status, setStatus] = useState<SaveStatus>("idle");
  const scheduled = useRef(new Map<string, SaveTask>());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const ready = useRef(new Map<string, SaveTask>());
  const failed = useRef(new Map<string, SaveTask>());
  const runner = useRef<Promise<void> | null>(null);
  const mounted = useRef(true);

  const drain = useCallback((): Promise<void> => {
    if (runner.current) return runner.current;
    const p = (async () => {
      await Promise.resolve();
      while (ready.current.size > 0) {
        const first = ready.current.entries().next();
        if (first.done) break;
        const [key, task] = first.value;
        ready.current.delete(key);
        let ok = false;
        try {
          ok = await task();
        } catch {
          ok = false;
        }
        if (ok) failed.current.delete(key);
        else failed.current.set(key, task);
      }
      runner.current = null;
      if (mounted.current) {
        if (failed.current.size > 0) setStatus("error");
        else if (scheduled.current.size > 0) setStatus("saving");
        else setStatus("saved");
      }
    })();
    runner.current = p;
    return p;
  }, []);

  const moveToReady = useCallback(
    (key: string) => {
      const task = scheduled.current.get(key);
      if (!task) return;
      scheduled.current.delete(key);
      const timer = timers.current.get(key);
      if (timer !== undefined) {
        clearTimeout(timer);
        timers.current.delete(key);
      }
      ready.current.set(key, task);
      void drain();
    },
    [drain],
  );

  const queue = useCallback(
    (key: string, task: SaveTask, delayMs = 0) => {
      scheduled.current.set(key, task);
      failed.current.delete(key);
      const old = timers.current.get(key);
      if (old !== undefined) clearTimeout(old);
      timers.current.delete(key);
      setStatus("saving");
      if (delayMs <= 0) {
        moveToReady(key);
      } else {
        timers.current.set(
          key,
          setTimeout(() => moveToReady(key), delayMs),
        );
      }
    },
    [moveToReady],
  );

  const flush = useCallback(async (): Promise<boolean> => {
    for (const key of Array.from(scheduled.current.keys())) moveToReady(key);
    await (runner.current ?? Promise.resolve());
    return failed.current.size === 0;
  }, [moveToReady]);

  const retry = useCallback(() => {
    failed.current.forEach((task, key) => ready.current.set(key, task));
    failed.current.clear();
    setStatus("saving");
    void drain();
  }, [drain]);

  useEffect(() => {
    mounted.current = true;
    const sched = scheduled.current;
    return () => {
      mounted.current = false;
      // Ao sair da tela, envia o que ainda estava esperando o debounce.
      for (const key of Array.from(sched.keys())) moveToReady(key);
    };
  }, [moveToReady]);

  return { status, queue, flush, retry };
}
