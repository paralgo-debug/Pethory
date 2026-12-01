// Lista de pet shops: busca, filtros por situação e data de cadastro, paginação "Carregar mais" (30 em 30).
import { useMemo, useState } from "react";
import {
  Badge,
  Button,
  CardLink,
  EmptyState,
  Icon,
  InlineAlert,
  PageHeader,
  SelectField,
  Skeleton,
  TextField,
} from "../../components";
import { AdminEstablishmentBadge, AdminSubscriptionBadge } from "./AdminBadges";
import {
  ADMIN_LIST_LIMIT,
  ADMIN_PAGE_SIZE,
  fetchAdminEstablishments,
  fetchAdminOwnerEmails,
  fetchAdminSubscriptionsLite,
} from "./adminApi";
import { adminFormatDate } from "./adminDates";
import { useAdminLoader, useDebouncedValue } from "./adminHooks";
import { adminIsDelinquent } from "./adminMetrics";
import { adminFilterEstablishments, adminHasActiveFilters } from "./adminSearch";
import type {
  AdminEstablishmentFilter,
  AdminEstablishmentFilters,
  AdminEstablishmentItem,
  AdminEstablishmentSort,
} from "./adminTypes";

const CHIPS: { value: AdminEstablishmentFilter; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "active", label: "Assinatura ativa" },
  { value: "pending", label: "Pagamento pendente" },
  { value: "delinquent", label: "Inadimplente" },
  { value: "suspended", label: "Suspenso" },
  { value: "cancelled", label: "Cancelado" },
  { value: "none", label: "Sem assinatura" },
];

async function loadEstablishments() {
  const [establishments, subs, owners] = await Promise.all([
    fetchAdminEstablishments(),
    fetchAdminSubscriptionsLite(),
    fetchAdminOwnerEmails(),
  ]);
  const subByEstablishment = new Map(subs.rows.map((s) => [s.establishment_id, s]));
  const items: AdminEstablishmentItem[] = establishments.rows.map((establishment) => ({
    establishment,
    subscription: subByEstablishment.get(establishment.id) ?? null,
    ownerEmail: owners.available ? (owners.byEstablishment[establishment.id]?.email ?? null) : null,
  }));
  return { items, truncated: establishments.truncated || subs.truncated, owners };
}

