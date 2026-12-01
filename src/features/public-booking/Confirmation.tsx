/**
 * Confirmation.tsx — tela exibida depois que o pedido foi enviado.
 * O link do WhatsApp só abre uma conversa com texto pronto; nada é enviado
 * automaticamente pela Pethory.
 */
import { Badge, Button, Card, Icon, buttonClasses } from '../../components';
import type {
  CreatePublicAppointmentResult,
  PublicEstablishment,
  PublicService,
} from '../../lib/database.types';
import { formatDuration, formatLongDateFromIso, formatTime } from './datetime';
import { buildWhatsappUrl } from './phone';
import { SummaryRow } from './SummaryRow';
import type { TaxiBookingSelection } from './taxiBookingLogic';
import { TaxiBookingSummaryRows } from './TaxiBookingSummary';

interface ConfirmationProps {
  shop: PublicEstablishment;
  service: PublicService;
  appointment: CreatePublicAppointmentResult;
  petName: string;
  onNewBooking: () => void;
  /** Taxi Dog do pedido, com o valor final (do servidor, se veio). null/ausente = sem Taxi Dog. */
  taxi?: TaxiBookingSelection | null;
}

export function Confirmation({
  shop,
  service,
  appointment,
  petName,
  onNewBooking,
  taxi = null,
}: ConfirmationProps) {
  const timeZone = shop.timezone;
  const dateLabel = formatLongDateFromIso(appointment.starts_at, timeZone);
  const timeLabel = formatTime(appointment.starts_at, timeZone);
  const duration = formatDuration(service.duration_minutes);
  const confirmed = appointment.status === 'confirmed';

  // O endereço do Taxi Dog nunca vai no link do WhatsApp.
  const taxiText = taxi ? ' O pedido inclui Taxi Dog (busca e entrega).' : '';
  const whatsappText = `Olá! Pedi um agendamento pela página do pet shop: ${service.name} para ${petName}, ${dateLabel} às ${timeLabel}.${taxiText} Aguardo a confirmação.`;
  const whatsappUrl = buildWhatsappUrl(shop.phone, whatsappText);

  return (
    <div className="pt-4 text-center">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-brand text-on-brand">
        <Icon name="check" size={32} />
      </div>
      <h1 className="mt-4 text-2xl font-bold text-ink">Pedido enviado!</h1>
      <p className="mt-2 text-base text-muted">
        O pet shop vai confirmar seu horário. Você será avisado pelo WhatsApp ou telefone
        informado.
      </p>

      <div className="mt-6 text-left">
        <Card>
          <dl>
            <SummaryRow label="Serviço">{service.name}</SummaryRow>
            <SummaryRow label="Pet">{petName}</SummaryRow>
            <SummaryRow label="Dia">{dateLabel}</SummaryRow>
            <SummaryRow label="Horário">
              {duration ? `${timeLabel} (${duration})` : timeLabel}
            </SummaryRow>
            {taxi ? (
              <TaxiBookingSummaryRows
                variant="confirmation"
                taxi={taxi}
                servicePriceCents={service.price_cents}
              />
            ) : null}
            <SummaryRow label="Status">
              {confirmed ? (
                <Badge tone="success">Confirmado</Badge>
              ) : (
                <Badge tone="warning">Aguardando confirmação do pet shop</Badge>
              )}
            </SummaryRow>
          </dl>
        </Card>
      </div>

      <div className="mt-6 space-y-3">
        {whatsappUrl ? (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClasses({ variant: 'primary', size: 'lg', fullWidth: true })}
          >
            <Icon name="message" size={20} />
            Falar com o pet shop no WhatsApp
          </a>
        ) : null}
        <Button
          variant={whatsappUrl ? 'secondary' : 'primary'}
          size="lg"
          fullWidth
          onClick={onNewBooking}
        >
          Fazer outro agendamento
        </Button>
      </div>
    </div>
  );
}
