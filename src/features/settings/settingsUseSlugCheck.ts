/* Settings hook: validates a slug and checks availability (debounce 500 ms, stale answers ignored). */
import { useCallback, useEffect, useMemo, useState } from "react";
import { settingsCheckSlug } from "./settingsApi";
import { settingsValidateSlug } from "./settingsSlugLogic";

export type SettingsSlugStatus =
  | { state: "invalid"; message: string }
  | { state: "same" }
  | { state: "checking" }
  | { state: "available" }
  | { state: "taken" }
  | { state: "error"; message: string };

type Remote = { slug: string; result: "available" | "taken" | "error"; message?: string };

export function useSettingsSlugCheck(
  slug: string,
  currentSlug: string | null,
): { status: SettingsSlugStatus; retry: () => void; markTaken: () => void } {
  const validation = useMemo(() => settingsValidateSlug(slug), [slug]);
  const same = slug === (currentSlug ?? "");
  const [remote, setRemote] = useState<Remote | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!validation.ok || same) return undefined;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void settingsCheckSlug(slug).then((res) => {
        if (cancelled) return;
        if (res.error !== null) setRemote({ slug, result: "error", message: res.error });
        else setRemote({ slug, result: res.data ? "available" : "taken" });
      });
    }, 500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [slug, validation.ok, same, attempt]);

  let status: SettingsSlugStatus;
  if (!validation.ok) status = { state: "invalid", message: validation.message };
  else if (same) status = { state: "same" };
  else if (remote && remote.slug === slug) {
    status =
      remote.result === "error"
        ? { state: "error", message: remote.message ?? "Não foi possível verificar o endereço agora." }
        : { state: remote.result };
  } else status = { state: "checking" };

  const retry = useCallback(() => {
    setRemote(null);
    setAttempt((n) => n + 1);
  }, []);
  const markTaken = useCallback(() => setRemote({ slug, result: "taken" }), [slug]);
  return { status, retry, markTaken };
}
