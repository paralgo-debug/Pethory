/**
 * StepPreview.tsx — Pethory onboarding (etapa 8)
 * Resumo do que está completo ou pendente (com atalho para cada etapa) e a prévia da página.
 * Os botões de publicar ficam na barra inferior da página.
 */
import { Badge, Button, Card, InlineAlert } from "../../components";
import { PublicPagePreview } from "./PublicPagePreview";
import type { PreviewData } from "./types";

export interface SummaryItem {
  id: number;
  title: string;
  done: boolean;
  essential: boolean;
}

export interface StepPreviewProps {
  data: PreviewData;
  items: SummaryItem[];
  onGoToStep: (step: number) => void;
  canPublish: boolean;
}

export function StepPreview({ data, items, onGoToStep, canPublish }: StepPreviewProps) {
  const pendingEssential = items.filter((i) => !i.done && i.essential);

  return (
    <div className="flex flex-col gap-5">
      {canPublish ? (
        <InlineAlert tone="success" title="Tudo pronto para publicar">
          Confira a prévia abaixo e toque em “Publicar minha página”.
        </InlineAlert>
      ) : (
        <InlineAlert tone="warning" title="Ainda falta completar">
          {`Complete ${pendingEssential.map((i) => i.title.toLowerCase()).join(", ")} para poder publicar. Se preferir, conclua sem publicar e volte depois.`}
        </InlineAlert>
      )}

      <Card padding="sm">
        <ul className="divide-y divide-line">
          {items.map((i) => (
            <li key={i.id} className="flex items-center gap-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="break-words text-ink">{i.title}</p>
              </div>
              <Badge tone={i.done ? "success" : i.essential ? "danger" : "warning"}>
                {i.done ? "Completo" : i.essential ? "Obrigatório" : "Pendente"}
              </Badge>
              {!i.done && (
                <Button variant="secondary" onClick={() => onGoToStep(i.id)}>
                  Ir para etapa
                </Button>
              )}
            </li>
          ))}
        </ul>
      </Card>

      <PublicPagePreview data={data} />
    </div>
  );
}
