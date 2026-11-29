// Utilitários internos (não precisa importar nas telas).
// cx("a", cond && "b") junta classes; FOCUS_RING e FIELD_BORDER são classes Tailwind escritas por extenso.

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface";

export const FIELD_BORDER = "border-[color-mix(in_srgb,var(--ink)_60%,transparent)]";
