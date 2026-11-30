// Estados compartilhados: sem pet shop, não encontrado e erro de carregamento.
import { Button, ButtonLink, EmptyState, InlineAlert } from "../../components";

export function MissingEstablishment() {
  return (
    <InlineAlert tone="warning" title="Pet shop não encontrado">
      Atualize a página ou entre de novo na sua conta para continuar.
    </InlineAlert>
  );
}

type NotFoundProps = {
  title: string;
  description: string;
  backTo: string;
  backLabel: string;
};

export function NotFoundState({ title, description, backTo, backLabel }: NotFoundProps) {
  return (
    <EmptyState
      title={title}
      description={description}
      action={<ButtonLink to={backTo}>{backLabel}</ButtonLink>}
    />
  );
}

type LoadErrorProps = {
  title: string;
  message: string;
  onRetry: () => void;
};

export function LoadErrorAlert({ title, message, onRetry }: LoadErrorProps) {
  return (
    <InlineAlert
      tone="danger"
      title={title}
      action={
        <Button variant="secondary" onClick={onRetry}>
          Tentar de novo
        </Button>
      }
    >
      {message}
    </InlineAlert>
  );
}
