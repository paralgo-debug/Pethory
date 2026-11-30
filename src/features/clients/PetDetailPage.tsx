// Detalhe do pet: foto, edição, tutor (somente leitura), observações privadas e histórico.
// O tutor de um pet não pode ser trocado (agendamentos ligam pet e tutor por chave composta).
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Card,
  CardHeader,
  PageHeader,
  SectionTitle,
  Skeleton,
  useToast,
} from "../../components";
import type { PetRow } from "../../lib/database.types";
import { useAuth } from "../auth";
import { getPet, getTutorBrief, updatePet } from "./api";
import { AppointmentHistory } from "./AppointmentHistory";
import { ageText, formatDateOnly, safeTimeZone, todayInTimeZone } from "./datetime";
import { formatPhoneDisplay } from "./textFormat";
import { useBeforeUnloadWarning } from "./hooks";
import { sizeLabel, speciesLabel } from "./labels";
import { LoadErrorAlert, MissingEstablishment, NotFoundState } from "./Notices";
import { PetForm } from "./PetForm";
import type { PetSubmitResult } from "./PetForm";
import { PetPhotoSection } from "./PetPhotoSection";
import { PrivateNotesCard } from "./PrivateNotesCard";
import type { PetFormValues, TutorBrief } from "./types";
import { isUuid } from "./validation";

export function PetDetailPage() {
  const { establishment } = useAuth();
  const { id } = useParams<{ id: string }>();
  if (!establishment) return <MissingEstablishment />;
  return (
    <PetDetailView
      establishmentId={establishment.id}
      timezone={safeTimeZone(establishment.timezone)}
      petId={id ?? ""}
    />
  );
}

type Phase = "loading" | "ready" | "notfound" | "error";

function PetDetailView({
  establishmentId,
  timezone,
  petId,
}: {
  establishmentId: string;
  timezone: string;
  petId: string;
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const [phase, setPhase] = useState<Phase>("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [pet, setPet] = useState<PetRow | null>(null);
  const [tutor, setTutor] = useState<TutorBrief | null>(null);
  const [formDirty, setFormDirty] = useState(false);
  const [notesDirty, setNotesDirty] = useState(false);
  const requestRef = useRef(0);

  useBeforeUnloadWarning(formDirty || notesDirty);

  const load = useCallback(async () => {
    const id = ++requestRef.current;
    setPhase("loading");
    if (!isUuid(petId)) {
      setPhase("notfound");
      return;
    }
    const res = await getPet(establishmentId, petId);
    if (id !== requestRef.current) return;
    if (!res.ok) {
      setErrorMessage(res.error);
      setPhase("error");
      return;
    }
    if (!res.data) {
      setPhase("notfound");
      return;
    }
    setPet(res.data);
    setPhase("ready");
    const tutorRes = await getTutorBrief(establishmentId, res.data.tutor_id);
    if (id !== requestRef.current) return;
    setTutor(tutorRes.ok ? tutorRes.data : null);
  }, [establishmentId, petId]);

  useEffect(() => {
    void load();
    return () => {
      requestRef.current += 1;
    };
  }, [load]);

  const handleSubmit = useCallback(
    async (values: PetFormValues): Promise<PetSubmitResult> => {
      const res = await updatePet(establishmentId, petId, values);
      if (!res.ok) return { ok: false, message: res.error };
      if (!res.data) {
        return { ok: false, message: "Pet não encontrado. Volte para a lista e abra de novo." };
      }
      setPet(res.data);
      toast.show({ message: "Alterações salvas", tone: "success" });
      return { ok: true };
    },
    [establishmentId, petId, toast],
  );

  if (phase === "loading") {
    return (
      <div className="flex flex-col gap-4" aria-busy="true">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }
  if (phase === "error") {
    return (
      <LoadErrorAlert
        title="Não foi possível carregar o pet"
        message={errorMessage}
        onRetry={() => void load()}
      />
    );
  }
  if (phase === "notfound" || !pet) {
    return (
      <NotFoundState
        title="Pet não encontrado"
        description="Este pet não existe ou não pertence ao seu pet shop."
        backTo="/painel/pets"
        backLabel="Voltar para pets"
      />
    );
  }

  const today = todayInTimeZone(timezone);
  const age = pet.birth_date ? ageText(pet.birth_date, today) : null;
  const subtitle = `${speciesLabel(pet.species)}${pet.breed ? ` · ${pet.breed}` : ""}`;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={pet.name}
        subtitle={subtitle}
        onBack={() => navigate("/painel/pets")}
        backLabel="Pets"
      />

      <PetPhotoSection establishmentId={establishmentId} pet={pet} onPetChange={setPet} />

      <Card padding="md">
        <CardHeader title="Dados do pet" />
        <div className="mb-4 flex flex-col gap-1 text-sm text-muted">
          <p>Porte: {sizeLabel(pet.size)}</p>
          {pet.birth_date ? (
            <p>
              Nascimento: {formatDateOnly(pet.birth_date)}
              {age ? ` · Idade aproximada: ${age}` : ""}
            </p>
          ) : null}
        </div>
        <PetForm
          key={pet.id}
          initial={{
            name: pet.name,
            species: pet.species,
            breed: pet.breed,
            size: pet.size,
            birth_date: pet.birth_date,
          }}
          submitLabel="Salvar alterações"
          today={today}
          requireDirty
          onSubmit={handleSubmit}
          onDirtyChange={setFormDirty}
        />
      </Card>

      <section className="flex flex-col gap-3">
        <SectionTitle>Tutor</SectionTitle>
        <Card padding="md">
          {tutor ? (
            <div className="flex flex-col">
              <Link
                to={`/painel/tutores/${tutor.id}`}
                className="inline-flex min-h-[44px] items-center font-medium text-brand underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                {tutor.name}
              </Link>
              <a
                href={`tel:${tutor.phone}`}
                className="inline-flex min-h-[44px] items-center text-sm text-muted underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                {formatPhoneDisplay(tutor.phone)}
              </a>
            </div>
          ) : (
            <Link
              to={`/painel/tutores/${pet.tutor_id}`}
              className="inline-flex min-h-[44px] items-center font-medium text-brand underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              Ver tutor
            </Link>
          )}
          <p className="mt-2 text-sm text-muted">
            O tutor de um pet não pode ser trocado. Para mudar, cadastre o pet de novo no outro
            tutor.
          </p>
        </Card>
      </section>

      <PrivateNotesCard
        establishmentId={establishmentId}
        petId={pet.id}
        onDirtyChange={setNotesDirty}
      />

      <AppointmentHistory
        establishmentId={establishmentId}
        filter={{ kind: "pet", id: pet.id }}
        timezone={timezone}
        showPrice
        showSummary
      />
    </div>
  );
}
