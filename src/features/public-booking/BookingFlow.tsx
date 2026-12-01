/**
 * BookingFlow.tsx — orquestra os 4 passos e a confirmação.
 * Os dados digitados ficam só em memória (nada de localStorage) e nunca são
 * perdidos por causa de um erro: erros apenas levam ao passo certo.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { InlineAlert, PageHeader, StepProgress } from '../../components';
import type {
  AvailableSlot,
  CreatePublicAppointmentResult,
  PublicEstablishment,
  PublicService,
  TaxiPublicConfig,
} from '../../lib/database.types';
import { Confirmation } from './Confirmation';
import { STEP_LABELS, STEP_TITLES, TOTAL_STEPS } from './constants';
import { DateTimeStep } from './DateTimeStep';
import { DetailsStep } from './DetailsStep';
import { ReviewStep } from './ReviewStep';
import { ServiceList } from './ServiceList';
import { fetchTaxiConfig } from './taxiBookingApi';
import {
  createTaxiDraft,
  finalizeTaxiSelection,
  hasTaxiOffer,
  reconcileTaxiDraft,
  resolveTaxiSelection,
  toSubmitData,
} from './taxiBookingLogic';
import type { TaxiBookingDraft, TaxiBookingSelection } from './taxiBookingLogic';
import type { BookingDraft, DetailsValues } from './types';
import { useSubmitBooking } from './useSubmitBooking';
import type { SubmitErrorCode } from './useSubmitBooking';

interface BookingFlowProps {
  shop: PublicEstablishment;
  initialServiceId: string | null;
  onExit: () => void;
  onBookingsClosed: () => void;
}

type Step = 1 | 2 | 3 | 4;

interface Notice {
  tone: 'warning' | 'danger' | 'info';
  text: string;
}

interface ConfirmationData {
  appointment: CreatePublicAppointmentResult;
  service: PublicService;
  petName: string;
  /** Taxi Dog do pedido com o valor final; null = sem Taxi Dog. */
  taxi: TaxiBookingSelection | null;
}

const EMPTY_DETAILS: DetailsValues = {
  tutorName: '',
  tutorPhone: '',
  tutorEmail: '',
  petName: '',
  petSpecies: 'dog',
  petBreed: '',
  notes: '',
};

const NETWORK_MESSAGE = 'Não foi possível enviar. Verifique sua conexão e tente de novo.';

const SLOT_TAKEN: Notice = {
  tone: 'warning',
  text: 'Esse horário acabou de ser ocupado. Escolha outro horário.',
};
const MIN_NOTICE: Notice = {
  tone: 'warning',
  text: 'Esse horário exige mais antecedência. Escolha um horário mais à frente.',
};
const TOO_FAR: Notice = {
  tone: 'warning',
  text: 'Ainda não é possível agendar tão longe. Escolha uma data mais próxima.',
};
const INVALID_INPUT: Notice = { tone: 'danger', text: 'Confira os dados informados.' };
const TAXI_UNAVAILABLE: Notice = {
  tone: 'warning',
  text: 'O Taxi Dog não está disponível neste momento. Remova o Taxi Dog e envie de novo, ou recarregue a página.',
};
const TAXI_SIZE_NOT_ACCEPTED: Notice = {
  tone: 'warning',
  text: 'Este pet shop não aceita Taxi Dog para esse porte. Escolha outro porte ou remova o Taxi Dog.',
};

function collectServices(shop: PublicEstablishment): PublicService[] {
  return [...shop.categories.flatMap((category) => category.services), ...shop.uncategorized_services];
}

