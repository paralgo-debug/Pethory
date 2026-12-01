/**
 * taxiBookingApi.ts — recarrega só a configuração pública do Taxi Dog.
 * Usado quando o banco recusa o pedido por mudança no Taxi Dog do pet shop
 * (taxi_unavailable, taxi_size_not_accepted). Não registra nada no console.
 */
import { supabase } from '../../lib/supabase';
import type { TaxiPublicConfig } from '../../lib/database.types';
import { parseTaxiConfig } from './taxiBookingLogic';

export type TaxiConfigResult = { ok: true; taxi: TaxiPublicConfig | null } | { ok: false };

export async function fetchTaxiConfig(slug: string): Promise<TaxiConfigResult> {
  try {
    const { data, error } = await supabase.rpc('get_public_establishment', { p_slug: slug });
    if (error || typeof data !== 'object' || data === null) return { ok: false };
    const taxi: unknown = (data as Record<string, unknown>).taxi;
    return { ok: true, taxi: parseTaxiConfig(taxi) };
  } catch {
    return { ok: false };
  }
}
