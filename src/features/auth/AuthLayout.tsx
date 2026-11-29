/**
 * Layout comum das telas de autenticação: Logo, ThemeToggle, cartão central e link para voltar ao início.
 * Exemplo: <AuthLayout title="Entrar" subtitle="Acesse seu pet shop">...</AuthLayout>
 */

import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Card, Icon, Logo, ThemeToggle } from "../../components";

interface AuthLayoutProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink">
      <header className="mx-auto flex w-full max-w-md items-center justify-between px-4 py-3">
        <Link
          to="/"
          aria-label="Pethory, página inicial"
          className="inline-flex min-h-[44px] items-center"
        >
          <Logo height={32} />
        </Link>
        <ThemeToggle />
      </header>

      <main className="flex flex-1 justify-center px-4 pb-10 pt-2">
        <div className="w-full max-w-md">
          <Link
            to="/"
            className="mb-3 inline-flex min-h-[44px] items-center gap-1 text-sm text-muted hover:text-ink"
          >
            <Icon name="chevron-left" size={18} />
            Voltar para o início
          </Link>

          <Card padding="md">
            <h1 className="font-display text-2xl font-semibold text-ink">{title}</h1>
            {subtitle ? <p className="mt-1 text-sm text-muted">{subtitle}</p> : null}
            <div className="mt-6">{children}</div>
          </Card>

          {footer ? <div className="mt-4 text-center text-sm text-muted">{footer}</div> : null}
        </div>
      </main>
    </div>
  );
}
