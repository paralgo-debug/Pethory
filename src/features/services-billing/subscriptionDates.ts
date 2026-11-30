// Date formatting in the pet shop's time zone (never the phone's). Invalid zones fall back to America/Sao_Paulo.
const FALLBACK_ZONE = "America/Sao_Paulo";

function safeZone(timeZone: string | null | undefined): string {
  if (!timeZone) return FALLBACK_ZONE;
  try {
    new Intl.DateTimeFormat("pt-BR", { timeZone });
    return timeZone;
  } catch {
    return FALLBACK_ZONE;
  }
}

/** "2026-12-10T03:00:00Z" -> "10/12/2026" in the given zone; "—" when empty or invalid. */
export function formatDateInZone(iso: string | null | undefined, timeZone: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: safeZone(timeZone),
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}
