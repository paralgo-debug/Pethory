// Cadastro de pet. Aceita ?tutor=<id> para pré-selecionar o tutor. Depois de salvar,
// leva ao detalhe do pet (onde se envia a foto).
import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Card, PageHeader, SectionTitle, Skeleton, useToast } from "../../components";
import { useAuth } from "../auth";
import { createPet, getTutorBrief } from "./api";
import { safeTimeZone, todayInTimeZone } from "./datetime";
import { useBeforeUnloadWarning } from "./hooks";
import { MissingEstablishment } from "./Notices";
import { PetForm } from "./PetForm";
import type { PetSubmitResult } from "./PetForm";
import { TutorPicker } from "./TutorPicker";
import type { PetFormValues, TutorBrief } from "./types";
import { isUuid } from "./validation";

const EMPTY: PetFormValues = {
  name: "",
  species: "dog",
  breed: null,
  size: null,
  birth_date: null,
};

export function NewPetPage() {
  const { establishment } = useAuth();
  if (!establishment) return <MissingEstablishment />;
  return (
    <NewPetView
      establishmentId={establishment.id}
      timezone={safeTimeZone(establishment.timezone)}
    />
  );
}

function NewPetView({
  establishmentId,
  timezone,
}: {
  establishmentId: string;
  timezone: string;
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const tutorParam = params.get("tutor");

  const [tutor, setTutor] = useState<TutorBrief | null>(null);
  const [tutorError, setTutorError] = useState<string | null>(null);
  const [loadingTutor, setLoadingTutor] = useState(isUuid(tutorParam));
  const [dirty, setDirty] = useState(false);

  useBeforeUnloadWarning(dirty);

  // Pré-seleciona o tutor vindo de ?tutor=<id> (ignora id inválido ou de outro pet shop).
  useEffect(() => {
    if (!isUuid(tutorParam)) {
      setLoadingTutor(false);
      return;
    }
    let cancelled = false;
    setLoadingTutor(true);
    void getTutorBrief(establishmentId, tutorParam).then((res) => {
      if (cancelled) return;
      if (res.ok && res.data) setTutor(res.data);
      setLoadingTutor(false);
    });
    return () => {
      cancelled = true;
    };
  }, [establishmentId, tutorParam]);

  const handleSubmit = useCallback(
    async (values: PetFormValues): Promise<PetSubmitResult> => {
      if (!tutor) {
        setTutorError("Escolha o tutor do pet.");
        return { ok: false, message: "Escolha o tutor do pet antes de salvar." };
      }
      setTutorError(null);
      const res = await createPet(establishmentId, tutor.id, values);
      if (!res.ok) return { ok: false, message: res.error };
      toast.show({ message: "Pet salvo", tone: "success" });
      navigate(`/painel/pets/${res.data.id}`);
      return { ok: true };
    },
    [establishmentId, tutor, navigate, toast],
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Novo pet"
        onBack={() => navigate("/painel/pets")}
        backLabel="Pets"
      />

      <section className="flex flex-col gap-3">
        <SectionTitle>Tutor</SectionTitle>
        {loadingTutor ? (
          <div aria-busy="true">
            <Skeleton className="h-16 w-full" />
          </div>
        ) : (
          <TutorPicker
            establishmentId={establishmentId}
            selected={tutor}
            error={tutorError}
            onSelect={(value) => {
              setTutor(value);
              setTutorError(null);
            }}
          />
        )}
      </section>

      <section className="flex flex-col gap-3">
        <SectionTitle>Dados do pet</SectionTitle>
        <Card padding="md">
          <PetForm
            initial={EMPTY}
            submitLabel="Salvar pet"
            today={todayInTimeZone(timezone)}
            lockAfterSuccess
            onSubmit={handleSubmit}
            onDirtyChange={setDirty}
          />
        </Card>
      </section>
    </div>
  );
}