export function AdminEstablishmentsPage() {
  const { data, error, loading, reload } = useAdminLoader(loadEstablishments);

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [status, setStatus] = useState<AdminEstablishmentFilter>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState<AdminEstablishmentSort>("recent");
  const [visible, setVisible] = useState(ADMIN_PAGE_SIZE);

  const filters: AdminEstablishmentFilters = { search: debouncedSearch, status, from, to, sort };
  const anyFilter = adminHasActiveFilters({ search, status, from, to, sort });

  const filtered = useMemo(
    () => (data ? adminFilterEstablishments(data.items, filters, Date.now()) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, debouncedSearch, status, from, to, sort],
  );
  const shown = filtered.slice(0, visible);
  const nowMs = Date.now();

  const clearFilters = () => {
    setSearch("");
    setStatus("all");
    setFrom("");
    setTo("");
    setVisible(ADMIN_PAGE_SIZE);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Estabelecimentos"
        subtitle="Pet shops cadastrados e a situação das assinaturas."
        action={
          <Button variant="secondary" loading={loading} onClick={reload}>
            Atualizar
          </Button>
        }
      />

      {error ? (
        <InlineAlert
          tone="danger"
          title="Não foi possível carregar os pet shops"
          action={
            <Button variant="secondary" onClick={reload}>
              Tentar de novo
            </Button>
          }
        >
          {error}
        </InlineAlert>
      ) : null}

      {data && data.truncated ? (
        <InlineAlert tone="warning" title="Lista cortada no limite">
          Há {ADMIN_LIST_LIMIT} registros ou mais. Esta tela mostra só os {ADMIN_LIST_LIMIT} mais recentes.
        </InlineAlert>
      ) : null}

      {data && !data.owners.available ? (
        <p className="flex items-start gap-2 text-xs text-muted">
          <Icon name="info" size={16} className="mt-0.5 shrink-0" />
          {data.owners.reason === "missing"
            ? "E-mail de login indisponível: falta aplicar a migração 006."
            : "E-mail de login indisponível agora. Toque em Atualizar para tentar de novo."}
        </p>
      ) : null}

      <div className="space-y-3">
        <TextField
          label="Buscar"
          type="search"
          placeholder="Nome, e-mail ou identificador da página"
          leftIcon={<Icon name="search" />}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setVisible(ADMIN_PAGE_SIZE);
          }}
        />

        <div role="group" aria-label="Filtrar por situação" className="flex flex-wrap gap-2">
          {CHIPS.map((chip) => {
            const selected = status === chip.value;
            return (
              <button
                key={chip.value}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  setStatus(chip.value);
                  setVisible(ADMIN_PAGE_SIZE);
                }}
                className={`min-h-[44px] rounded-full border px-4 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand ${
                  selected ? "border-brand bg-brand text-on-brand" : "border-line bg-card text-ink"
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <TextField
            label="Cadastro de"
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setVisible(ADMIN_PAGE_SIZE);
            }}
          />
          <TextField
            label="Cadastro até"
            type="date"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setVisible(ADMIN_PAGE_SIZE);
            }}
          />
        </div>
        {from !== "" && to !== "" && from > to ? (
          <p className="text-sm text-muted">A data inicial está depois da final. Ajuste as datas para ver resultados.</p>
        ) : null}

        <SelectField
          label="Ordenar por"
          value={sort}
          onChange={(e) => setSort(e.target.value === "name" ? "name" : "recent")}
        >
          <option value="recent">Mais recentes primeiro</option>
          <option value="name">Nome (A a Z)</option>
        </SelectField>

        <div className="flex min-h-[44px] items-center justify-between gap-3">
          <p className="text-sm text-muted" aria-live="polite">
            {data ? `${filtered.length} ${filtered.length === 1 ? "pet shop" : "pet shops"}` : ""}
          </p>
          {anyFilter ? (
            <Button variant="ghost" onClick={clearFilters}>
              Limpar filtros
            </Button>
          ) : null}
        </div>
      </div>

      {!data && loading ? (
        <div className="space-y-3" aria-busy="true">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : null}

      {data && filtered.length === 0 ? (
        <EmptyState
          title={data.items.length === 0 ? "Nenhum pet shop cadastrado ainda" : "Nenhum pet shop encontrado"}
          description={
            data.items.length === 0 ? "Os cadastros novos aparecem aqui." : "Mude a busca ou limpe os filtros."
          }
          action={
            anyFilter ? (
              <Button variant="secondary" onClick={clearFilters}>
                Limpar filtros
              </Button>
            ) : undefined
          }
        />
      ) : null}

      {shown.length > 0 ? (
        <ul className="space-y-3">
          {shown.map(({ establishment: e, subscription: s, ownerEmail }) => (
            <li key={e.id}>
              <CardLink to={`/superadmin/estabelecimentos/${e.id}`}>
                <div className="space-y-2">
                  <div>
                    <p className="font-display text-base font-semibold text-ink">{e.name ?? "Sem nome"}</p>
                    <p className="break-all text-sm text-muted">{e.slug ? `/${e.slug}` : "Sem identificador de página"}</p>
                    <p className="break-all text-sm text-muted">{ownerEmail ?? e.email ?? "Sem e-mail"}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {s ? <AdminSubscriptionBadge status={s.status} /> : <Badge tone="neutral">Sem assinatura</Badge>}
                    {s && s.status === "pending_payment" && adminIsDelinquent(s, nowMs) ? (
                      <Badge tone="danger">Inadimplente</Badge>
                    ) : null}
                    <AdminEstablishmentBadge status={e.status} />
                  </div>
                  <p className="text-xs text-muted">
                    {e.is_published ? "Página publicada" : "Página não publicada"} · Cadastro em{" "}
                    {adminFormatDate(e.created_at)}
                  </p>
                </div>
              </CardLink>
            </li>
          ))}
        </ul>
      ) : null}

      {filtered.length > visible ? (
        <Button variant="secondary" fullWidth onClick={() => setVisible((v) => v + ADMIN_PAGE_SIZE)}>
          Carregar mais
        </Button>
      ) : null}
    </div>
  );
}
