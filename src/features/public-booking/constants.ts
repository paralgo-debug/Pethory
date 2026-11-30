/**
 * constants.ts — constantes da página pública de agendamento:
 * cores padrão, limites de validação, rótulos e classes compartilhadas.
 */
import type { PetSpecies } from '../../lib/database.types';

// Únicas cores hexadecimais autorizadas nesta feature.
export const DEFAULT_PRIMARY = '#168A68';
export const DEFAULT_SECONDARY = '#48B995';
/** Texto sobre a cor principal: claro ou escuro, conforme o contraste. */
export const ON_BRAND_LIGHT = '#FFFFFF';
export const ON_BRAND_DARK = '#111111';
/** Fundos de referência (aproximados) para calcular contraste de texto/links. */
export const LIGHT_PAGE_BG = '#FFFFFF';
export const DARK_PAGE_BG = '#121212';

export const FALLBACK_TIMEZONE = 'America/Sao_Paulo';

export const TIMEZONE_NAMES: Record<string, string> = {
  'America/Sao_Paulo': 'Brasília',
  'America/Manaus': 'Manaus',
  'America/Rio_Branco': 'Rio Branco',
  'America/Noronha': 'Fernando de Noronha',
  'America/Cuiaba': 'Cuiabá',
};

export const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
/** Ordem de exibição dos dias no resumo de horários: segunda a domingo. */
export const WEEKDAY_DISPLAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
/** Máximo de dias exibidos na faixa de datas. */
export const MAX_DAY_OPTIONS = 120;

export const LIMITS = {
  tutorNameMin: 2,
  tutorNameMax: 80,
  phoneMinDigits: 10,
  phoneMaxDigits: 15,
  emailMax: 254,
  petNameMin: 1,
  petNameMax: 60,
  petBreedMax: 60,
  notesMax: 500,
} as const;

export const STEP_LABELS = ['Serviço', 'Horário', 'Seus dados', 'Revisão'];
export const STEP_TITLES = [
  'Escolha o serviço',
  'Escolha dia e horário',
  'Seus dados e do pet',
  'Revise seu pedido',
];
export const TOTAL_STEPS = 4;

export const SPECIES_OPTIONS: { value: PetSpecies; label: string }[] = [
  { value: 'dog', label: 'Cachorro' },
  { value: 'cat', label: 'Gato' },
  { value: 'other', label: 'Outro' },
];

export const DEPOSIT_NOTICE =
  'O adiantamento é combinado diretamente com o pet shop, pelo WhatsApp. A Pethory não recebe esse valor.';

// Classes Tailwind escritas por extenso (o Tailwind não enxerga classes montadas).
export const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--brand-text)]';
export const ROW_FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[color:var(--brand-text)]';
export const LINK_CLASS =
  'inline-flex min-h-[44px] items-center gap-2 text-[color:var(--brand-text)] underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--brand-text)]';