export function BookingFlow({ shop, initialServiceId, onExit, onBookingsClosed }: BookingFlowProps) {
  const services = useMemo(() => collectServices(shop), [shop]);
  const startingServiceId =
    initialServiceId && services.some((item) => item.id === initialServiceId)
      ? initialServiceId
      : null;

  const [step, setStep] = useState<Step>(startingServiceId ? 2 : 1);
  const [draft, setDraft] = useState<BookingDraft>({
    ...EMPTY_DETAILS,
    serviceId: startingServiceId,
    date: null,
    slot: null,
  });
  const [notice, setNotice] = useState<Notice | null>(null);
  const [forceShowErrors, setForceShowErrors] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<ConfirmationData | null>(null);
  // Taxi Dog: configuração do pet shop (pode ser recarregada após erro) e o que o tutor preencheu.
  // Tudo só em memória; o endereço nunca é guardado fora daqui.
  const [taxiConfig, setTaxiConfig] = useState<TaxiPublicConfig | null>(shop.taxi ?? null);
  const [taxiDraft, setTaxiDraft] = useState<TaxiBookingDraft>(() => createTaxiDraft(shop.taxi ?? null));
  const containerRef = useRef<HTMLDivElement>(null);
  const { submit, submitting } = useSubmitBooking(shop.slug);

  const service = services.find((item) => item.id === draft.serviceId) ?? null;
  const taxiSelection = resolveTaxiSelection(taxiDraft, taxiConfig);

  // Se o pai entregar dados novos do pet shop, acompanha o Taxi Dog.
  useEffect(() => {
    setTaxiConfig(shop.taxi ?? null);
  }, [shop]);

  // Mantém o rascunho coerente com a configuração (porte que saiu da lista, Taxi Dog desativado).
  useEffect(() => {
    setTaxiDraft((current) => reconcileTaxiDraft(current, taxiConfig));
  }, [taxiConfig]);

  // A cada mudança de tela: volta ao topo e move o foco para o contêiner.
  useEffect(() => {
    window.scrollTo(0, 0);
    containerRef.current?.focus({ preventScroll: true });
  }, [step, confirmation]);

  const goTo = (next: Step, nextNotice: Notice | null = null) => {
    setNotice(nextNotice);
    setStep(next);
  };

  const handleBack = () => {
    if (step === 1) onExit();
    else goTo((step - 1) as Step);
  };

  const handleSelectService = (selected: PublicService) => {
    setDraft((current) =>
      current.serviceId === selected.id
        ? current
        : { ...current, serviceId: selected.id, slot: null },
    );
    goTo(2);
  };

  const handleDateChange = useCallback((date: string) => {
    setDraft((current) => (current.date === date ? current : { ...current, date, slot: null }));
  }, []);

  const handleSlotChange = useCallback((slot: AvailableSlot) => {
    setDraft((current) => ({ ...current, slot }));
  }, []);

  const handleDetailsChange = useCallback((patch: Partial<DetailsValues>) => {
    setDraft((current) => ({ ...current, ...patch }));
  }, []);

  const handleTaxiChange = useCallback((patch: Partial<TaxiBookingDraft>) => {
    setTaxiDraft((current) => ({ ...current, ...patch }));
  }, []);

  /** O banco recusou o Taxi Dog: volta ao passo dos dados sem perder nada e recarrega as opções. */
  const handleTaxiRejected = async (reason: 'unavailable' | 'size') => {
    if (reason === 'unavailable') {
      setTaxiDraft((current) => ({ ...current, enabled: false }));
      goTo(3, TAXI_UNAVAILABLE);
    } else {
      setTaxiDraft((current) => ({ ...current, size: null }));
      setForceShowErrors(true);
      goTo(3, TAXI_SIZE_NOT_ACCEPTED);
    }
    const result = await fetchTaxiConfig(shop.slug);
    if (result.ok) setTaxiConfig(result.taxi);
  };

  const handleSubmitError = (code: SubmitErrorCode) => {
    switch (code) {
      case 'slot_unavailable':
        setDraft((current) => ({ ...current, slot: null }));
        goTo(2, SLOT_TAKEN);
        break;
      case 'min_notice':
        setDraft((current) => ({ ...current, slot: null }));
        goTo(2, MIN_NOTICE);
        break;
      case 'too_far':
        setDraft((current) => ({ ...current, slot: null, date: null }));
        goTo(2, TOO_FAR);
        break;
      case 'bookings_closed':
        onBookingsClosed();
        break;
      case 'invalid_input':
        setForceShowErrors(true);
        goTo(3, INVALID_INPUT);
        break;
      case 'taxi_unavailable':
        void handleTaxiRejected('unavailable');
        break;
      case 'taxi_size_not_accepted':
        void handleTaxiRejected('size');
        break;
      case 'busy':
        break;
      default:
        setSubmitError(NETWORK_MESSAGE);
    }
  };

  const handleSubmit = async () => {
    if (!service || !draft.slot) return;
    // Taxi Dog ligado mas inválido (ex.: opções mudaram): volta ao passo dos dados.
    if (taxiDraft.enabled && hasTaxiOffer(taxiConfig) && !taxiSelection) {
      setForceShowErrors(true);
      goTo(3);
      return;
    }
    setSubmitError(null);
    const outcome = await submit({
      service,
      slot: draft.slot,
      tutorName: draft.tutorName,
      tutorPhone: draft.tutorPhone,
      tutorEmail: draft.tutorEmail,
      petName: draft.petName,
      petSpecies: draft.petSpecies,
      petBreed: draft.petBreed,
      notes: draft.notes,
      taxi: toSubmitData(taxiSelection),
    });
    if (outcome.ok) {
      setConfirmation({
        appointment: outcome.appointment,
        service,
        petName: draft.petName.trim(),
        taxi: finalizeTaxiSelection(taxiSelection, outcome.appointment),
      });
    } else {
      handleSubmitError(outcome.code);
    }
  };

  // Novo agendamento: volta ao passo 1 mantendo só os dados do tutor (em memória).
  const handleNewBooking = () => {
    setDraft((current) => ({
      ...EMPTY_DETAILS,
      tutorName: current.tutorName,
      tutorPhone: current.tutorPhone,
      tutorEmail: current.tutorEmail,
      serviceId: null,
      date: null,
      slot: null,
    }));
    setTaxiDraft(createTaxiDraft(taxiConfig));
    setConfirmation(null);
    setNotice(null);
    setSubmitError(null);
    setForceShowErrors(false);
    setStep(1);
  };

  if (confirmation) {
    return (
      <div ref={containerRef} tabIndex={-1} className="outline-none">
        <Confirmation
          shop={shop}
          service={confirmation.service}
          appointment={confirmation.appointment}
          petName={confirmation.petName}
          onNewBooking={handleNewBooking}
          taxi={confirmation.taxi}
        />
      </div>
    );
  }

  let content: ReactNode;
  if (step === 1 || !service) {
    content = (
      <ServiceList
        categories={shop.categories}
        uncategorized={shop.uncategorized_services}
        onSelect={handleSelectService}
        selectedId={draft.serviceId}
      />
    );
  } else if (step === 2) {
    content = (
      <DateTimeStep
        shop={shop}
        service={service}
        date={draft.date}
        slot={draft.slot}
        onDateChange={handleDateChange}
        onSlotChange={handleSlotChange}
        onContinue={() => goTo(3)}
      />
    );
  } else if (step === 3) {
    content = (
      <DetailsStep
        values={draft}
        onChange={handleDetailsChange}
        onContinue={() => goTo(4)}
        forceShowErrors={forceShowErrors}
        taxiConfig={taxiConfig}
        taxi={taxiDraft}
        onTaxiChange={handleTaxiChange}
      />
    );
  } else if (draft.slot) {
    content = (
      <ReviewStep
        shop={shop}
        service={service}
        slot={draft.slot}
        values={draft}
        submitting={submitting}
        errorMessage={submitError}
        onSubmit={handleSubmit}
        taxi={taxiSelection}
      />
    );
  } else {
    content = null;
  }

  const visibleStep = !service ? 1 : step;

  return (
    <div ref={containerRef} tabIndex={-1} className="outline-none">
      <PageHeader
        title={STEP_TITLES[visibleStep - 1] ?? ''}
        onBack={handleBack}
        backLabel="Voltar"
      />
      <div className="mt-3">
        <StepProgress current={visibleStep} total={TOTAL_STEPS} labels={STEP_LABELS} />
      </div>
      <div aria-live="polite">
        {notice ? (
          <div className="mt-4">
            <InlineAlert tone={notice.tone}>{notice.text}</InlineAlert>
          </div>
        ) : null}
      </div>
      <div className="mt-4">{content}</div>
    </div>
  );
}
