// Lista de tutores: busca (nome ou telefone), paginação de 30 em 30, estados de tela.
import { useState } from "react";
import {
  Avatar,
  Button,
  ButtonLink,
  EmptyState,
  Icon,
  PageHeader,
  TextField,
} from "../../components";
import { useAuth } from "../auth";
import { listTutors } from "./api";
import { formatPhoneDisplay, petCountLabel } from "./textFormat";
import { useDebouncedValue, usePagedList } from "./hooks";
import { ListCard, ListLinkItem, ListSkeleton } from "./ListCard";
import { LoadErrorAlert, MissingEstablishment } from "./Notices";

export function TutorsPage() {
  const { establishment } = useAuth();
  if (!establishment) return <MissingEstablishment />;
  return <TutorsView establishmentId={establishment.id} />;
}

function TutorsView({ establishmentId }: { establishmentId: string }) {
  const [search, setSearch] = useState("");
  const debounced = useDebouncedValue(search, 300);
  // Busca com menos de 2 caracteres é ignorada.
  const effective = debounced.trim().length >= 2 ? debounced.trim() : "";

  const list = usePagedList(
    (offset, limit) => listTutors(establishmentId, effective, offset, limit),
    `${establishmentId}|${effective}`,
    30,
  );

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Tutores"
        action={
          <ButtonLink to="/painel/tutores/novo" leftIcon={<Icon name="plus" size={18} />}>
            Novo tutor
          </ButtonLink>
        }
      />

      <TextField
        label="Buscar por nome ou telefone"
        type="search"
        value={search}
        leftIcon={<Icon name="search" size={18} />}
        onChange={(e) => setSearch(e.target.value)}
      />

      <p className="sr-only" aria-live="polite">
        {list.loading ? "Carregando tutores" : `${list.items.length} tutores na lista`}
      </p>

      {list.loading ? (
        <ListSkeleton />
      ) : list.error ? (
        <LoadErrorAlert
          title="Não foi possível carregar os tutores"
          message={list.error}
          onRetry={() => void list.reload()}
        />
      ) : list.items.length === 0 ? (
        effective ? (
          <EmptyState
            title="Nenhum tutor encontrado"
            description="Confira o nome ou o telefone e tente de novo."
          />
        ) : (
          <EmptyState
            title="Cadastre seu primeiro tutor"
            description="Cadastre o tutor primeiro e depois adicione os pets dele."
            action={<ButtonLink to="/painel/tutores/novo">Novo tutor</ButtonLink>}
          />
        )
      ) : (
        <>
          <ListCard label="Tutores">
            {list.items.map((tutor) => (
              <ListLinkItem key={tutor.id} to={`/painel/tutores/${tutor.id}`}>
                <Avatar name={tutor.name} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-ink">{tutor.name}</p>
                  <p className="truncate text-sm text-muted">
                    {formatPhoneDisplay(tutor.phone)}
                  </p>
                  {tutor.email ? (
                    <p className="truncate text-sm text-muted">{tutor.email}</p>
                  ) : null}
                </div>
                {tutor.petCount !== null ? (
                  <span className="shrink-0 text-sm text-muted">
                    {petCountLabel(tutor.petCount)}
                  </span>
                ) : null}
              </ListLinkItem>
            ))}
          </ListCard>

          {list.moreError ? (
            <p role="alert" className="text-sm text-muted">
              {list.moreError}
            </p>
          ) : null}
          {list.hasMore ? (
            <Button
              variant="secondary"
              loading={list.loadingMore}
              disabled={list.loadingMore}
              onClick={() => void list.loadMore()}
            >
              Carregar mais
            </Button>
          ) : null}
        </>
      )}
    </div>
  );
}
