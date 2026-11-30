/**
 * StepSlug.tsx — Pethory onboarding (etapa 6)
 * Escolha do endereço público. A gravação em establishments.slug é feita pela página
 * somente quando o endereço está disponível.
 */
import { SlugField } from "./SlugField";
import type { SlugStatus } from "./types";

export interface StepSlugProps {
  value: string;
  onChange: (value: string) => void;
  onStatusChange: (status: SlugStatus, slug: string) => void;
  businessName: string;
  takenSlug: string | null;
}

export function StepSlug({ value, onChange, onStatusChange, businessName, takenSlug }: StepSlugProps) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        É o link que você vai divulgar para os tutores agendarem. Você pode mudar depois, mas links antigos deixam de
        funcionar.
      </p>
      <SlugField
        value={value}
        onChange={onChange}
        onStatusChange={onStatusChange}
        suggestionFrom={businessName}
        takenSlug={takenSlug}
      />
    </div>
  );
}
