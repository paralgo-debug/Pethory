/**
 * types.ts — tipos internos do fluxo de agendamento público.
 */
import type { AvailableSlot, PetSpecies } from '../../lib/database.types';

/** Dados digitados no passo 3 (todos como texto, do jeito que o usuário digitou). */
export interface DetailsValues {
  tutorName: string;
  tutorPhone: string;
  tutorEmail: string;
  petName: string;
  petSpecies: PetSpecies;
  petBreed: string;
  notes: string;
}

/** Tudo o que o fluxo acumula até o envio. */
export interface BookingDraft extends DetailsValues {
  serviceId: string | null;
  /** Data do calendário do pet shop, "YYYY-MM-DD". */
  date: string | null;
  slot: AvailableSlot | null;
}

export type DetailsField =
  | 'tutorName'
  | 'tutorPhone'
  | 'tutorEmail'
  | 'petName'
  | 'petBreed'
  | 'notes';

export type DetailsErrors = Partial<Record<DetailsField, string>>;

export interface DayOption {
  /** "YYYY-MM-DD" no calendário do pet shop. */
  date: string;
  weekday: string;
  day: string;
  month: string;
}

export interface SlotGroup {
  id: 'morning' | 'afternoon' | 'evening';
  label: string;
  slots: AvailableSlot[];
}

export interface HoursLine {
  days: string;
  hours: string;
}
