/* Taxi Dog settings: pure helpers (money conversion, validation, preview, change detection). No React, no network. */
import type { TaxiPricingMode, TaxiSettingsRow, TaxiSize } from "../../lib/database.types";

export const TAXI_SIZES: readonly TaxiSize[] = ["small", "medium", "large", "giant"];

export const TAXI_SIZE_LABELS: Record<TaxiSize, string> = {
  small: "Pequeno",
  medium: "Médio",
  large: "Grande",
  giant: "Gigante",
};

export const TAXI_DESCRIPTION_MAX = 80;
/** R$ 9.999,99 */
export const TAXI_PRICE_MAX_CENTS = 999999;

export type TaxiForm = {
  enabled: boolean;
  pricingMode: TaxiPricingMode;
  singlePrice: string;
  sizePrices: Record<TaxiSize, string>;
  accepted: Record<TaxiSize, boolean>;
  descriptions: Record<TaxiSize, string>;
};

export type TaxiMoney =
  | { kind: "empty" }
  | { kind: "invalid" }
  | { kind: "too_big" }
  | { kind: "ok"; cents: number };

export type TaxiErrors = {
  sizes?: string;
  singlePrice?: string;
  sizePrices: Partial<Record<TaxiSize, string>>;
  descriptions: Partial<Record<TaxiSize, string>>;
};

export type TaxiPreviewItem = {
  size: TaxiSize;
  label: string;
  description: string | null;
  priceCents: number;
};

export type TaxiUpsertPayload = {
  establishment_id: string;
  enabled: boolean;
  pricing_mode: TaxiPricingMode;
  single_price_cents: number | null;
  accepted_sizes: TaxiSize[];
  price_small_cents: number | null;
  price_medium_cents: number | null;
  price_large_cents: number | null;
  price_giant_cents: number | null;
  size_descriptions: Partial<Record<TaxiSize, string>>;
};

const MSG_NEED_SIZE = "Escolha pelo menos um porte.";
const MSG_NEED_PRICE = "Informe o preço.";
const MSG_NEED_EACH_PRICE = "Informe o preço de cada porte aceito.";
const MSG_BAD_PRICE = "Preço inválido.";
const MSG_MAX_PRICE = "Máximo de R$ 9.999,99.";
const MSG_MAX_DESC = "Máximo de 80 caracteres.";

const SUMMARY_FALLBACK = "Busca e entrega do pet";

// ---------- Money ----------

/** Converts text typed in reais ("19,99", "1.234,50", "R$ 15", "10.5") to integer cents. Never uses floats for the result. */
export function taxiParseMoney(input: string): TaxiMoney {
  const t = input.trim().replace(/^R\$\s*/i, "").replace(/\s+/g, "");
  if (t === "") return { kind: "empty" };

  let intPart: string;
  let decPart = "";
  const commas = t.split(",").length - 1;
  if (commas > 1) return { kind: "invalid" };

  if (commas === 1) {
    const [a, b] = t.split(",");
    if (!/^\d{1,2}$/.test(b)) return { kind: "invalid" };
    if (!/^\d+$/.test(a) && !/^\d{1,3}(\.\d{3})+$/.test(a)) return { kind: "invalid" };
    intPart = a.replace(/\./g, "");
    decPart = b;
  } else if (/^\d+$/.test(t)) {
    intPart = t;
  } else if (/^\d{1,3}(\.\d{3})+$/.test(t)) {
    // "1.234" = mil duzentos e trinta e quatro reais
    intPart = t.replace(/\./g, "");
  } else {
    const m = /^(\d+)\.(\d{1,2})$/.exec(t);
    if (!m) return { kind: "invalid" };
    intPart = m[1];
    decPart = m[2];
  }

  const trimmed = intPart.replace(/^0+(?=\d)/, "");
  if (trimmed.length > 9) return { kind: "too_big" };
  const cents = Number(trimmed) * 100 + Number(decPart.padEnd(2, "0"));
  if (cents > TAXI_PRICE_MAX_CENTS) return { kind: "too_big" };
  return { kind: "ok", cents };
}

/** 1999 -> "19,99" (editable text, no thousands separator). */
export function taxiCentsToText(cents: number): string {
  const whole = Math.floor(cents / 100);
  const rest = cents % 100;
  return `${whole},${String(rest).padStart(2, "0")}`;
}

