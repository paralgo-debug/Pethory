/**
 * useSubmitBooking.ts — envia o pedido via RPC create_public_appointment.
 * Idempotência: uma chave UUID por tentativa. A mesma chave é reutilizada se os
 * dados e o horário forem os mesmos (toque duplo, rede lenta, "Tentar de novo").
 * Muda só quando dados/horário mudam (inclusive os do Taxi Dog), ou depois de sucesso.
 */
import { useCallback, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import type {
  AvailableSlot,
  CreatePublicAppointmentResult,
  PetSpecies,
  PublicService,
} from '../../lib/database.types';
import { nextIdempotencyEntry, taxiFingerprint } from './taxiBookingLogic';
import type { TaxiSubmitData } from './taxiBookingLogic';

export type SubmitErrorCode =
  | 'slot_unavailable'
  | 'min_notice'
  | 'too_far'
  | 'bookings_closed'
  | 'invalid_input'
  | 'taxi_unavailable'
  | 'taxi_size_not_accepted'
  | 'network'
  | 'busy';

export type SubmitOutcome =
  | { ok: true; appointment: CreatePublicAppointmentResult }
  | { ok: false; code: SubmitErrorCode };

export interface SubmitPayload {
  service: PublicService;
  slot: AvailableSlot;
  tutorName: string;
  tutorPhone: string;
  tutorEmail: string;
  petName: string;
  petSpecies: PetSpecies;
  petBreed: string;
  notes: string;
  /** Taxi Dog ligado e válido; ausente/null = nada de Taxi Dog é enviado. */
  taxi?: TaxiSubmitData | null;
}

/** crypto.randomUUID quando existe; senão getRandomValues; último recurso Math.random. */
function generateKey(): string {
  const c: Crypto | undefined = typeof crypto !== 'undefined' ? crypto : undefined;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  const bytes = new Uint8Array(16);
  if (c && typeof c.getRandomValues === 'function') {
    c.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function parseErrorCode(message: string): SubmitErrorCode {
  if (message.includes('taxi_unavailable')) return 'taxi_unavailable';
  if (message.includes('taxi_size_not_accepted')) return 'taxi_size_not_accepted';
  if (message.includes('slot_unavailable')) return 'slot_unavailable';
  if (message.includes('min_notice')) return 'min_notice';
  if (message.includes('too_far')) return 'too_far';
  if (message.includes('bookings_closed')) return 'bookings_closed';
  if (message.includes('invalid_input')) return 'invalid_input';
  return 'network';
}

function orNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function useSubmitBooking(slug: string): {
  submit: (payload: SubmitPayload) => Promise<SubmitOutcome>;
  submitting: boolean;
} {
  const [submitting, setSubmitting] = useState(false);
  const busyRef = useRef(false);
  const keyRef = useRef<{ fingerprint: string; key: string } | null>(null);

  const submit = useCallback(
    async (payload: SubmitPayload): Promise<SubmitOutcome> => {
      // Trava síncrona: impede envio duplo antes do estado atualizar.
      if (busyRef.current) return { ok: false, code: 'busy' };
      busyRef.current = true;
      setSubmitting(true);

      const taxi = payload.taxi ?? null;
      const fingerprint = JSON.stringify([
        slug,
        payload.service.id,
        payload.slot.slot_start,
        payload.tutorName.trim(),
        payload.tutorPhone.trim(),
        payload.tutorEmail.trim(),
        payload.petName.trim(),
        payload.petSpecies,
        payload.petBreed.trim(),
        payload.notes.trim(),
        ...taxiFingerprint(taxi),
      ]);
      keyRef.current = nextIdempotencyEntry(keyRef.current, fingerprint, generateKey);
      const idempotencyKey = keyRef.current.key;

      try {
        // =====================================================================
        // TODO antes do lançamento: proteger com Turnstile e limite de requisições.
        // =====================================================================
        const { data, error } = await supabase.rpc('create_public_appointment', {
          p_slug: slug,
          p_service_id: payload.service.id,
          p_starts_at: payload.slot.slot_start,
          p_tutor_name: payload.tutorName.trim(),
          p_tutor_phone: payload.tutorPhone.trim(),
          p_tutor_email: orNull(payload.tutorEmail),
          p_pet_name: payload.petName.trim(),
          p_pet_species: payload.petSpecies,
          p_pet_breed: orNull(payload.petBreed),
          p_customer_notes: orNull(payload.notes),
          p_idempotency_key: idempotencyKey,
          // Só envia os campos do Taxi Dog quando está ligado e válido.
          ...(taxi
            ? { p_taxi: true, p_taxi_size: taxi.size, p_taxi_address: taxi.address.trim() }
            : {}),
        });
        if (error) return { ok: false, code: parseErrorCode(error.message) };

        const appointment = data as CreatePublicAppointmentResult | null;
        if (!appointment || typeof appointment.appointment_id !== 'string') {
          return { ok: false, code: 'network' };
        }
        keyRef.current = null; // sucesso: próxima tentativa usa chave nova
        return { ok: true, appointment };
      } catch {
        return { ok: false, code: 'network' };
      } finally {
        busyRef.current = false;
        setSubmitting(false);
      }
    },
    [slug],
  );

  return { submit, submitting };
}
