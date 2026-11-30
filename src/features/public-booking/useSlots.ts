/**
 * useSlots.ts — horários livres via RPC get_available_slots.
 * Anti-corrida: cada execução do efeito tem sua flag `cancelled` e o resultado
 * guarda a chave (serviço|dia|tentativa) a que pertence. Se a chave atual for
 * outra, o estado é "loading" — resposta antiga nunca aparece para o dia novo.
 */
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import type { AvailableSlot } from '../../lib/database.types';

export type SlotsStatus = 'idle' | 'loading' | 'ready' | 'error';

interface Settled {
  key: string;
  status: 'ready' | 'error';
  slots: AvailableSlot[];
}

function normalizeSlots(data: unknown): AvailableSlot[] {
  if (!Array.isArray(data)) return [];
  const valid: AvailableSlot[] = [];
  for (const item of data) {
    if (!item || typeof item !== 'object') continue;
    const slot = item as AvailableSlot;
    if (
      typeof slot.slot_start === 'string' &&
      typeof slot.slot_end === 'string' &&
      !Number.isNaN(Date.parse(slot.slot_start))
    ) {
      valid.push({ slot_start: slot.slot_start, slot_end: slot.slot_end });
    }
  }
  return valid.sort((a, b) => Date.parse(a.slot_start) - Date.parse(b.slot_start));
}

export function useSlots(
  slug: string,
  serviceId: string | null,
  date: string | null,
): { status: SlotsStatus; slots: AvailableSlot[]; reload: () => void } {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Settled | null>(null);

  const key = serviceId && date ? `${slug}|${serviceId}|${date}|${attempt}` : null;

  useEffect(() => {
    if (!key || !serviceId || !date) return;
    let cancelled = false;

    (async () => {
      try {
        const { data, error } = await supabase.rpc('get_available_slots', {
          p_slug: slug,
          p_service_id: serviceId,
          p_date: date,
        });
        if (cancelled) return;
        if (error) setResult({ key, status: 'error', slots: [] });
        else setResult({ key, status: 'ready', slots: normalizeSlots(data) });
      } catch {
        if (!cancelled) setResult({ key, status: 'error', slots: [] });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [key, slug, serviceId, date]);

  const reload = useCallback(() => setAttempt((value) => value + 1), []);

  if (!key) return { status: 'idle', slots: [], reload };
  if (!result || result.key !== key) return { status: 'loading', slots: [], reload };
  return { status: result.status, slots: result.slots, reload };
}
