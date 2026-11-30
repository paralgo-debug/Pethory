/**
 * SlugField.tsx — Pethory onboarding
 * Campo do endereço da página pública: valida o formato, confere a disponibilidade (debounce de 500 ms)
 * e mostra o estado. Reaproveitável pelo painel. Respostas antigas nunca sobrescrevem a mais nova.
 */
import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { Button, TextField } from "../../components";
import { supabase } from "../../lib/supabase";
import { PUBLIC_PAGE_HOST_PATH } from "./constants";
import { suggestSlug, validateSlugFormat } from "./slug";
import type { SlugStatus } from "./types";

export interface SlugFieldProps {
  value: string;
  onChange: (value: string) => void;
  /** Chamado quando o estado muda; `slug` é o valor ao qual o estado se refere. */
  onStatusChange?: (status: SlugStatus, slug: string) => void;
  /** Nome do pet shop, usado para sugerir um endereço. */
  suggestionFrom?: string;
  /** Slug que o banco recusou por já estar em uso (disputa entre usuários). */
  takenSlug?: string | null;
  label?: string;
}

function statusMessage(status: SlugStatus, value: string): { text: string; tone: "muted" | "ok" | "error" } {
  switch (status) {
    case "checking":
      return { text: "Verificando...", tone: "muted" };
    case "available":
      return { text: "Disponível", tone: "ok" };
    case "taken":
      return { text: "Já está em uso. Escolha outro endereço.", tone: "error" };
    case "invalid":
      return { text: validateSlugFormat(value) ?? "Formato inválido", tone: "error" };
    case "error":
      return { text: "Não foi possível verificar agora. Confira sua conexão e tente de novo.", tone: "error" };
    default:
      return { text: "Digite o endereço da sua página.", tone: "muted" };
  }
}

export function SlugField({
  value,
  onChange,
  onStatusChange,
  suggestionFrom,
  takenSlug,
  label = "Nome do endereço",
}: SlugFieldProps) {
  const [result, setResult] = useState<{ slug: string; status: "available" | "taken" | "error" } | null>(null);
  const [recheck, setRecheck] = useState(0);
  const statusCallback = useRef(onStatusChange);
  statusCallback.current = onStatusChange;

  useEffect(() => {
    if (value === "" || validateSlugFormat(value) !== null) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const { data, error } = await supabase.rpc("is_slug_available", { p_slug: value });
          if (cancelled) return;
          if (error || typeof data !== "boolean") setResult({ slug: value, status: "error" });
          else setResult({ slug: value, status: data ? "available" : "taken" });
        } catch {
          if (!cancelled) setResult({ slug: value, status: "error" });
        }
      })();
    }, 500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [value, recheck]);

  let status: SlugStatus;
  if (value === "") status = "empty";
  else if (validateSlugFormat(value) !== null) status = "invalid";
  else if (takenSlug && takenSlug === value) status = "taken";
  else if (result && result.slug === value) status = result.status;
  else status = "checking";

  useEffect(() => {
    statusCallback.current?.(status, value);
  }, [status, value]);

  const suggestion = suggestionFrom ? suggestSlug(suggestionFrom) : "";
  const msg = statusMessage(status, value);
  const msgClass =
    msg.tone === "ok" ? "text-brand" : msg.tone === "error" ? "text-[color:var(--danger)]" : "text-muted";

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    onChange(e.target.value.toLowerCase().replace(/\s+/g, "-"));
  };

  return (
    <div className="flex flex-col gap-2">
      <p className="break-all text-sm text-muted">
        Seu endereço: <span className="font-medium text-ink">{PUBLIC_PAGE_HOST_PATH}</span>
        <span className="font-medium text-brand">{value || "seu-pet-shop"}</span>
      </p>
      <TextField
        label={label}
        value={value}
        onChange={handleChange}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        maxLength={60}
        hint="Use letras minúsculas, números e hífens. Exemplo: meu-pet-shop"
        error={status === "invalid" || status === "taken" || status === "error" ? msg.text : undefined}
      />
      <p aria-live="polite" className={`min-h-6 text-sm ${msgClass}`}>
        {status === "invalid" || status === "taken" || status === "error" ? "" : msg.text}
      </p>
      {status === "error" && (
        <Button
          variant="secondary"
          onClick={() => {
            setResult(null);
            setRecheck((n) => n + 1);
          }}
        >
          Verificar de novo
        </Button>
      )}
      {value === "" && suggestion.length > 0 && (
        <Button variant="secondary" onClick={() => onChange(suggestion)}>
          {`Usar “${suggestion}”`}
        </Button>
      )}
    </div>
  );
}

export default SlugField;
