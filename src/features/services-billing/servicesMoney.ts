// Money and duration helpers for the services module. Money is always integer cents; never floats for storage.

const MAX_CENTS = 100_000_000; // R$ 1.000.000,00

export interface MoneyParseResult {
  cents: number | null;
  error: string | null;
}

/** Converts text typed in reais ("45,9", "1.234,50", "45", "") to integer cents without floating point. */
export function parseReaisToCents(raw: string): MoneyParseResult {
  const text = raw.replace(/R\$/gi, "").replace(/\s+/g, "");
  if (text === "") return { cents: null, error: null };
  const invalid: MoneyParseResult = { cents: null, error: "Digite um valor válido, como 45,90." };

  let intPart = "";
  let fracPart = "";
  if (text.includes(",")) {
    const pieces = text.split(",");
    if (pieces.length !== 2) return invalid;
    const left = pieces[0] ?? "";
    const right = pieces[1] ?? "";
    if (!/^(\d{1,3}(\.\d{3})+|\d+)$/.test(left)) return invalid;
    if (!/^\d{0,2}$/.test(right)) return invalid;
    intPart = left.replace(/\./g, "");
    fracPart = right;
  } else if (/^\d{1,3}(\.\d{3})+$/.test(text)) {
    intPart = text.replace(/\./g, "");
  } else if (/^\d+\.\d{1,2}$/.test(text)) {
    const pieces = text.split(".");
    intPart = pieces[0] ?? "";
    fracPart = pieces[1] ?? "";
  } else if (/^\d+$/.test(text)) {
    intPart = text;
  } else {
    return invalid;
  }

  const tooHigh: MoneyParseResult = { cents: null, error: "O valor máximo é R$ 1.000.000,00." };
  if (intPart.replace(/^0+/, "").length > 9) return tooHigh;
  const cents = parseInt(intPart, 10) * 100 + parseInt(fracPart.padEnd(2, "0") || "0", 10);
  if (cents > MAX_CENTS) return tooHigh;
  return { cents, error: null };
}

/** 1999 -> "R$ 19,99" (display only). */
export function formatCents(cents: number): string {
  const abs = Math.abs(Math.trunc(cents));
  const reais = Math.floor(abs / 100);
  const rest = abs % 100;
  const grouped = String(reais).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${cents < 0 ? "-" : ""}R$ ${grouped},${String(rest).padStart(2, "0")}`;
}

/** 4590 -> "45,90" (for editing in a text field). */
export function centsToInputText(cents: number): string {
  const abs = Math.abs(Math.trunc(cents));
  return `${Math.floor(abs / 100)},${String(abs % 100).padStart(2, "0")}`;
}

/** 45 -> "45 min", 60 -> "1 h", 90 -> "1 h 30 min". */
export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}
