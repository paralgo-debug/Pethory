/**
 * useShop.ts — carrega o pet shop pela RPC get_public_establishment.
 * Estados: loading, error (rede), not_found (inexistente/não publicado), ready.
 * Respostas antigas são descartadas (flag `cancelled` por execução do efeito).
 */
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import type { PublicEstablishment } from '../../lib/database.types';
import { safeTimeZone } from './datetime';

export type ShopState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'not_found' }
  | { status: 'ready'; shop: PublicEstablishment };

type Settled = Exclude<ShopState, { status: 'loading' }>;

function toNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** Garante a forma esperada (arrays, fuso válido) mesmo com resposta incompleta. */
function normalizeShop(raw: unknown): PublicEstablishment | null {
  if (!raw || typeof raw !== 'object') return null;
  const shop = raw as PublicEstablishment;
  if (typeof shop.slug !== 'string') return null;
  return {
    ...shop,
    timezone: safeTimeZone(shop.timezone),
    accepting_bookings: shop.accepting_bookings === true,
    min_notice_hours: toNumber(shop.min_notice_hours, 0),
    max_advance_days: toNumber(shop.max_advance_days, 30),
    slot_interval_minutes: toNumber(shop.slot_interval_minutes, 30),
    photos: Array.isArray(shop.photos) ? shop.photos : [],
    business_hours: Array.isArray(shop.business_hours) ? shop.business_hours : [],
    uncategorized_services: Array.isArray(shop.uncategorized_services)
      ? shop.uncategorized_services
      : [],
    categories: Array.isArray(shop.categories)
      ? shop.categories.map((category) => ({
          ...category,
          services: Array.isArray(category.services) ? category.services : [],
        }))
      : [],
  };
}

export function useShop(slug: string | undefined): { state: ShopState; reload: () => void } {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; state: Settled } | null>(null);

  const cleanSlug = (slug ?? '').trim();
  const key = cleanSlug ? `${cleanSlug}|${attempt}` : null;

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    const finish = (state: Settled) => {
      if (!cancelled) setResult({ key, state });
    };

    (async () => {
      try {
        const { data, error } = await supabase.rpc('get_public_establishment', {
          p_slug: cleanSlug,
        });
        if (error) {
          finish(error.message.includes('invalid_input') ? { status: 'not_found' } : { status: 'error' });
          return;
        }
        const shop = normalizeShop(data);
        finish(shop ? { status: 'ready', shop } : { status: 'not_found' });
      } catch {
        finish({ status: 'error' });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [key, cleanSlug]);

  const reload = useCallback(() => setAttempt((value) => value + 1), []);

  let state: ShopState;
  if (!key) state = { status: 'not_found' };
  else if (!result || result.key !== key) state = { status: 'loading' };
  else state = result.state;

  return { state, reload };
}
