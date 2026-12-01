// TaxiPanelSection.tsx — seção "Taxi Dog" do detalhe do agendamento.
// O endereço é dado pessoal: só aparece aqui, nunca vai para console nem para localStorage.
import type { ReactNode } from "react";
import { Card, CardHeader, Icon, buttonClasses } from "../../components";
import { formatMoney } from "./format";
import { buildTaxiMapUrl, summarizeTaxiPanelValues, taxiPanelSizeLabel } from "./taxiPanelLogic";

interface TaxiPanelSectionProps {
  taxiSize: string | null;
  taxiPriceCents: number | null;
  taxiAddress: string | null;
  /**
   * Preço ATUAL do serviço (o agendamento não guarda esse valor).
   * número = com preço; null = preço a combinar; undefined = serviço não encontrado.
   */
  servicePriceCents: number | null | undefined;
}

function TaxiPanelRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-3">
      <dt className="text-muted sm:w-44 sm:shrink-0">{label}</dt>
      <dd className="min-w-0 break-words text-ink">{value}</dd>
    </div>
  );
}

function MoneyLine({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className={strong ? "font-semibold text-ink" : "text-muted"}>{label}</dt>
      <dd className={`tabular-nums text-ink ${strong ? "text-base font-semibold" : ""}`}>{value}</dd>
    </div>
  );
}

export function TaxiPanelSection({
  taxiSize,
  taxiPriceCents,
  taxiAddress,
  servicePriceCents,
}: TaxiPanelSectionProps) {
  const address = taxiAddress?.trim() ?? "";
  const summary = summarizeTaxiPanelValues(servicePriceCents, taxiPriceCents);
  const taxiText = summary.taxiCents === null ? "Valor não informado" : formatMoney(summary.taxiCents);

  return (
    <Card>
      <CardHeader title="Taxi Dog" />
      <dl className="mt-2 space-y-3 text-sm">
        <TaxiPanelRow label="Porte" value={taxiPanelSizeLabel(taxiSize)} />
        <TaxiPanelRow
          label="Valor do Taxi Dog"
          value={
            <>
              <span className="font-semibold tabular-nums">{taxiText}</span>
              <span className="mt-0.5 block text-sm text-muted">Valor gravado no momento do pedido</span>
            </>
          }
        />
        <TaxiPanelRow
          label="Endereço de busca e entrega"
          value={
            address ? (
              <>
                <span className="whitespace-pre-line">{address}</span>
                <a
                  href={buildTaxiMapUrl(address)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${buttonClasses({ variant: "secondary", size: "md" })} mt-2`}
                >
                  <Icon name="external-link" size={16} />
                  Abrir no mapa
                </a>
              </>
            ) : (
              "Endereço não informado"
            )
          }
        />
      </dl>

      <div className="mt-4 border-t border-line pt-3">
        <h3 className="font-display text-base font-semibold text-ink">Resumo de valores</h3>
        <dl className="mt-2 space-y-2 text-sm">
          {summary.kind === "total" && (
            <>
              <MoneyLine label="Serviço (preço atual)" value={formatMoney(summary.serviceCents)} />
              <MoneyLine label="Taxi Dog" value={formatMoney(summary.taxiCents)} />
              <div className="border-t border-line pt-2">
                <MoneyLine label="Total do atendimento" value={formatMoney(summary.totalCents)} strong />
              </div>
            </>
          )}
          {summary.kind === "service_on_request" && (
            <>
              <MoneyLine label="Serviço" value="Preço a combinar" />
              <MoneyLine label="Taxi Dog" value={taxiText} />
            </>
          )}
          {summary.kind === "taxi_only" && <MoneyLine label="Taxi Dog" value={taxiText} />}
        </dl>
      </div>

      <p className="mt-4 text-sm text-muted">
        O pagamento do Taxi Dog é combinado diretamente com o tutor, fora da Pethory.
      </p>
    </Card>
  );
}
