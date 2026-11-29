/**
 * Tela simples de erro quando os dados do usuário não carregam (ex.: sem internet).
 * Exemplo: <AuthLoadError onRetry={retryLoad} />
 */

import { Button, InlineAlert } from "../../components";

export function AuthLoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-4">
      <div className="w-full max-w-md">
        <InlineAlert
          tone="danger"
          title="Não foi possível carregar seus dados"
          action={
            <Button variant="secondary" onClick={onRetry}>
              Tentar de novo
            </Button>
          }
        >
          Verifique sua conexão com a internet e tente de novo.
        </InlineAlert>
      </div>
    </div>
  );
}
