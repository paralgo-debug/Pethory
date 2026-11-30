/**
 * ServiceList.tsx — categorias e serviços. Com `onSelect`, cada serviço é um
 * botão (vitrine e passo 1); sem ele, é só leitura.
 */
import { Badge, Card, EmptyState, Icon } from '../../components';
import type { PublicCategory, PublicService } from '../../lib/database.types';
import { ROW_FOCUS_RING } from './constants';
import { formatDuration } from './datetime';
import { formatCents } from './money';

interface ServiceListProps {
  categories: PublicCategory[];
  uncategorized: PublicService[];
  onSelect?: (service: PublicService) => void;
  selectedId?: string | null;
}

interface ServiceRowProps {
  service: PublicService;
  onSelect?: (service: PublicService) => void;
  selected: boolean;
}

function ServiceRow({ service, onSelect, selected }: ServiceRowProps) {
  const duration = formatDuration(service.duration_minutes);
  const price = service.price_cents !== null ? formatCents(service.price_cents) : '';
  const meta = [duration, price].filter((part) => part.length > 0).join(' · ');

  const content = (
    <div className="flex items-start gap-3">
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-ink">{service.name}</p>
        {service.description ? (
          <p className="mt-0.5 break-words text-sm text-muted">{service.description}</p>
        ) : null}
        {meta ? <p className="mt-1 text-sm text-muted">{meta}</p> : null}
        {service.requires_deposit ? (
          <div className="mt-2">
            <Badge tone="warning">Exige adiantamento</Badge>
          </div>
        ) : null}
      </div>
      {onSelect ? (
        <Icon
          name={selected ? 'check' : 'chevron-right'}
          size={20}
          className={
            selected
              ? 'mt-1 shrink-0 text-[color:var(--brand-text)]'
              : 'mt-1 shrink-0 text-muted'
          }
        />
      ) : null}
    </div>
  );

  return (
    <li className="border-t border-line first:border-t-0">
      {onSelect ? (
        <button
          type="button"
          onClick={() => onSelect(service)}
          aria-current={selected ? 'true' : undefined}
          className={`block min-h-[56px] w-full px-4 py-3 text-left hover:bg-surface ${ROW_FOCUS_RING}`}
        >
          {content}
        </button>
      ) : (
        <div className="min-h-[56px] px-4 py-3">{content}</div>
      )}
    </li>
  );
}

function ServiceGroup({
  title,
  services,
  onSelect,
  selectedId,
}: {
  title: string | null;
  services: PublicService[];
  onSelect?: (service: PublicService) => void;
  selectedId?: string | null;
}) {
  return (
    <div className="mt-4 first:mt-0">
      {title ? <h3 className="mb-2 text-sm font-semibold text-muted">{title}</h3> : null}
      <Card padding="none" className="overflow-hidden">
        <ul>
          {services.map((service) => (
            <ServiceRow
              key={service.id}
              service={service}
              onSelect={onSelect}
              selected={selectedId === service.id}
            />
          ))}
        </ul>
      </Card>
    </div>
  );
}

export function ServiceList({ categories, uncategorized, onSelect, selectedId }: ServiceListProps) {
  const filledCategories = categories.filter((category) => category.services.length > 0);
  const sorted = [...filledCategories].sort((a, b) => a.sort_order - b.sort_order);

  if (sorted.length === 0 && uncategorized.length === 0) {
    return (
      <EmptyState
        title="Nenhum serviço disponível"
        description="Fale com o pet shop para combinar o atendimento."
      />
    );
  }

  return (
    <div>
      {sorted.map((category) => (
        <ServiceGroup
          key={category.id}
          title={category.name}
          services={category.services}
          onSelect={onSelect}
          selectedId={selectedId}
        />
      ))}
      {uncategorized.length > 0 ? (
        <ServiceGroup
          title={sorted.length > 0 ? 'Outros serviços' : null}
          services={uncategorized}
          onSelect={onSelect}
          selectedId={selectedId}
        />
      ) : null}
    </div>
  );
}
