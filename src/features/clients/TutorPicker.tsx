// Escolha do tutor ao criar um pet: busca por nome ou telefone, seleção por toque.
import { useEffect, useRef, useState } from "react";
import { Avatar, Button, ButtonLink, Card, Icon, InlineAlert, TextField } from "../../components";
import { listTutors } from "./api";
import { formatPhoneDisplay } from "./textFormat";
import { useDebouncedValue } from "./hooks";
import type { TutorBrief } from "./types";

type Props = {
  establishmentId: string;
  selected: TutorBrief | null;
  onSelect: (tutor: TutorBrief | null) => void;
  error?: string | null;
  disabled?: boolean;
};

export function TutorPicker({ establishmentId, selected, onSelect, error, disabled }: Props) {
  const [search, setSearch] = useState("");
  const debounced = useDebouncedValue(search, 300);
  const effective = debounced.trim().length >= 2 ? debounced.trim() : "";
  const [results, setResults] = useState<TutorBrief[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const requestRef = useRef(0);

  useEffect(() => {
    if (selected) return;
    const id = ++requestRef.current;
    setLoading(true);
    setFailed(false);
    void listTutors(establishmentId, effective, 0, 10).then((res) => {
      if (id !== requestRef.current) return;
      setLoading(false);
      if (!res.ok) {
        setFailed(true);
        setResults([]);
        return;
      }
      setResults(res.data.map((t) => ({ id: t.id, name: t.name, phone: t.phone })));
    });
    return () => {
      requestRef.current += 1;
    };
  }, [establishmentId, effective, selected]);

  if (selected) {
    return (
      <Card padding="md">
        <div className="flex items-center gap-3">
          <Avatar name={selected.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium text-ink">{selected.name}</p>
            <p className="truncate text-sm text-muted">{formatPhoneDisplay(selected.phone)}</p>
          </div>
          <Button variant="ghost" disabled={disabled} onClick={() => onSelect(null)}>
            Trocar tutor
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <TextField
        label="Buscar tutor por nome ou telefone"
        type="search"
        value={search}
        leftIcon={<Icon name="search" size={18} />}
        error={error ?? undefined}
        disabled={disabled}
        onChange={(e) => setSearch(e.target.value)}
      />

      <div aria-live="polite">
        {failed ? (
          <InlineAlert tone="danger" title="Não foi possível buscar os tutores">
            Confira a internet e digite a busca de novo.
          </InlineAlert>
        ) : loading ? (
          <p className="text-sm text-muted">Buscando tutores...</p>
        ) : results.length === 0 ? (
          <p className="text-sm text-muted">
            {effective
              ? "Nenhum tutor encontrado. Confira a busca ou cadastre um novo tutor."
              : "Nenhum tutor cadastrado ainda. Cadastre o primeiro para continuar."}
          </p>
        ) : null}
      </div>

      {results.length > 0 && !failed ? (
        <Card padding="none">
          <ul aria-label="Tutores encontrados" className="m-0 list-none p-0">
            {results.map((tutor) => (
              <li key={tutor.id} className="border-t border-line first:border-t-0">
                <button
                  type="button"
                  onClick={() => onSelect(tutor)}
                  className="flex min-h-[56px] w-full items-center gap-3 px-4 py-3 text-left text-ink hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
                >
                  <Avatar name={tutor.name} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{tutor.name}</span>
                    <span className="block truncate text-sm text-muted">
                      {formatPhoneDisplay(tutor.phone)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <ButtonLink
        to="/painel/tutores/novo"
        variant="secondary"
        leftIcon={<Icon name="plus" size={18} />}
      >
        Novo tutor
      </ButtonLink>
    </div>
  );
}
