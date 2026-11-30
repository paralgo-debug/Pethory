/**
 * money.ts — formata centavos (inteiros) como reais, ex.: 4590 -> "R$ 45,90".
 * Só para exibição; nunca guardamos valores em ponto flutuante.
 */
export function formatCents(cents: number): string {
  if (!Number.isFinite(cents)) return '';
  const total = Math.round(Math.abs(cents));
  const reais = Math.floor(total / 100);
  const rest = String(total % 100).padStart(2, '0');
  const sign = cents < 0 ? '-' : '';
  return `${sign}R$ ${reais.toLocaleString('pt-BR')},${rest}`;
}