/** 123450 -> "R$ 1.234,50" */
export function taxiFormatCents(cents: number): string {
  const whole = String(Math.floor(cents / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `R$ ${whole},${String(cents % 100).padStart(2, "0")}`;
}

// ---------- Defaults and conversions ----------

function perSize<T>(value: T): Record<TaxiSize, T> {
  return { small: value, medium: value, large: value, giant: value };
}

export function taxiDefaultForm(): TaxiForm {
  return {
    enabled: false,
    pricingMode: "single",
    singlePrice: "",
    sizePrices: perSize(""),
    accepted: perSize(false),
    descriptions: perSize(""),
  };
}

const centsText = (v: number | null | undefined): string => (typeof v === "number" ? taxiCentsToText(v) : "");

export function taxiRowToForm(row: TaxiSettingsRow | null): TaxiForm {
  if (!row) return taxiDefaultForm();
  const accepted = perSize(false);
  for (const s of row.accepted_sizes ?? []) if (TAXI_SIZES.includes(s)) accepted[s] = true;
  const descriptions = perSize("");
  const raw = row.size_descriptions ?? {};
  for (const s of TAXI_SIZES) {
    const d = raw[s];
    descriptions[s] = typeof d === "string" ? d : "";
  }
  return {
    enabled: row.enabled,
    pricingMode: row.pricing_mode === "by_size" ? "by_size" : "single",
    singlePrice: centsText(row.single_price_cents),
    sizePrices: {
      small: centsText(row.price_small_cents),
      medium: centsText(row.price_medium_cents),
      large: centsText(row.price_large_cents),
      giant: centsText(row.price_giant_cents),
    },
    accepted,
    descriptions,
  };
}

const acceptedList = (f: TaxiForm): TaxiSize[] => TAXI_SIZES.filter((s) => f.accepted[s]);
const charCount = (s: string): number => Array.from(s).length;

function moneyOrNull(text: string): number | null {
  const m = taxiParseMoney(text);
  return m.kind === "ok" ? m.cents : null;
}

/** Builds the row to upsert. Call only when taxiValidate has no errors. Unparseable hidden prices become null. */
export function taxiFormToPayload(form: TaxiForm, establishmentId: string): TaxiUpsertPayload {
  const descriptions: Partial<Record<TaxiSize, string>> = {};
  for (const s of TAXI_SIZES) {
    const d = form.descriptions[s].trim();
    if (d !== "") descriptions[s] = d;
  }
  return {
    establishment_id: establishmentId,
    enabled: form.enabled,
    pricing_mode: form.pricingMode,
    single_price_cents: moneyOrNull(form.singlePrice),
    accepted_sizes: acceptedList(form),
    price_small_cents: moneyOrNull(form.sizePrices.small),
    price_medium_cents: moneyOrNull(form.sizePrices.medium),
    price_large_cents: moneyOrNull(form.sizePrices.large),
    price_giant_cents: moneyOrNull(form.sizePrices.giant),
    size_descriptions: descriptions,
  };
}

// ---------- Validation ----------

function priceError(m: TaxiMoney, requiredMessage: string, required: boolean): string | undefined {
  switch (m.kind) {
    case "empty":
      return required ? requiredMessage : undefined;
    case "invalid":
      return MSG_BAD_PRICE;
    case "too_big":
      return MSG_MAX_PRICE;
    case "ok":
      return undefined;
  }
}

/**
 * Same rules as the database. "Required" rules (size chosen, price filled) only apply when enabled.
 * Format rules (invalid text, above the maximum, description length) always apply to fields the owner can see.
 */
export function taxiValidate(form: TaxiForm): TaxiErrors {
  const errors: TaxiErrors = { sizePrices: {}, descriptions: {} };
  const accepted = acceptedList(form);

  for (const s of TAXI_SIZES) {
    if (charCount(form.descriptions[s].trim()) > TAXI_DESCRIPTION_MAX) errors.descriptions[s] = MSG_MAX_DESC;
  }

  if (form.enabled && accepted.length === 0) errors.sizes = MSG_NEED_SIZE;

  if (form.pricingMode === "single") {
    const e = priceError(taxiParseMoney(form.singlePrice), MSG_NEED_PRICE, form.enabled);
    if (e) errors.singlePrice = e;
  } else {
    for (const s of accepted) {
      const e = priceError(taxiParseMoney(form.sizePrices[s]), MSG_NEED_EACH_PRICE, form.enabled);
      if (e) errors.sizePrices[s] = e;
    }
  }
  return errors;
}

export function taxiHasErrors(e: TaxiErrors): boolean {
  return (
    e.sizes !== undefined ||
    e.singlePrice !== undefined ||
    Object.keys(e.sizePrices).length > 0 ||
    Object.keys(e.descriptions).length > 0
  );
}

// ---------- Change detection ----------

function priceSig(text: string): string {
  const m = taxiParseMoney(text);
  if (m.kind === "ok") return `c${m.cents}`;
  if (m.kind === "empty") return "";
  return `x${text.trim()}`;
}

/** Stable text for comparing forms ("15" and "15,00" are the same; trailing spaces do not count). */
export function taxiFormSignature(f: TaxiForm): string {
  return JSON.stringify({
    e: f.enabled,
    m: f.pricingMode,
    sp: priceSig(f.singlePrice),
    p: TAXI_SIZES.map((s) => priceSig(f.sizePrices[s])),
    a: TAXI_SIZES.map((s) => f.accepted[s]),
    d: TAXI_SIZES.map((s) => f.descriptions[s].trim()),
  });
}

export function taxiIsDirty(form: TaxiForm, base: TaxiForm): boolean {
  return taxiFormSignature(form) !== taxiFormSignature(base);
}

// ---------- Preview and summary ----------

/** Accepted sizes with the price the tutor would see, or null if anything is missing. Never invents a price. */
export function taxiResolvePreview(form: TaxiForm): TaxiPreviewItem[] | null {
  const accepted = acceptedList(form);
  if (accepted.length === 0) return null;
  const items: TaxiPreviewItem[] = [];
  for (const s of accepted) {
    const m = taxiParseMoney(form.pricingMode === "single" ? form.singlePrice : form.sizePrices[s]);
    if (m.kind !== "ok") return null;
    const d = form.descriptions[s].trim();
    items.push({
      size: s,
      label: TAXI_SIZE_LABELS[s],
      description: d === "" || charCount(d) > TAXI_DESCRIPTION_MAX ? null : d,
      priceCents: m.cents,
    });
  }
  return items;
}

/** One-line summary for the settings list. undefined = not loaded yet. */
export function taxiSummaryFromRow(row: TaxiSettingsRow | null | undefined): string {
  if (row === undefined) return SUMMARY_FALLBACK;
  if (row === null || !row.enabled) return "Desativado";
  const n = (row.accepted_sizes ?? []).length;
  return n === 1 ? "Ativo: 1 porte" : `Ativo: ${n} portes`;
}
