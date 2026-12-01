// Dinheiro: sempre centavos inteiros. Conversão reais <-> centavos sem ponto flutuante para gravar.

export const ADMIN_MAX_CENTS = 100_000_000; // R$ 1.000.000,00

/** Divisão inteira arredondada para o mais próximo (metade para cima), só para valores >= 0. */
export function adminRoundDiv(numerator: number, denominator: number): number {
  return Math.floor((2 * numerator + denominator) / (2 * denominator));
}

/** 1999 -> "R$ 19,99" (espaço não separável entre R$ e o valor). */
export function adminFormatCents(cents: number | null | undefined): string {
  if (cents === null || cents === undefined || !Number.isFinite(cents)) return "—";
  const negative = cents < 0;
  const abs = Math.abs(Math.round(cents));
  const reais = Math.floor(abs / 100);
  const rest = abs % 100;
  const grouped = String(reais).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${negative ? "-" : ""}R$\u00a0${grouped},${String(rest).padStart(2, "0")}`;
}

/** 1999 -> "19,99" (para preencher campos). null -> "". */
export function adminCentsToInput(cents: number | null | undefined): string {
  if (cents === null || cents === undefined || !Number.isFinite(cents)) return "";
  const abs = Math.abs(Math.round(cents));
  return `${Math.floor(abs / 100)},${String(abs % 100).padStart(2, "0")}`;
}

export type AdminMoneyParse = { ok: true; cents: number | null } | { ok: false; message: string };

/** "19,99" -> 1999; "1.234,50" -> 123450; "" -> null (sem preço). */
export function adminParseReais(text: string): AdminMoneyParse {
  const t = text.replace(/\s+/g, "").replace(/^R\$/i, "");
  if (t === "") return { ok: true, cents: null };
  if (t.startsWith("-")) return { ok: false, message: "O valor não pode ser negativo. Digite um valor como 19,99." };

  let intPart = "";
  let decPart = "";
  if (/^\d+(,\d{1,2})?$/.test(t) || /^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t)) {
    const parts = t.split(",");
    intPart = (parts[0] ?? "").replace(/\./g, "");
    decPart = parts[1] ?? "";
  } else if (/^\d+\.\d{1,2}$/.test(t)) {
    const parts = t.split(".");
    intPart = parts[0] ?? "";
    decPart = parts[1] ?? "";
  } else {
    return { ok: false, message: "Digite o valor em reais, como 19,99 ou 1.234,50." };
  }

  const cents = Number(intPart) * 100 + Number(decPart.padEnd(2, "0"));
  if (!Number.isSafeInteger(cents) || cents > ADMIN_MAX_CENTS) {
    return { ok: false, message: "O valor é alto demais. O máximo é R$ 1.000.000,00." };
  }
  return { ok: true, cents };
}

/** Preço total do ciclo pelo desconto: arredonda ao centavo mais próximo. */
export function adminCyclePriceFromDiscount(monthlyCents: number, months: number, percent: number): number {
  const scaled = monthlyCents * months * (100 - percent);
  return Math.floor((scaled + 50) / 100);
}

export type AdminCycleSavings = {
  monthlyEquivalentCents: number;
  savingsCents: number;
  /** Uma casa decimal (ex.: 10 ou 9.9). Pode ser <= 0 quando não há economia. */
  savingsPercent: number;
};

export function adminCycleSavings(monthlyCents: number, cycleCents: number, months: number): AdminCycleSavings {
  const full = monthlyCents * months;
  const savings = full - cycleCents;
  return {
    monthlyEquivalentCents: adminRoundDiv(cycleCents, months),
    savingsCents: savings,
    savingsPercent: full > 0 ? Math.round((savings * 1000) / full) / 10 : 0,
  };
}

/** "10" -> 10. Aceita inteiros de 0 a 90; senão null. */
export function adminParseDiscountPercent(text: string): number | null {
  const t = text.trim();
  if (!/^\d{1,2}$/.test(t)) return null;
  const n = Number(t);
  return n >= 0 && n <= 90 ? n : null;
}

/** 12.5 -> "12,5" */
export function adminFormatPercent(value: number): string {
  return String(value).replace(".", ",");
}
