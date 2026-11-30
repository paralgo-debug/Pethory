/**
 * SummaryRow.tsx — linha "rótulo: valor" usada no resumo e na confirmação.
 */
import type { ReactNode } from 'react';

interface SummaryRowProps {
  label: string;
  children: ReactNode;
}

export function SummaryRow({ label, children }: SummaryRowProps) {
  return (
    <div className="flex items-start justify-between gap-4 border-t border-line py-2 first:border-t-0">
      <dt className="shrink-0 text-sm text-muted">{label}</dt>
      <dd className="min-w-0 break-words text-right text-sm text-ink">{children}</dd>
    </div>
  );
}
