// Lista de pets: busca (pet ou tutor), filtro por espécie, paginação de 30 em 30.
// Fotos por URL assinada em lote; se falhar, o Avatar mostra as iniciais.
import { useState } from "react";
import {
  Avatar,
  Button,
  ButtonLink,
  EmptyState,
  Icon,
  PageHeader,
  Tabs,
  TextField,
} from "../../components";
import { useAuth } from "../auth";
import { listPets } from "./api";
import { useDebouncedValue, usePagedList, useSignedUrls } from "./hooks";
import { speciesLabel } from "./labels";
import { ListCard, ListLinkItem, ListSkeleton } from "./ListCard";
import { LoadErrorAlert, MissingEstablishment } from "./Notices";
import type { SpeciesFilter } from "./types";

const FILTER_ITEMS = [
  { value: "all", label: "Todos" },
  { value: "dog", label: "Cachorros" },
  { value: "cat", label: "Gatos" },
  { value: "other", label: "Outros" },
];

function toSpeciesFilter(value: string): SpeciesFilter {
  return value === "dog" || value === "cat" || value === "other" ? value : "all";
}

export function PetsPage() {
  const { establishment } = useAuth();
  if (!establishment) return <MissingEstablishment />;
  return <PetsView establishmentId={establishment.id} />;
}

function PetsView({ establishmentId }: { establishmentId: string }) {
  const [search, setSearch] = useState("");
  const [species, setSpecies] = useState<SpeciesFilter>("all");
  const debounced = useDebouncedValue(search, 300);
  // Busca com menos de 2 caracteres é ignorada.
  const effective = debounced.trim().length >= 2 ? debounced.trim() : "";

  const list = usePagedList(
    (offset, limit) => listPets(establishmentId, effective, species, offset, limit),
    `${establishmentId}|${effective}|${species}`,
    30,
  );

  const urls = useSignedUrls(list.items.map((p) => p.photo_path));
  const filtered = effective !== "" || species !== "all";

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Pets"
        action={
          <ButtonLink to="/painel/pets/novo" leftIcon={<Icon name="plus" size={18} />}>
            Novo pet
          </ButtonLink>
        }
      />

      <TextField
        label="Buscar por nome do pet ou do tutor"
        type="search"
        value={search}
        leftIcon={<Icon name="search" size={18} />}
        onChange={(e) => setSearch(e.target.value)}
      />

      <Tabs
        label="Filtrar por espécie"
        value={species}
        onChange={(value: string) => setSpecies(toSpeciesFilter(value))}
        items={FILTER_ITEMS}
      />

      <p className="sr-only" aria-live="polite">
        {list.loading ? "Carregando pets" : `${list.items.length} pets na lista`}
      </p>

      {list.loading ? (
        <ListSkeleton />
      ) : list.error ? (
        <LoadErrorAlert
          title="Não foi possível carregar os pets"
          message={list.error}
          onRetry={() => void list.reload()}
        />
      ) : list.items.length === 0 ? (
        filtered ? (
          <EmptyState
            title="Nenhum pet encontrado"
            description="Confira a busca ou troque o filtro de espécie."
          />
        ) : (
          <EmptyState
            title="Cadastre seu primeiro pet"
            description="Escolha um tutor e cadastre o pet dele."
            action={<ButtonLink to="/painel/pets/novo">Novo pet</ButtonLink>}
          />
        )
      ) : (
        <>
          <ListCard label="Pets">
            {list.items.map((pet) => (
              <ListLinkItem key={pet.id} to={`/painel/pets/${pet.id}`}>
                <Avatar
                  name={pet.name}
                  shape="rounded"
                  src={pet.photo_path ? urls.get(pet.photo_path) : undefined}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-ink">{pet.name}</p>
                  <p className="truncate text-sm text-muted">
                    {speciesLabel(pet.species)}
                    {pet.breed ? ` · ${pet.breed}` : ""}
                  </p>
                  <p className="truncate text-sm text-muted">
                    Tutor: {pet.tutor ? pet.tutor.name : "não encontrado"}
                  </p>
                </div>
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
