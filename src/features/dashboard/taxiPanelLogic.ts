/**
 * taxiPanelLogic.ts — lógica pura do Taxi Dog no painel do pet shop.
 * Rótulos de porte, resumo de valores e link do mapa. Sem React, sem rede.
 * Dinheiro sempre em centavos inteiros.
 */

export type TaxiPanelSizeKey = "small" | "medium" | "large" | "giant";

export const TAXI_PANEL_SIZE_LABELS: Record<TaxiPanelSizeKey, string> = {
  small: "Pequeno",
  medium: "Médio",
  large: "Grande",
  giant: "Gigante",
};

/** Rótulo em português do porte; valor ausente ou inesperado não quebra a tela. */
export function taxiPanelSizeLabel(size: string | null | undefined): string {
  if (!size) return "Não informado";
  return (TAXI_PANEL_SIZE_LABELS as Record<string, string>)[size] ?? size;
}

/** Só `true` conta como Taxi Dog (se a coluna não vier, nada aparece). */
export function hasTaxiDog(appointment: { taxi_requested?: boolean | null }): boolean {
  return appointment.taxi_requested === true;
}

/** Link "Abrir no mapa". É só um link; a Pethory não calcula rotas. */
export function buildTaxiMapUrl(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address.trim())}`;
}

export type TaxiPanelSummary =
  /** Serviço com preço: total = serviço + Taxi Dog. */
  | { kind: "total"; serviceCents: number; taxiCents: number; totalCents: number }
  /** Serviço sem preço: sem total. */
  | { kind: "service_on_request"; taxiCents: number | null }
  /** Serviço não encontrado ou valor do Taxi Dog ausente: só mostra o que existe. */
  | { kind: "taxi_only"; taxiCents: number | null };

function validCents(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) ? Math.round(value) : null;
}

/**
 * Resumo de valores do atendimento.
 * `serviceCents`: número = preço atual do serviço; null = serviço sem preço (a combinar);
 * undefined = serviço não encontrado.
 */
export function summarizeTaxiPanelValues(
  serviceCents: number | null | undefined,
  taxiCents: number | null | undefined,
): TaxiPanelSummary {
  const taxi = validCents(taxiCents);
  if (serviceCents === undefined) return { kind: "taxi_only", taxiCents: taxi };
  const service = validCents(serviceCents);
  if (service === null) return { kind: "service_on_request", taxiCents: taxi };
  if (taxi === null) return { kind: "taxi_only", taxiCents: taxi };
  return { kind: "total", serviceCents: service, taxiCents: taxi, totalCents: service + taxi };
}
