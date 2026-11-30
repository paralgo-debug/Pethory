/**
 * money.ts — Pethory onboarding
 * Conversão entre reais digitados ("45,90", "1.234,50") e centavos inteiros. Sem ponto flutuante.
 */

export type MoneyParseResult =
  | { ok: true; cents: number | null }
  | { ok: false; error: string };

const MAX_CENTS = 100_000_000; // R$ 1.000.000,00

/** Converte texto em reais para centavos. Vazio vira `null` (campo opcional). */
export function parseReaisToCents(input: string): MoneyParseResult {
  let text = input.replace(/R\$/gi, "").replace(/\s+/g, "");
  if (text === "") return { ok: true, cents: null };
  if (text.startsWith("-")) return { ok: false, error: "O valor não pode ser negativo." };
  const invalid: MoneyParseResult = {
    ok: false,
    error: "Digite um valor válido, como 45,90.",
  };

  let whole: string;
  let decimals = "";

  if (text.includes(",")) {
    const parts = text.split(",");
    if (parts.length !== 2) return invalid;
    whole = parts[0].replace(/\./g, "");
    decimals = parts[1];
  } else if (/^\d{1,3}(\.\d{3})+$/.test(text)) {
    whole = text.replace(/\./g, "");
  } else if (/^\d+\.\d{1,2}$/.test(text)) {
    const parts = text.split(".");
    whole = parts[0];
    decimals = parts[1];
  } else {
    whole = text;
  }

  if (whole === "") whole = "0";
  if (!/^\d+$/.test(whole) || (decimals !== "" && !/^\d{1,2}$/.test(decimals))) return invalid;
  if (whole.length > 9) return { ok: false, error: "Esse valor é alto demais." };

  text = decimals.padEnd(2, "0");
  const cents = Number(whole) * 100 + Number(text);
  if (cents > MAX_CENTS) return { ok: false, error: "Esse valor é alto demais." };
  return { ok: true, cents };
}

/** Centavos para o campo de edição: 4590 -> "45,90". Sem separador de milhar. */
export function centsToInput(cents: number | null): string {
  if (cents === null || !Number.isFinite(cents)) return "";
  const reais = Math.floor(cents / 100);
  const rest = String(cents % 100).padStart(2, "0");
  return `${reais},${rest}`;
}

/** Centavos para exibição: 123450 -> "R$ 1.234,50". */
export function formatCents(cents: number): string {
  const reais = Math.floor(cents / 100);
  const rest = String(cents % 100).padStart(2, "0");
  const grouped = String(reais).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `R$ ${grouped},${rest}`;
}
