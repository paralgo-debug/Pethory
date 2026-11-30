// Detalhe do tutor: edição, contato (tel e WhatsApp como link comum), pets e histórico.
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Avatar,
  ButtonLink,
  buttonClasses,
  Card,
  CardHeader,
  EmptyState,
  Icon,
  PageHeader,
  SectionTitle,
  Skeleton,
  useToast,
} from "../../components";
import type { TutorRow } from "../../lib/database.types";
import { useAuth } from "../auth";
import { findTutorByPhone, getTutor, listPetsOfTutor, updateTutor } from "./api";
import { AppointmentHistory } from "./AppointmentHistory";
import { safeTimeZone } from "./datetime";
import { formatPhoneDisplay, whatsappUrl } from "./textFormat";
import { useBeforeUnloadWarning, useSignedUrls } from "./hooks";
import { speciesLabel } from "./labels";
import { ListCard, ListLinkItem, ListSkeleton } from "./ListCard";
import { LoadErrorAlert, MissingEstablishment, NotFoundState } from "./Notices";
import { TutorForm } from "./TutorForm";
import type { TutorSubmitResult } from "./TutorForm";
import type { PetBrief, TutorFormValues } from "./types";
import { isUuid } from "./validation";

export function TutorDetailPage() {
  const { establishment } = useAuth();
  const { id } = useParams<{ id: string }>();
  if (!establishment) return <MissingEstablishment />;
  return (
    <TutorDetailView
      establishmentId={establishment.id}
      timezone={safeTimeZone(establishment.timezone)}
      tutorId={id ?? ""}
    />
  );
}

type Phase = "loading" | "ready" | "notfound" | "error";

function TutorDetailView({
  establishmentId,
  timezone,
  tutorId,
}: {
  establishmentId: string;
  timezone: string;
  tutorId: string;
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const [phase, setPhase] = useState<Phase>("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [tutor, setTutor] = useState<TutorRow | null>(null);
  const [dirty, setDirty] = useState(false);
  const requestRef = useRef(0);

  useBeforeUnloadWarning(dirty);

  const load = useCallback(async () => {
    const id = ++requestRef.current;
    setPhase("loading");
    if (!isUuid(tutorId)) {
      setPhase("notfound");
      return;
    }
    const res = await getTutor(establishmentId, tutorId);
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
    setTutor(res.data);
    setPhase("ready");
  }, [establishmentId, tutorId]);

  useEffect(() => {
    void load();
    return () => {
      requestRef.current += 1;
    };
  }, [load]);

  const handleSubmit = useCallback(
    async (values: TutorFormValues): Promise<TutorSubmitResult> => {
      const res = await updateTutor(establishmentId, tutorId, values);
      if (!res.ok) {
        if (res.code === "23505") {
          const existing = await findTutorByPhone(establishmentId, values.phone);
          const other = existing.ok && existing.data && existing.data.id !== tutorId;
          return {
            ok: false,
            message: "Já existe um tutor com este telefone.",
            phoneError: "Confira o número ou abra o tutor que já existe.",
            duplicate:
              other && existing.ok && existing.data
                ? { id: existing.data.id, name: existing.data.name }
                : undefined,
          };
        }
        return { ok: false, message: res.error };
      }
      if (!res.data) {
        return { ok: false, message: "Tutor não encontrado. Volte para a lista e abra de novo." };
      }
      setTutor(res.data);
      toast.show({ message: "Alterações salvas", tone: "success" });
      return { ok: true };
    },
    [establishmentId, tutorId, toast],
  );

  if (phase === "loading") {
    return (
      <div className="flex flex-col gap-4" aria-busy="true">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }
  if (phase === "error") {
    return (
      <LoadErrorAlert
        title="Não foi possível carregar o tutor"
        message={errorMessage}
        onRetry={() => void load()}
      />
    );
  }
  if (phase === "notfound" || !tutor) {
    return (
      <NotFoundState
        title="Tutor não encontrado"
        description="Este tutor não existe ou não pertence ao seu pet shop."
        backTo="/painel/tutores"
        backLabel="Voltar para tutores"
      />
    );
  }

  const whatsapp = whatsappUrl(tutor.phone);
  const linkClass = buttonClasses({ variant: "secondary", size: "md", fullWidth: false, className: "gap-2" });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={tutor.name}
        subtitle="Tutor"
        onBack={() => navigate("/painel/tutores")}
        backLabel="Tutores"
      />

      <div className="flex flex-col gap-2 sm:flex-row">
        <a className={linkClass} href={`tel:${tutor.phone}`}>
          <Icon name="phone" size={18} />
          Ligar para {formatPhoneDisplay(tutor.phone)}
        </a>
        {whatsapp ? (
          <a className={linkClass} href={whatsapp} target="_blank" rel="noopener noreferrer">
            <Icon name="message" size={18} />
            Abrir no WhatsApp
            <span className="sr-only"> (abre em nova aba)</span>
          </a>
        ) : null}
      </div>

      <Card padding="md">
        <CardHeader title="Dados do tutor" />
        <TutorForm
          key={tutor.id}
          initial={{ name: tutor.name, phone: tutor.phone, email: tutor.email }}
          submitLabel="Salvar alterações"
          requireDirty
          onSubmit={handleSubmit}
          onDirtyChange={setDirty}
        />
      </Card>

      <TutorPetsSection establishmentId={establishmentId} tutorId={tutor.id} />

      <AppointmentHistory
        establishmentId={establishmentId}
        filter={{ kind: "tutor", id: tutor.id }}
        timezone={timezone}
        showPet
      />
    </div>
  );
}

function TutorPetsSection({
  establishmentId,
  tutorId,
}: {
  establishmentId: string;
  tutorId: string;
}) {
  const [pets, setPets] = useState<PetBrief[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestRef = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestRef.current;
    setLoading(true);
    setError(null);
    const res = await listPetsOfTutor(establishmentId, tutorId);
    if (id !== requestRef.current) return;
    if (!res.ok) {
      setError(res.error);
      setLoading(false);
      return;
    }
    setPets(res.data);
    setLoading(false);
  }, [establishmentId, tutorId]);

  useEffect(() => {
    void load();
    return () => {
      requestRef.current += 1;
    };
  }, [load]);

  const urls = useSignedUrls(pets.map((p) => p.photo_path));
  const addTo = `/painel/pets/novo?tutor=${tutorId}`;

  return (
    <section className="flex flex-col gap-3">
      <SectionTitle
        action={
          <ButtonLink to={addTo} variant="secondary" leftIcon={<Icon name="plus" size={18} />}>
            Adicionar pet
          </ButtonLink>
        }
      >
        Pets
      </SectionTitle>

      {loading ? (
        <ListSkeleton rows={2} />
      ) : error ? (
        <LoadErrorAlert
          title="Não foi possível carregar os pets"
          message={error}
          onRetry={() => void load()}
        />
      ) : pets.length === 0 ? (
        <EmptyState
          title="Nenhum pet cadastrado"
          description="Adicione o primeiro pet deste tutor."
        />
      ) : (
        <ListCard label="Pets do tutor">
          {pets.map((pet) => (
            <ListLinkItem key={pet.id} to={`/painel/pets/${pet.id}`}>
              <Avatar
                name={pet.name}
                shape="rounded"
                src={pet.photo_path ? urls.get(pet.photo_path) : undefined}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-ink">{pet.name}</p>
                <p className="truncate text-sm text-muted">{speciesLabel(pet.species)}</p>
              </div>
            </ListLinkItem>
          ))}
        </ListCard>
      )}
    </section>
  );
}
