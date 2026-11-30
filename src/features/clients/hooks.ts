// Hooks pequenos: debounce, lista paginada sem corrida, URLs assinadas e aviso ao sair.
import { useCallback, useEffect, useRef, useState } from "react";
import { getSignedUrls } from "./api";
import type { Result } from "./types";

export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

type Fetcher<T> = (offset: number, limit: number) => Promise<Result<T[]>>;

/**
 * Lista paginada. `resetKey` muda -> recarrega do zero. Resposta antiga (de busca anterior)
 * é descartada pelo contador de requisições. O fetcher recebe limit = pageSize + 1 para
 * saber se há mais itens.
 */
export function usePagedList<T>(fetcher: Fetcher<T>, resetKey: string, pageSize = 30) {
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [moreError, setMoreError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);

  const requestRef = useRef(0);
  const countRef = useRef(0);
  const busyMoreRef = useRef(false);

  const load = useCallback(async () => {
    const id = ++requestRef.current;
    busyMoreRef.current = false;
    setLoading(true);
    setLoadingMore(false);
    setError(null);
    setMoreError(null);
    const res = await fetcherRef.current(0, pageSize + 1);
    if (id !== requestRef.current) return;
    if (!res.ok) {
      countRef.current = 0;
      setItems([]);
      setHasMore(false);
      setError(res.error);
      setLoading(false);
      return;
    }
    const page = res.data.slice(0, pageSize);
    countRef.current = page.length;
    setItems(page);
    setHasMore(res.data.length > pageSize);
    setLoading(false);
  }, [pageSize]);

  useEffect(() => {
    void load();
    return () => {
      requestRef.current += 1;
    };
  }, [load, resetKey]);

  const loadMore = useCallback(async () => {
    if (busyMoreRef.current) return;
    busyMoreRef.current = true;
    const id = requestRef.current;
    setLoadingMore(true);
    setMoreError(null);
    const res = await fetcherRef.current(countRef.current, pageSize + 1);
    if (id !== requestRef.current) return;
    busyMoreRef.current = false;
    setLoadingMore(false);
    if (!res.ok) {
      setMoreError(res.error);
      return;
    }
    const page = res.data.slice(0, pageSize);
    countRef.current += page.length;
    setItems((prev) => [...prev, ...page]);
    setHasMore(res.data.length > pageSize);
  }, [pageSize]);

  return { items, loading, loadingMore, error, moreError, hasMore, reload: load, loadMore };
}

/** URLs assinadas (1 h) dos caminhos de foto, buscadas em lote; só busca o que falta. */
export function useSignedUrls(paths: (string | null)[]): Map<string, string> {
  const [urls, setUrls] = useState<Map<string, string>>(() => new Map());
  const knownRef = useRef<Map<string, string>>(new Map());
  const key = Array.from(new Set(paths.filter((p): p is string => !!p)))
    .sort()
    .join("|");

  useEffect(() => {
    if (key === "") return;
    const missing = key.split("|").filter((p) => !knownRef.current.has(p));
    if (missing.length === 0) return;
    let cancelled = false;
    void getSignedUrls(missing).then((found) => {
      if (cancelled || found.size === 0) return;
      found.forEach((url, path) => knownRef.current.set(path, url));
      setUrls(new Map(knownRef.current));
    });
    return () => {
      cancelled = true;
    };
  }, [key]);

  return urls;
}

/** Pede confirmação do navegador ao fechar/recarregar a aba com alterações não salvas. */
export function useBeforeUnloadWarning(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [active]);
}
