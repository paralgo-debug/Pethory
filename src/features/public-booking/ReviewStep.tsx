/**
 * ReviewStep.tsx — passo 4: resumo do pedido e botão de envio.
 * O botão fica desabilitado durante o envio; a chave de idempotência é
 * controlada por useSubmitBooking.
 */
import { Button, Card, InlineAlert } from '../../components';
import type { AvailableSlot, PublicEstablishment, PublicService } from '../../lib/database.types';
import { DEPOSIT_NOTICE, SPECIES_OPTIONS } from './constants';
import { formatDuration, formatLongDateFromIso, formatTime } from './datetime';
import { formatCents } from './money';
import { SummaryRow } from './SummaryRow';
import type { TaxiBookingSelection } from './taxiBookingLogic';
import { TaxiBookingSummaryRows } from './TaxiBookingSummary';
import type { DetailsValues } from './types';

interface ReviewStepProps {
  shop: PublicEstablishment;
  service: PublicService;
  slot: AvailableSlot;
  values: DetailsValues;
  submitting: boolean;
  /** Mensagem de erro de rede/desconhecido (dados e chave são mantidos). */
  errorMessage: string | null;
  onSubmit: () => void;
  /** Taxi Dog ligado e válido (null/ausente = sem Taxi Dog; resumo igual ao de sempre). */
  taxi?: TaxiBookingSelection | null;
}

export function ReviewStep({
  shop,
  service,
  slot,
  values,
  submitting,
  errorMessage,
  onSubmit,
  taxi = null,
}: ReviewStepProps) {
  const timeZone = shop.timezone;
  const speciesLabel =
    SPECIES_OPTIONS.find((option) => option.value === values.petSpecies)?.label ?? '';
  const duration = formatDuration(service.duration_minutes);
  const startTime = formatTime(slot.slot_start, timeZone);
  const breed = values.petBreed.trim();
  const email = values.tutorEmail.trim();
  const notes = values.notes.trim();

  return (
    <div className="space-y-4">
      <Card>
        <dl>
          <SummaryRow label="Serviço">{service.name}</SummaryRow>
          <SummaryRow label="Dia">{formatLongDateFromIso(slot.slot_start, timeZone)}</SummaryRow>
          <SummaryRow label="Horário">
            {duration ? `${startTime} (${duration})` : startTime}
          </SummaryRow>
          {service.price_cents !== null ? (
            <SummaryRow label="Valor">{formatCents(service.price_cents)}</SummaryRow>
          ) : null}
          <SummaryRow label="Tutor">{values.tutorName.trim()}</SummaryRow>
          <SummaryRow label="Telefone">{values.tutorPhone.trim()}</SummaryRow>
          {email ? <SummaryRow label="E-mail">{email}</SummaryRow> : null}
          <SummaryRow label="Pet">{`${values.petName.trim()} (${speciesLabel})`}</SummaryRow>
          {breed ? <SummaryRow label="Raça">{breed}</SummaryRow> : null}
          {notes ? <SummaryRow label="Observações">{notes}</SummaryRow> : null}
          {taxi ? (
            <TaxiBookingSummaryRows variant="review" taxi={taxi} servicePriceCents={service.price_cents} />
          ) : null}
        </dl>
      </Card>

      {service.requires_deposit ? (
        <InlineAlert tone="info" title="Este serviço exige adiantamento">
          {service.deposit_amount_cents !== null
            ? `Adiantamento sugerido: ${formatCents(service.deposit_amount_cents)}. `
            : ''}
          {DEPOSIT_NOTICE}
        </InlineAlert>
      ) : null}

      <div aria-live="polite">
        {errorMessage ? (
          <InlineAlert tone="danger" title="Não foi possível enviar">
            {errorMessage}
          </InlineAlert>
        ) : null}
      </div>

      {/* ===================================================================
          TODO antes do lançamento: proteger com Turnstile e limite de requisições.
          =================================================================== */}
      <Button size="lg" fullWidth loading={submitting} disabled={submitting} onClick={onSubmit}>
        {submitting ? 'Enviando...' : 'Enviar pedido de agendamento'}
      </Button>
    </div>
  );
}
