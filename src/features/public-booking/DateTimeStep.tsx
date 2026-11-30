/**
 * DateTimeStep.tsx — passo 2: faixa de dias (rola na horizontal) e horários
 * agrupados em manhã/tarde/noite, sempre no fuso do pet shop.
 */
import { useEffect, useMemo } from 'react';
import { Button, InlineAlert, SectionTitle, Skeleton } from '../../components';
import type { AvailableSlot, PublicEstablishment, PublicService } from '../../lib/database.types';
import { FOCUS_RING } from './constants';
import {
  buildDayOptions,
  deviceZoneDiffers,
  formatLongDateFromYmd,
  formatTime,
  groupSlots,
  timeZoneLabel,
} from './datetime';
import { useSlots } from './useSlots';

interface DateTimeStepProps {
  shop: PublicEstablishment;
  service: PublicService;
  date: string | null;
  slot: AvailableSlot | null;
  onDateChange: (date: string) => void;
  onSlotChange: (slot: AvailableSlot) => void;
  onContinue: () => void;
}

const CHOICE_BASE = `border text-center transition-colors ${FOCUS_RING}`;
const CHOICE_SELECTED = 'border-transparent bg-brand text-on-brand';
const CHOICE_IDLE = 'border-line bg-card text-ink hover:bg-surface';

export function DateTimeStep({
  shop,
  service,
  date,
  slot,
  onDateChange,
  onSlotChange,
  onContinue,
}: DateTimeStepProps) {
  const timeZone = shop.timezone;
  const days = useMemo(() => buildDayOptions(shop), [shop]);
  const { status, slots, reload } = useSlots(shop.slug, service.id, date);
  const groups = useMemo(() => groupSlots(slots, timeZone), [slots, timeZone]);
  const showZoneNote = deviceZoneDiffers(timeZone);

  // Pré-seleciona o primeiro dia para economizar um toque.
  useEffect(() => {
    const first = days[0];
    if (date === null && first) onDateChange(first.date);
  }, [date, days, onDateChange]);

  const selectedIsValid =
    slot !== null && slots.some((item) => item.slot_start === slot.slot_start);

  if (days.length === 0) {
    return (
      <InlineAlert tone="info" title="Sem dias disponíveis">
        Não há dias para agendar online agora. Fale direto com o pet shop.
      </InlineAlert>
    );
  }

  return (
    <div>
      <SectionTitle>Dia</SectionTitle>
      <div
        role="region"
        aria-label="Dias disponíveis, role para o lado"
        tabIndex={0}
        className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2"
      >
        {days.map((day) => {
          const selected = day.date === date;
          return (
            <button
              key={day.date}
              type="button"
              aria-pressed={selected}
              aria-label={formatLongDateFromYmd(day.date)}
              onClick={() => onDateChange(day.date)}
              className={`flex min-h-[72px] min-w-[64px] shrink-0 flex-col items-center justify-center rounded-xl px-2 py-2 ${CHOICE_BASE} ${
                selected ? CHOICE_SELECTED : CHOICE_IDLE
              }`}
            >
              <span className="text-xs uppercase">{day.weekday}</span>
              <span className="text-lg font-semibold">{day.day}</span>
              <span className="text-xs">{day.month}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-4">
        <SectionTitle>Horário</SectionTitle>
        <div aria-live="polite" className="min-h-[120px]">
          {status === 'loading' ? (
            <div>
              <span className="sr-only">Carregando horários</span>
              <div aria-hidden="true" className="grid grid-cols-3 gap-2">
                {[0, 1, 2, 3, 4, 5].map((index) => (
                  <Skeleton key={index} className="h-12 w-full rounded-xl" />
                ))}
              </div>
            </div>
          ) : null}

          {status === 'error' ? (
            <InlineAlert
              tone="danger"
              title="Não foi possível carregar os horários"
              action={
                <Button variant="secondary" onClick={reload}>
                  Tentar de novo
                </Button>
              }
            >
              Verifique sua conexão e tente de novo.
            </InlineAlert>
          ) : null}

          {status === 'ready' && groups.length === 0 ? (
            <InlineAlert tone="info">
              Sem horários disponíveis neste dia. Escolha outro dia.
            </InlineAlert>
          ) : null}

          {status === 'ready'
            ? groups.map((group) => (
                <div key={group.id} className="mt-3 first:mt-0">
                  <h3 className="mb-2 text-sm font-semibold text-muted">{group.label}</h3>
                  <div className="grid grid-cols-3 gap-2">
                    {group.slots.map((item) => {
                      const selected = slot?.slot_start === item.slot_start;
                      return (
                        <button
                          key={item.slot_start}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => onSlotChange(item)}
                          className={`min-h-[48px] rounded-xl px-2 text-base font-semibold ${CHOICE_BASE} ${
                            selected ? CHOICE_SELECTED : CHOICE_IDLE
                          }`}
                        >
                          {formatTime(item.slot_start, timeZone)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            : null}
        </div>

        {showZoneNote ? (
          <p className="mt-3 text-sm text-muted">
            Horários no fuso do pet shop ({timeZoneLabel(timeZone)}).
          </p>
        ) : null}
      </div>

      <div className="mt-6">
        <Button size="lg" fullWidth disabled={!selectedIsValid} onClick={onContinue}>
          Continuar
        </Button>
      </div>
    </div>
  );
}
