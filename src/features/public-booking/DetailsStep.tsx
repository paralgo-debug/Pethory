/**
 * DetailsStep.tsx — passo 3: dados do tutor e do pet, com validação local.
 * Os erros aparecem ao sair do campo, ao tentar continuar ou quando o pai pede
 * (`forceShowErrors`, usado após invalid_input vindo do banco).
 */
import { useState } from 'react';
import { Button, SelectField, TextArea, TextField } from '../../components';
import type { PetSpecies, TaxiPublicConfig } from '../../lib/database.types';
import { LIMITS, SPECIES_OPTIONS } from './constants';
import { formatPhone } from './phone';
import { hasTaxiOffer, validateTaxi } from './taxiBookingLogic';
import type { TaxiBookingDraft } from './taxiBookingLogic';
import {
  TAXI_ADDRESS_FIELD_ID,
  TAXI_SIZE_GROUP_ID,
  TaxiBookingSection,
} from './TaxiBookingSection';
import type { DetailsErrors, DetailsField, DetailsValues } from './types';
import { validateDetails } from './validation';

interface DetailsStepProps {
  values: DetailsValues;
  onChange: (patch: Partial<DetailsValues>) => void;
  onContinue: () => void;
  forceShowErrors: boolean;
  /** Taxi Dog do pet shop (null/ausente = não oferece; o bloco não aparece). */
  taxiConfig?: TaxiPublicConfig | null;
  taxi?: TaxiBookingDraft;
  onTaxiChange?: (patch: Partial<TaxiBookingDraft>) => void;
}

const FIELD_IDS: Record<DetailsField, string> = {
  tutorName: 'pb-tutor-name',
  tutorPhone: 'pb-tutor-phone',
  tutorEmail: 'pb-tutor-email',
  petName: 'pb-pet-name',
  petBreed: 'pb-pet-breed',
  notes: 'pb-notes',
};

const FIELD_ORDER: DetailsField[] = [
  'tutorName',
  'tutorPhone',
  'tutorEmail',
  'petName',
  'petBreed',
  'notes',
];

function isPetSpecies(value: string): value is PetSpecies {
  return value === 'dog' || value === 'cat' || value === 'other';
}

export function DetailsStep({
  values,
  onChange,
  onContinue,
  forceShowErrors,
  taxiConfig = null,
  taxi,
  onTaxiChange,
}: DetailsStepProps) {
  const [touched, setTouched] = useState<Partial<Record<DetailsField, boolean>>>({});
  const [attempted, setAttempted] = useState(false);
  const [taxiAddressTouched, setTaxiAddressTouched] = useState(false);

  const errors: DetailsErrors = validateDetails(values);
  const showAll = attempted || forceShowErrors;
  const showTaxi = hasTaxiOffer(taxiConfig) && taxi !== undefined && onTaxiChange !== undefined;
  const taxiErrors = taxi ? validateTaxi(taxi, taxiConfig) : {};
  const errorFor = (field: DetailsField): string | undefined =>
    showAll || touched[field] ? errors[field] : undefined;
  const touch = (field: DetailsField) => () =>
    setTouched((current) => ({ ...current, [field]: true }));

  const handleContinue = () => {
    const firstInvalid = FIELD_ORDER.find((field) => errors[field]);
    if (firstInvalid) {
      setAttempted(true);
      document.getElementById(FIELD_IDS[firstInvalid])?.focus();
      return;
    }
    if (showTaxi && (taxiErrors.size || taxiErrors.address)) {
      setAttempted(true);
      setTaxiAddressTouched(true);
      const targetId = taxiErrors.size ? TAXI_SIZE_GROUP_ID : TAXI_ADDRESS_FIELD_ID;
      document.getElementById(targetId)?.focus();
      return;
    }
    onContinue();
  };

  return (
    <div className="space-y-4">
      <TextField
        id={FIELD_IDS.tutorName}
        name="name"
        label="Seu nome"
        required
        autoComplete="name"
        maxLength={LIMITS.tutorNameMax}
        value={values.tutorName}
        onChange={(event) => onChange({ tutorName: event.target.value })}
        onBlur={touch('tutorName')}
        error={errorFor('tutorName')}
      />
      <TextField
        id={FIELD_IDS.tutorPhone}
        name="tel"
        type="tel"
        inputMode="tel"
        label="WhatsApp ou telefone"
        hint="Com DDD. O pet shop usa este número para falar com você."
        required
        autoComplete="tel"
        value={values.tutorPhone}
        onChange={(event) => onChange({ tutorPhone: formatPhone(event.target.value) })}
        onBlur={touch('tutorPhone')}
        error={errorFor('tutorPhone')}
      />
      <TextField
        id={FIELD_IDS.tutorEmail}
        name="email"
        type="email"
        inputMode="email"
        label="E-mail (opcional)"
        autoComplete="email"
        maxLength={LIMITS.emailMax}
        value={values.tutorEmail}
        onChange={(event) => onChange({ tutorEmail: event.target.value })}
        onBlur={touch('tutorEmail')}
        error={errorFor('tutorEmail')}
      />
      <TextField
        id={FIELD_IDS.petName}
        name="pet-name"
        label="Nome do pet"
        required
        autoComplete="off"
        maxLength={LIMITS.petNameMax}
        value={values.petName}
        onChange={(event) => onChange({ petName: event.target.value })}
        onBlur={touch('petName')}
        error={errorFor('petName')}
      />
      <SelectField
        label="Espécie"
        value={values.petSpecies}
        onChange={(event) => {
          const next = event.target.value;
          if (isPetSpecies(next)) onChange({ petSpecies: next });
        }}
      >
        {SPECIES_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </SelectField>
      <TextField
        id={FIELD_IDS.petBreed}
        name="pet-breed"
        label="Raça (opcional)"
        autoComplete="off"
        maxLength={LIMITS.petBreedMax}
        value={values.petBreed}
        onChange={(event) => onChange({ petBreed: event.target.value })}
        onBlur={touch('petBreed')}
        error={errorFor('petBreed')}
      />
      <TextArea
        id={FIELD_IDS.notes}
        name="notes"
        label="Observações para o pet shop (opcional)"
        hint={`${values.notes.length}/${LIMITS.notesMax}`}
        rows={3}
        maxLength={LIMITS.notesMax}
        value={values.notes}
        onChange={(event) => onChange({ notes: event.target.value })}
        onBlur={touch('notes')}
        error={errorFor('notes')}
      />

      {showTaxi && taxiConfig && taxi && onTaxiChange ? (
        <TaxiBookingSection
          config={taxiConfig}
          taxi={taxi}
          onChange={onTaxiChange}
          sizeError={showAll ? taxiErrors.size : undefined}
          addressError={showAll || taxiAddressTouched ? taxiErrors.address : undefined}
          onAddressBlur={() => setTaxiAddressTouched(true)}
        />
      ) : null}

      <p className="text-sm text-muted">Usamos seus dados somente para este agendamento.</p>

      <Button size="lg" fullWidth onClick={handleContinue}>
        Continuar
      </Button>
    </div>
  );
}
