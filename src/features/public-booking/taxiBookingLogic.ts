/**
 * taxiBookingLogic.ts — lógica pura do Taxi Dog na página pública de agendamento.
 * Sem React e sem acesso a rede: rótulos, resolução de preço/total, validação,
 * estado inicial e chave de idempotência. Dinheiro sempre em centavos inteiros.
 */
import type {
  CreatePublicAppointmentResult,
  TaxiPublicConfig,
  TaxiPublicSize,
  TaxiSize,
} from '../../lib/database.types';

// ---------- Textos e limites ----------
export const TAXI_SIZE_LABELS: Record<TaxiSize, string> = {
  small: 'Pequeno',
  medium: 'Médio',
  large: 'Grande',
  giant: 'Gigante',
};

export const TAXI_ADDRESS_MIN = 5;
export const TAXI_ADDRESS_MAX = 300;

export const TAXI_SIZE_ERROR = 'Escolha o porte do pet.';
export const TAXI_ADDRESS_ERROR = `Informe o endereço, com pelo menos ${TAXI_ADDRESS_MIN} caracteres.`;
export const TAXI_ADDRESS_TOO_LONG_ERROR = `Use no máximo ${TAXI_ADDRESS_MAX} caracteres no endereço.`;

const SIZE_ORDER: readonly TaxiSize[] = ['small', 'medium', 'large', 'giant'];

export function taxiSizeLabel(size: TaxiSize): string {
  return TAXI_SIZE_LABELS[size];
}

// ---------- Tipos ----------
/** O que o tutor preencheu (só em memória). */
export interface TaxiBookingDraft {
  enabled: boolean;
  size: TaxiSize | null;
  address: string;
}

export interface TaxiBookingErrors {
  size?: string;
  address?: string;
}

/** Taxi Dog ligado e válido, com preço já resolvido (centavos). */
export interface TaxiBookingSelection {
  size: TaxiSize;
  label: string;
  description: string | null;
  priceCents: number;
  /** Endereço já sem espaços nas pontas. */
  address: string;
}

/** O que vai para o banco quando o Taxi Dog está ligado. */
export interface TaxiSubmitData {
  size: TaxiSize;
  address: string;
}

export interface TaxiBookingTotals {
  /** null quando o serviço não tem preço (a combinar). */
  serviceCents: number | null;
  taxiCents: number;
  /** null quando o serviço não tem preço: nesse caso não há total. */
  totalCents: number | null;
}

// ---------- Configuração pública ----------
function isTaxiSize(value: unknown): value is TaxiSize {
  return value === 'small' || value === 'medium' || value === 'large' || value === 'giant';
}

/** Lê com segurança o campo `taxi` de get_public_establishment. Vazio ou inválido => null. */
export function parseTaxiConfig(raw: unknown): TaxiPublicConfig | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const rawSizes: unknown = (raw as Record<string, unknown>).sizes;
  if (!Array.isArray(rawSizes)) return null;
  const bySize = new Map<TaxiSize, TaxiPublicSize>();
  for (const item of rawSizes as unknown[]) {
    if (typeof item !== 'object' || item === null) continue;
    const record = item as Record<string, unknown>;
    const size = record.size;
    const price = record.price_cents;
    if (!isTaxiSize(size)) continue;
    if (typeof price !== 'number' || !Number.isFinite(price) || price < 0) continue;
    const description =
      typeof record.description === 'string' && record.description.trim().length > 0
        ? record.description.trim()
        : null;
    if (!bySize.has(size)) bySize.set(size, { size, price_cents: Math.round(price), description });
  }
  const sizes = SIZE_ORDER.flatMap((size) => {
    const found = bySize.get(size);
    return found ? [found] : [];
  });
  return sizes.length > 0 ? { sizes } : null;
}

/** true quando o pet shop oferece Taxi Dog com pelo menos um porte. */
export function hasTaxiOffer(config: TaxiPublicConfig | null | undefined): config is TaxiPublicConfig {
  return Boolean(config) && Array.isArray(config?.sizes) && (config?.sizes.length ?? 0) > 0;
}

export function findTaxiSize(
  config: TaxiPublicConfig | null | undefined,
  size: TaxiSize | null,
): TaxiPublicSize | null {
  if (!hasTaxiOffer(config) || size === null) return null;
  return config.sizes.find((item) => item.size === size) ?? null;
}

/** Preço (centavos) do Taxi Dog para o porte, ou null se o porte não é aceito. */
export function resolveTaxiPriceCents(
  config: TaxiPublicConfig | null | undefined,
  size: TaxiSize | null,
): number | null {
  return findTaxiSize(config, size)?.price_cents ?? null;
}

// ---------- Estado ----------
export function createTaxiDraft(config: TaxiPublicConfig | null | undefined): TaxiBookingDraft {
  const onlySize = hasTaxiOffer(config) && config.sizes.length === 1 ? config.sizes[0]?.size : undefined;
  return { enabled: false, size: onlySize ?? null, address: '' };
}

