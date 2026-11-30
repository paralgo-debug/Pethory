// Lista dentro de um único Card, com linhas tocáveis de 56 px (uma mão, celular).
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Card, Icon, Skeleton } from "../../components";

export function ListCard({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Card padding="none">
      <ul aria-label={label} className="m-0 list-none p-0">
        {children}
      </ul>
    </Card>
  );
}

export function ListLinkItem({ to, children }: { to: string; children: ReactNode }) {
  return (
    <li className="border-t border-line first:border-t-0">
      <Link
        to={to}
        className="flex min-h-[56px] items-center gap-3 px-4 py-3 text-ink hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
      >
        {children}
        <Icon name="chevron-right" size={18} className="shrink-0 text-muted" />
      </Link>
    </li>
  );
}

export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <Card padding="none">
      <div aria-hidden="true">
        {Array.from({ length: rows }, (_, i) => (
          <div
            key={i}
            className="flex min-h-[56px] items-center gap-3 border-t border-line px-4 py-3 first:border-t-0"
          >
            <Skeleton shape="circle" className="h-10 w-10" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-28" />
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
