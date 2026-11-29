// Tela cheia de carregamento. Exemplo: if (loading) return <FullPageLoader />;
import { Logo } from "./Logo";
import { Spinner } from "./Spinner";

export interface FullPageLoaderProps {
  /** Texto abaixo do spinner. Padrão: "Carregando…". */
  label?: string;
}

export function FullPageLoader({ label = "Carregando…" }: FullPageLoaderProps) {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-surface px-6 text-center text-ink">
      <Logo variant="icon" height={48} />
      <Spinner size={28} className="text-brand" />
      <p role="status" className="text-base text-muted">
        {label}
      </p>
    </div>
  );
}