/**
 * Ajusta o rascunho a uma configuração nova (depois de recarregar o pet shop):
 * sem Taxi Dog => desliga; porte que não é mais aceito => limpa; um só porte => seleciona.
 * O endereço digitado nunca é apagado.
 */
export function reconcileTaxiDraft(
  draft: TaxiBookingDraft,
  config: TaxiPublicConfig | null | undefined,
): TaxiBookingDraft {
  if (!hasTaxiOffer(config)) {
    return draft.enabled || draft.size !== null ? { ...draft, enabled: false, size: null } : draft;
  }
  let size: TaxiSize | null = draft.size;
  if (size !== null && !config.sizes.some((item) => item.size === size)) size = null;
  if (size === null && config.sizes.length === 1) size = config.sizes[0]?.size ?? null;
  return size === draft.size ? draft : { ...draft, size };
}

// ---------- Validação ----------
/** Conta caracteres (não unidades UTF-16), como o banco. */
export function addressLength(address: string): number {
  return Array.from(address.trim()).length;
}

export function validateTaxiAddress(address: string): string | undefined {
  const length = addressLength(address);
  if (length < TAXI_ADDRESS_MIN) return TAXI_ADDRESS_ERROR;
  if (length > TAXI_ADDRESS_MAX) return TAXI_ADDRESS_TOO_LONG_ERROR;
  return undefined;
}

/** Com o Taxi Dog desligado não há erros: nada dele é enviado. */
export function validateTaxi(
  draft: TaxiBookingDraft,
  config: TaxiPublicConfig | null | undefined,
): TaxiBookingErrors {
  if (!draft.enabled || !hasTaxiOffer(config)) return {};
  const errors: TaxiBookingErrors = {};
  if (findTaxiSize(config, draft.size) === null) errors.size = TAXI_SIZE_ERROR;
  const addressError = validateTaxiAddress(draft.address);
  if (addressError) errors.address = addressError;
  return errors;
}

/** Taxi Dog ligado e válido => seleção com preço; senão null (nada de Taxi Dog é enviado). */
export function resolveTaxiSelection(
  draft: TaxiBookingDraft,
  config: TaxiPublicConfig | null | undefined,
): TaxiBookingSelection | null {
  if (!draft.enabled) return null;
  if (Object.keys(validateTaxi(draft, config)).length > 0) return null;
  const option = findTaxiSize(config, draft.size);
  if (!option) return null;
  return {
    size: option.size,
    label: taxiSizeLabel(option.size),
    description: option.description,
    priceCents: option.price_cents,
    address: draft.address.trim(),
  };
}

export function toSubmitData(selection: TaxiBookingSelection | null): TaxiSubmitData | null {
  return selection ? { size: selection.size, address: selection.address } : null;
}

/** Usa o valor devolvido pelo servidor quando vier; o taxi_requested falso do servidor vence. */
export function finalizeTaxiSelection(
  selection: TaxiBookingSelection | null,
  result: Pick<CreatePublicAppointmentResult, 'taxi_requested' | 'taxi_price_cents'>,
): TaxiBookingSelection | null {
  if (!selection) return null;
  if (result.taxi_requested === false) return null;
  const server = result.taxi_price_cents;
  const priceCents =
    typeof server === 'number' && Number.isFinite(server) && server >= 0 ? Math.round(server) : selection.priceCents;
  return { ...selection, priceCents };
}

// ---------- Total ----------
/** Total = serviço + Taxi Dog. Serviço sem preço (a combinar) => sem total. */
export function computeBookingTotals(
  servicePriceCents: number | null,
  taxiPriceCents: number,
): TaxiBookingTotals {
  const hasServicePrice = typeof servicePriceCents === 'number' && Number.isFinite(servicePriceCents);
  return {
    serviceCents: hasServicePrice ? servicePriceCents : null,
    taxiCents: taxiPriceCents,
    totalCents: hasServicePrice ? servicePriceCents + taxiPriceCents : null,
  };
}

// ---------- Idempotência ----------
/** Parte da impressão digital do pedido que cobre o Taxi Dog (muda ao ligar, trocar porte ou endereço). */
export function taxiFingerprint(taxi: TaxiSubmitData | null): [string, string] {
  return taxi ? [taxi.size, taxi.address.trim()] : ['', ''];
}

export interface IdempotencyEntry {
  fingerprint: string;
  key: string;
}

/** Reaproveita a chave se o pedido é o mesmo; gera outra quando qualquer dado mudou. */
export function nextIdempotencyEntry(
  current: IdempotencyEntry | null,
  fingerprint: string,
  generate: () => string,
): IdempotencyEntry {
  if (current && current.fingerprint === fingerprint) return current;
  return { fingerprint, key: generate() };
}
