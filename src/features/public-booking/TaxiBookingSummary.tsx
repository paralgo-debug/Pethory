/**
 * TaxiBookingSummary.tsx — linhas do Taxi Dog e do total, para o resumo (passo 4)
 * e para a tela de confirmação. Devem ficar dentro de um <dl>.
 */
import { formatCents } from './money';
import { SummaryRow } from './SummaryRow';
import { computeBookingTotals, type TaxiBookingSelection } from './taxiBookingLogic';

interface TaxiBookingSummaryRowsProps {
  variant: 'review' | 'confirmation';
  taxi: TaxiBookingSelection;
  /** Preço atual do serviço; null = preço a combinar. */
  servicePriceCents: number | null;
}

export function TaxiBookingSummaryRows({ variant, taxi, servicePriceCents }: TaxiBookingSummaryRowsProps) {
  const totals = computeBookingTotals(servicePriceCents, taxi.priceCents);
  const sizeText = taxi.description ? `${taxi.label} (${taxi.description})` : taxi.label;
  // No resumo, "Valor" do serviço já aparece quando existe preço; sem preço, avisamos.
  const showServiceOnRequest = totals.serviceCents === null;

  return (
    <>
      {variant === 'review' ? (
        <>
          <SummaryRow label="Taxi Dog">{sizeText}</SummaryRow>
          <SummaryRow label="Endereço de busca e entrega">
            <span className="whitespace-pre-line">{taxi.address}</span>
          </SummaryRow>
          {showServiceOnRequest ? (
            <SummaryRow label="Valor do serviço">Preço a combinar</SummaryRow>
          ) : null}
          <SummaryRow label="Valor do Taxi Dog">{formatCents(totals.taxiCents)}</SummaryRow>
        </>
      ) : (
        <>
          <SummaryRow label="Taxi Dog">{`${sizeText}, ${formatCents(totals.taxiCents)}`}</SummaryRow>
          <SummaryRow label="Endereço de busca e entrega">
            <span className="whitespace-pre-line">{taxi.address}</span>
          </SummaryRow>
          {showServiceOnRequest ? (
            <SummaryRow label="Valor do serviço">Preço a combinar</SummaryRow>
          ) : null}
        </>
      )}
      {totals.totalCents !== null ? (
        <SummaryRow label="Total">
          <span className="text-base font-semibold text-ink">{formatCents(totals.totalCents)}</span>
        </SummaryRow>
      ) : null}
    </>
  );
}
