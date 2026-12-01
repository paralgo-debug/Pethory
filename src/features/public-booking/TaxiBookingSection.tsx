/**
 * TaxiBookingSection.tsx — bloco "Taxi Dog" do passo "Seus dados e do pet".
 * Só é renderizado quando o pet shop oferece Taxi Dog. Tudo fica em memória.
 */
import { Card, CardHeader, InlineAlert, Switch, TextArea } from '../../components';
import type { TaxiPublicConfig, TaxiSize } from '../../lib/database.types';
import { formatCents } from './money';
import {
  TAXI_ADDRESS_MAX,
  addressLength,
  taxiSizeLabel,
  type TaxiBookingDraft,
} from './taxiBookingLogic';

export const TAXI_SIZE_GROUP_ID = 'pb-taxi-size-group';
export const TAXI_ADDRESS_FIELD_ID = 'pb-taxi-address';

const SIZE_ERROR_ID = 'pb-taxi-size-error';

interface TaxiBookingSectionProps {
  config: TaxiPublicConfig;
  taxi: TaxiBookingDraft;
  onChange: (patch: Partial<TaxiBookingDraft>) => void;
  sizeError?: string;
  addressError?: string;
  onAddressBlur: () => void;
}

export function TaxiBookingSection({
  config,
  taxi,
  onChange,
  sizeError,
  addressError,
  onAddressBlur,
}: TaxiBookingSectionProps) {
  const count = addressLength(taxi.address);

  return (
    <Card>
      <CardHeader title="Taxi Dog" />
      <div className="mt-2 space-y-4">
        <Switch
          label="Quero Taxi Dog (busca e entrega do pet)"
          checked={taxi.enabled}
          onChange={(checked) => onChange({ enabled: checked })}
        />

        {taxi.enabled ? (
          <>
            <fieldset className="min-w-0">
              <legend className="text-sm font-medium text-ink">Escolha o porte do seu pet.</legend>
              <div
                id={TAXI_SIZE_GROUP_ID}
                role="radiogroup"
                tabIndex={-1}
                aria-invalid={sizeError ? true : undefined}
                aria-describedby={sizeError ? SIZE_ERROR_ID : undefined}
                className="mt-2 space-y-2 outline-none"
              >
                {config.sizes.map((option) => {
                  const selected = taxi.size === option.size;
                  const size: TaxiSize = option.size;
                  return (
                    <label
                      key={option.size}
                      className={`flex min-h-[44px] cursor-pointer items-start gap-3 rounded-lg border p-3 focus-within:ring-2 focus-within:ring-brand ${
                        selected ? 'border-brand bg-brand-soft' : 'border-line bg-card'
                      }`}
                    >
                      <input
                        type="radio"
                        name="pb-taxi-size"
                        value={size}
                        checked={selected}
                        onChange={() => onChange({ size })}
                        className="mt-0.5 h-5 w-5 shrink-0 accent-brand"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-base font-medium text-ink">
                          {taxiSizeLabel(size)}
                        </span>
                        {option.description ? (
                          <span className="block break-words text-sm text-muted">
                            {option.description}
                          </span>
                        ) : null}
                      </span>
                      <span className="shrink-0 text-base font-semibold tabular-nums text-ink">
                        {formatCents(option.price_cents)}
                      </span>
                    </label>
                  );
                })}
              </div>
              <div id={SIZE_ERROR_ID} aria-live="polite">
                {sizeError ? (
                  <div className="mt-2">
                    <InlineAlert tone="danger">{sizeError}</InlineAlert>
                  </div>
                ) : null}
              </div>
            </fieldset>

            <TextArea
              id={TAXI_ADDRESS_FIELD_ID}
              name="taxi-address"
              label="Endereço para buscar e deixar o pet"
              hint={`Rua, número, bairro e ponto de referência. ${count}/${TAXI_ADDRESS_MAX}`}
              required
              rows={2}
              maxLength={TAXI_ADDRESS_MAX}
              autoComplete="street-address"
              value={taxi.address}
              onChange={(event) => onChange({ address: event.target.value })}
              onBlur={onAddressBlur}
              error={addressError}
            />

            <p className="text-sm text-muted">
              O valor do Taxi Dog cobre a busca e a entrega. O pagamento é combinado diretamente
              com o pet shop, pelo WhatsApp. A Pethory não recebe esse valor.
            </p>
          </>
        ) : null}
      </div>
    </Card>
  );
}
