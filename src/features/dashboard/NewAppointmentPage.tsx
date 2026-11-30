// NewAppointmentPage.tsx — novo agendamento manual: serviço, data/hora, tutor, pet, detalhes, revisão e gravação sem duplicar.
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  Button,
  ButtonLink,
  Card,
  EmptyState,
  Icon,
  InlineAlert,
  PageHeader,
  SelectField,
  Skeleton,
  Spinner,
  TextArea,
  TextField,
  useToast,
} from "../../components";
import type { DepositStatus, PetRow, PetSpecies, ServiceRow, TutorRow } from "../../lib/database.types";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../auth";
import {
  FriendlyError,
  SLOT_UNAVAILABLE_MESSAGE,
  friendlyMessage,
  isUniqueViolation,
  notifyAppointmentsChanged,
} from "./api";
import {
  addMinutesIso,
  capitalize,
  formatDateKeyLong,
  formatDuration,
  formatTimeRange,
  isValidDateKey,
  nextFullHour,
  normalizeTime,
  zonedToUtc,
} from "./datetime";
import {
  DEPOSIT_LABELS,
  SPECIES_LABELS,
  STATUS_LABELS,
  formatMoney,
  formatPhone,
  maskPhoneBR,
  onlyDigits,
  validateEmail,
  validatePhone,
} from "./format";
import { useShopTimeZone } from "./hooks";

const NOTES_MAX = 500;
const DEPOSIT_HELP =
  "O pagamento é combinado diretamente com o tutor, fora da Pethory. Aqui você apenas registra a situação.";

type TutorMode = "search" | "new";
type PetMode = "existing" | "new";
type InitialStatus = "confirmed" | "pending";
type FieldErrors = Partial<
  Record<"service" | "date" | "time" | "tutor" | "tutorName" | "tutorPhone" | "tutorEmail" | "pet" | "petName", string>
>;

function newKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // Alternativa para navegadores antigos (o banco só exige 8 a 100 caracteres).
  return `k-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}

/** Remove caracteres que quebrariam o filtro `or` do PostgREST. */
function sanitizeSearch(text: string): string {
  return text.replace(/[,()*%\\:"']/g, " ").replace(/\s+/g, " ").trim();
}

export function NewAppointmentPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { establishment } = useAuth();
  const establishmentId = establishment?.id ?? null;
  const timeZone = useShopTimeZone();

  // ---------- Serviços ----------
  const [services, setServices] = useState<ServiceRow[] | null>(null);
  const [servicesError, setServicesError] = useState<string | null>(null);
  const [servicesReload, setServicesReload] = useState(0);
  const [serviceId, setServiceId] = useState("");

  // ---------- Data e hora ----------
  const initial = useMemo(() => nextFullHour(timeZone), [timeZone]);
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.time);

  // ---------- Tutor ----------
  const [tutorMode, setTutorMode] = useState<TutorMode>("search");
  const [selectedTutor, setSelectedTutor] = useState<TutorRow | null>(null);
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<TutorRow[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [tutorName, setTutorName] = useState("");
  const [tutorPhone, setTutorPhone] = useState("");
  const [tutorEmail, setTutorEmail] = useState("");
  const [tutorInfo, setTutorInfo] = useState<string | null>(null);

  // ---------- Pet ----------
  const [pets, setPets] = useState<PetRow[] | null>(null);
  const [petsError, setPetsError] = useState<string | null>(null);
  const [petMode, setPetMode] = useState<PetMode>("existing");
  const [selectedPetId, setSelectedPetId] = useState("");
  const [petName, setPetName] = useState("");
  const [petSpecies, setPetSpecies] = useState<PetSpecies>("dog");
  const [petBreed, setPetBreed] = useState("");

  // ---------- Detalhes ----------
  const [initialStatus, setInitialStatus] = useState<InitialStatus>("confirmed");
  const [notes, setNotes] = useState("");
  const [depositStatus, setDepositStatus] = useState<"requested" | "received">("requested");

  // ---------- Envio ----------
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [slotConflict, setSlotConflict] = useState(false);
  const savingRef = useRef(false);
  const attemptRef = useRef<{ signature: string; key: string } | null>(null);
  /** Pets criados nesta tela (mantidos mesmo que a lista do banco chegue antes da gravação). */
  const createdPetsRef = useRef<PetRow[]>([]);

  // Carrega serviços ativos.
  useEffect(() => {
    if (!establishmentId) return undefined;
    let cancelled = false;
    setServicesError(null);
    supabase
      .from("services")
      .select("*")
      .eq("establishment_id", establishmentId)
      .eq("active", true)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true })
      .then(({ data, error }: { data: unknown; error: unknown }) => {
        if (cancelled) return;
        if (error) {
          setServicesError(friendlyMessage(error));
          return;
        }
        const list = (Array.isArray(data) ? data : []) as unknown as ServiceRow[];
        setServices(list);
        if (list.length === 1) setServiceId((prev) => prev || list[0].id);
      });
    return () => {
      cancelled = true;
    };
  }, [establishmentId, servicesReload]);

  // Busca de tutores (debounce de 300 ms; respostas antigas são descartadas).
  useEffect(() => {
    if (!establishmentId || tutorMode !== "search" || selectedTutor) return undefined;
    const text = sanitizeSearch(search);
    const digits = onlyDigits(search);
    if (text.length < 2 && digits.length < 2) {
      setSearchResults([]);
      setSearching(false);
      setSearchError(null);
      return undefined;
    }
    let cancelled = false;
    setSearching(true);
    const timer = window.setTimeout(() => {
      const filters: string[] = [];
      if (/\p{L}/u.test(text) && text.length >= 2) filters.push(`name.ilike.*${text}*`);
      if (digits.length >= 2) filters.push(`phone.ilike.*${digits}*`);
      if (filters.length === 0) filters.push(`name.ilike.*${text}*`);
      supabase
        .from("tutors")
        .select("*")
        .eq("establishment_id", establishmentId)
        .or(filters.join(","))
        .order("name", { ascending: true })
        .limit(10)
        .then(({ data, error }: { data: unknown; error: unknown }) => {
          if (cancelled) return;
          setSearching(false);
          if (error) {
            setSearchError(friendlyMessage(error));
            setSearchResults([]);
            return;
          }
          setSearchError(null);
          setSearchResults((Array.isArray(data) ? data : []) as unknown as TutorRow[]);
        });
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [search, establishmentId, tutorMode, selectedTutor]);

  // Pets do tutor escolhido.
  const selectedTutorId = selectedTutor?.id ?? null;
  useEffect(() => {
    if (!selectedTutorId) {
      setPets(null);
      return undefined;
    }
    let cancelled = false;
    setPets(null);
    setPetsError(null);
    supabase
      .from("pets")
      .select("*")
      .eq("tutor_id", selectedTutorId)
      .order("name", { ascending: true })
      .then(({ data, error }: { data: unknown; error: unknown }) => {
        if (cancelled) return;
        if (error) {
          setPetsError(friendlyMessage(error));
          setPets([]);
          return;
        }
        const fromDb = (Array.isArray(data) ? data : []) as unknown as PetRow[];
        const extra = createdPetsRef.current.filter(
          (p) => p.tutor_id === selectedTutorId && !fromDb.some((x) => x.id === p.id),
        );
        const list = [...fromDb, ...extra];
        setPets(list);
        if (list.length === 0) setPetMode("new");
        else if (list.length === 1) setSelectedPetId((prev) => prev || list[0].id);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedTutorId]);

  const service = services?.find((s) => s.id === serviceId) ?? null;
  const normalizedTime = normalizeTime(time);
  const start = isValidDateKey(date) && normalizedTime ? zonedToUtc(date, normalizedTime, timeZone) : null;
  const endIso = start && service ? addMinutesIso(start, service.duration_minutes) : null;
  const isPast = start ? start.getTime() < Date.now() : false;
  const selectedPet = pets?.find((p) => p.id === selectedPetId) ?? null;

  // ---------- Validação ----------
  const errors: FieldErrors = {};
  if (!service) errors.service = "Escolha um serviço.";
  if (!isValidDateKey(date)) errors.date = "Escolha a data do agendamento.";
  if (!normalizedTime) errors.time = "Escolha o horário do agendamento.";
  if (tutorMode === "search") {
    if (!selectedTutor) errors.tutor = "Busque e escolha um tutor ou toque em Novo tutor.";
  } else {
    const n = tutorName.trim();
    if (n.length < 2 || n.length > 80) errors.tutorName = "Digite o nome do tutor (de 2 a 80 caracteres).";
    const phoneErr = validatePhone(tutorPhone);
    if (phoneErr) errors.tutorPhone = phoneErr;
    const emailErr = validateEmail(tutorEmail);
    if (emailErr) errors.tutorEmail = emailErr;
  }
  if (petMode === "existing") {
    if (!selectedPet) errors.pet = "Escolha um pet ou toque em Novo pet.";
  } else {
    const n = petName.trim();
    if (n.length < 1 || n.length > 60) errors.petName = "Digite o nome do pet (até 60 caracteres).";
  }
  const hasErrors = Object.keys(errors).length > 0;
  const err = (k: keyof FieldErrors): string | undefined => (showErrors ? errors[k] : undefined);

  // ---------- Ações de tutor e pet ----------
  const chooseTutor = (t: TutorRow) => {
    setSelectedTutor(t);
    setTutorInfo(null);
    setPetMode("existing");
    setSelectedPetId("");
  };

  const clearTutor = () => {
    setSelectedTutor(null);
    setTutorMode("search");
    setTutorInfo(null);
    setPetMode("existing");
    setSelectedPetId("");
  };

  const startNewTutor = () => {
    setSelectedTutor(null);
    setTutorMode("new");
    setTutorInfo(null);
    setPetMode("new");
    setSelectedPetId("");
    // Aproveita o que foi digitado na busca.
    const digits = onlyDigits(search);
    if (digits.length >= 8 && !tutorPhone) setTutorPhone(maskPhoneBR(digits));
    else if (/\p{L}/u.test(search) && !tutorName) setTutorName(search.trim().slice(0, 80));
  };

  // ---------- Gravação ----------
  /** Cria o tutor novo (ou reaproveita o existente com o mesmo telefone). */
  const ensureTutor = async (estId: string): Promise<TutorRow> => {
    if (tutorMode === "search" && selectedTutor) return selectedTutor;
    const phone = onlyDigits(tutorPhone);
    const email = tutorEmail.trim();
    const { data, error } = await supabase
      .from("tutors")
      .insert({ establishment_id: estId, name: tutorName.trim(), phone, email: email || null })
      .select("*")
      .single();
    let tutor: TutorRow | null = null;
    let reused = false;
    if (error) {
      if (!isUniqueViolation(error)) throw error;
      const existing = await supabase
        .from("tutors")
        .select("*")
        .eq("establishment_id", estId)
        .eq("phone", phone)
        .maybeSingle();
      if (existing.error) throw existing.error;
      if (!existing.data) throw error;
      tutor = existing.data as unknown as TutorRow;
      reused = true;
    } else {
      tutor = data as unknown as TutorRow;
    }
    // A partir daqui o formulário aponta para o tutor salvo: repetir não cria duplicata.
    setSelectedTutor(tutor);
    setTutorMode("search");
    setTutorInfo(
      reused
        ? `Já havia um tutor com este telefone: ${tutor.name}. Usamos esse cadastro.`
        : "Tutor cadastrado.",
    );
    return tutor;
  };

  /** Cria o pet novo para o tutor (ou usa o escolhido). */
  const ensurePet = async (estId: string, tutorId: string): Promise<PetRow> => {
    if (petMode === "existing") {
      if (selectedPet && selectedPet.tutor_id === tutorId) return selectedPet;
      throw new FriendlyError("Escolha o pet novamente: ele precisa ser do tutor selecionado.");
    }
    const { data, error } = await supabase
      .from("pets")
      .insert({
        establishment_id: estId,
        tutor_id: tutorId,
        name: petName.trim(),
        species: petSpecies,
        breed: petBreed.trim() || null,
      })
      .select("*")
      .single();
    if (error) throw error;
    const pet = data as unknown as PetRow;
    createdPetsRef.current = [...createdPetsRef.current, pet];
    setPets((prev) => [...(prev ?? []).filter((p) => p.id !== pet.id), pet]);
    setSelectedPetId(pet.id);
    setPetMode("existing");
    return pet;
  };

  const handleSave = async () => {
    setShowErrors(true);
    setSaveError(null);
    setSlotConflict(false);
    if (hasErrors || !establishmentId || !service || !start || !endIso) {
      setSaveError("Revise os campos destacados antes de salvar.");
      return;
    }
    if (savingRef.current) return; // toque duplo
    savingRef.current = true;
    setSaving(true);
    try {
      const tutor = await ensureTutor(establishmentId);
      const pet = await ensurePet(establishmentId, tutor.id);
      const deposit: DepositStatus = service.requires_deposit ? depositStatus : "not_required";
      const payload = {
        establishment_id: establishmentId,
        tutor_id: tutor.id,
        pet_id: pet.id,
        service_id: service.id,
        starts_at: start.toISOString(),
        ends_at: endIso,
        status: initialStatus,
        source: "manual" as const,
        deposit_status: deposit,
        deposit_amount_cents: service.requires_deposit ? service.deposit_amount_cents : null,
        customer_notes: notes.trim() || null,
      };
      // Mesma chave enquanto os dados não mudarem (repetições não duplicam).
      const signature = JSON.stringify(payload);
      if (!attemptRef.current || attemptRef.current.signature !== signature) {
        attemptRef.current = { signature, key: newKey() };
      }
      const key = attemptRef.current.key;

      let appointmentId: string | null = null;
      const { data, error } = await supabase
        .from("appointments")
        .insert({ ...payload, idempotency_key: key })
        .select("id")
        .single();
      if (error) {
        if (!isUniqueViolation(error)) throw error;
        // Já gravado numa tentativa anterior com a mesma chave.
        const existing = await supabase
          .from("appointments")
          .select("id")
          .eq("establishment_id", establishmentId)
          .eq("idempotency_key", key)
          .maybeSingle();
        if (existing.error || !existing.data) throw error;
        appointmentId = String((existing.data as unknown as { id: string }).id);
      } else {
        appointmentId = String((data as unknown as { id: string }).id);
      }

      attemptRef.current = null;
      toast.show({ message: "Agendamento salvo", tone: "success" });
      notifyAppointmentsChanged();
      navigate(`/painel/agenda/${appointmentId}`, { replace: true });
    } catch (e) {
      const message = friendlyMessage(e);
      setSaveError(message);
      setSlotConflict(message === SLOT_UNAVAILABLE_MESSAGE);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  if (!establishment) return null;

  const header = (
    <PageHeader title="Novo agendamento" onBack={() => navigate("/painel/agenda")} backLabel="Voltar para a agenda" />
  );

  // ---------- Estados de serviços ----------
  if (servicesError && !services) {
    return (
      <div className="space-y-4">
        {header}
        <InlineAlert
          tone="danger"
          title="Não foi possível carregar os serviços"
          action={
            <Button size="sm" variant="secondary" onClick={() => setServicesReload((n) => n + 1)}>
              Tentar de novo
            </Button>
          }
        >
          {servicesError}
        </InlineAlert>
      </div>
    );
  }

  if (!services) {
    return (
      <div className="space-y-4">
        {header}
        <Card>
          <Skeleton className="h-5 w-40" />
          <Skeleton className="mt-3 h-12 w-full" />
          <Skeleton className="mt-3 h-12 w-full" />
        </Card>
      </div>
    );
  }

  if (services.length === 0) {
    return (
      <div className="space-y-4">
        {header}
        <EmptyState
          title="Cadastre um serviço primeiro"
          description="Para criar um agendamento, você precisa de pelo menos um serviço ativo, como Banho ou Tosa."
          action={<ButtonLink to="/painel/servicos">Cadastrar serviços</ButtonLink>}
        />
      </div>
    );
  }

  const tutorForSummary = tutorMode === "search" ? selectedTutor : null;

  return (
    <form
      className="space-y-4"
      noValidate
      onSubmit={(e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        void handleSave();
      }}
    >
      {header}

      {/* 1. Serviço */}
      <Card>
        <StepTitle n={1} title="Serviço" />
        <fieldset className="mt-3">
          <legend className="sr-only">Escolha o serviço</legend>
          <div className="space-y-2">
            {services.map((s) => {
              const active = s.id === serviceId;
              return (
                <label
                  key={s.id}
                  className={`flex min-h-[56px] cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 focus-within:ring-2 focus-within:ring-brand ${
                    active ? "border-brand bg-brand-soft" : "border-line bg-card"
                  }`}
                >
                  <input
                    type="radio"
                    name="service"
                    value={s.id}
                    checked={active}
                    onChange={() => setServiceId(s.id)}
                    className="h-5 w-5 shrink-0 accent-[var(--brand)]"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-medium text-ink">{s.name}</span>
                    <span className="block text-sm text-muted">
                      {formatDuration(s.duration_minutes)} · {formatMoney(s.price_cents)}
                      {s.requires_deposit ? " · Exige adiantamento" : ""}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          {err("service") && (
            <p className="mt-2 text-sm text-[var(--danger)]" role="alert">
              {err("service")}
            </p>
          )}
        </fieldset>
      </Card>

      {/* 2. Data e hora */}
      <Card>
        <StepTitle n={2} title="Data e hora" />
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextField
            label="Data"
            type="date"
            required
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setSlotConflict(false);
            }}
            error={err("date")}
          />
          <TextField
            label="Horário de início"
            type="time"
            required
            value={time}
            onChange={(e) => {
              setTime(e.target.value);
              setSlotConflict(false);
            }}
            error={slotConflict ? SLOT_UNAVAILABLE_MESSAGE : err("time")}
          />
        </div>
        <p className="mt-2 text-sm text-muted" aria-live="polite">
          {start && endIso && service
            ? `${capitalize(formatDateKeyLong(date))}, ${formatTimeRange(start.toISOString(), endIso, timeZone)} (horário do pet shop).`
            : "O horário segue o fuso do pet shop."}
        </p>
        {isPast && (
          <p className="mt-1 text-sm text-muted">Este horário já passou. Você pode registrar mesmo assim.</p>
        )}
      </Card>

      {/* 3. Tutor */}
      <Card>
        <StepTitle n={3} title="Tutor" />
        <div className="mt-3 space-y-3">
          {tutorMode === "search" && selectedTutor ? (
            <div className="flex items-center gap-3 rounded-xl border border-brand bg-brand-soft px-3 py-2">
              <Icon name="user" size={20} className="shrink-0 text-brand" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-base font-medium text-ink">{selectedTutor.name}</p>
                <p className="text-sm text-muted">{formatPhone(selectedTutor.phone)}</p>
              </div>
              <Button type="button" variant="ghost" size="md" disabled={saving} onClick={clearTutor}>
                Trocar
              </Button>
            </div>
          ) : tutorMode === "search" ? (
            <>
              <TextField
                label="Buscar tutor"
                placeholder="Nome ou telefone"
                value={search}
                autoComplete="off"
                leftIcon={<Icon name="search" />}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.preventDefault();
                }}
                hint="Digite pelo menos 2 letras ou números."
                error={err("tutor")}
              />
              <div aria-live="polite">
                {searching ? (
                  <Spinner label="Buscando tutores" />
                ) : searchError ? (
                  <InlineAlert tone="danger">{searchError}</InlineAlert>
                ) : searchResults.length > 0 ? (
                  <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
                    {searchResults.map((t) => (
                      <li key={t.id}>
                        <button
                          type="button"
                          onClick={() => chooseTutor(t)}
                          className="flex min-h-[52px] w-full items-center gap-3 px-3 py-2 text-left hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-base text-ink">{t.name}</span>
                            <span className="block text-sm text-muted">{formatPhone(t.phone)}</span>
                          </span>
                          <Icon name="chevron-right" size={16} className="text-muted" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : sanitizeSearch(search).length >= 2 || onlyDigits(search).length >= 2 ? (
                  <p className="text-sm text-muted">Nenhum tutor encontrado. Cadastre um novo abaixo.</p>
                ) : null}
              </div>
              <Button
                type="button"
                variant="secondary"
                fullWidth
                leftIcon={<Icon name="plus" />}
                onClick={startNewTutor}
              >
                Novo tutor
              </Button>
            </>
          ) : (
            <>
              <TextField
                label="Nome do tutor"
                required
                maxLength={80}
                autoComplete="off"
                value={tutorName}
                onChange={(e) => setTutorName(e.target.value)}
                error={err("tutorName")}
              />
              <TextField
                label="Telefone (WhatsApp)"
                required
                type="tel"
                inputMode="tel"
                autoComplete="off"
                placeholder="(27) 99999-0000"
                value={tutorPhone}
                onChange={(e) => setTutorPhone(maskPhoneBR(e.target.value))}
                error={err("tutorPhone")}
              />
              <TextField
                label="E-mail (opcional)"
                type="email"
                inputMode="email"
                autoComplete="off"
                value={tutorEmail}
                onChange={(e) => setTutorEmail(e.target.value)}
                error={err("tutorEmail")}
              />
              <Button type="button" variant="ghost" fullWidth onClick={clearTutor}>
                Buscar tutor já cadastrado
              </Button>
            </>
          )}
          {tutorInfo && (
            <p className="text-sm text-muted" aria-live="polite">
              {tutorInfo}
            </p>
          )}
        </div>
      </Card>

      {/* 4. Pet */}
      <Card>
        <StepTitle n={4} title="Pet" />
        <div className="mt-3 space-y-3">
          {tutorMode === "search" && !selectedTutor ? (
            <p className="text-sm text-muted">Escolha o tutor primeiro.</p>
          ) : (
            <>
              {petsError && <InlineAlert tone="danger">{petsError}</InlineAlert>}
              {selectedTutor && pets === null && <Spinner label="Carregando pets" />}
              {petMode === "existing" && pets && pets.length > 0 && (
                <>
                  <SelectField
                    label="Pet do tutor"
                    value={selectedPetId}
                    onChange={(e) => setSelectedPetId(e.target.value)}
                    error={err("pet")}
                  >
                    <option value="">Escolha um pet</option>
                    {pets.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({SPECIES_LABELS[p.species] ?? p.species})
                      </option>
                    ))}
                  </SelectField>
                  <Button
                    type="button"
                    variant="secondary"
                    fullWidth
                    leftIcon={<Icon name="plus" />}
                    onClick={() => {
                      setPetMode("new");
                      setSelectedPetId("");
                    }}
                  >
                    Novo pet
                  </Button>
                </>
              )}
              {petMode === "new" && (
                <>
                  <TextField
                    label="Nome do pet"
                    required
                    maxLength={60}
                    autoComplete="off"
                    value={petName}
                    onChange={(e) => setPetName(e.target.value)}
                    error={err("petName")}
                  />
                  <SelectField
                    label="Espécie"
                    value={petSpecies}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v === "dog" || v === "cat" || v === "other") setPetSpecies(v);
                    }}
                  >
                    <option value="dog">{SPECIES_LABELS.dog}</option>
                    <option value="cat">{SPECIES_LABELS.cat}</option>
                    <option value="other">{SPECIES_LABELS.other}</option>
                  </SelectField>
                  <TextField
                    label="Raça (opcional)"
                    maxLength={60}
                    autoComplete="off"
                    value={petBreed}
                    onChange={(e) => setPetBreed(e.target.value)}
                  />
                  {pets && pets.length > 0 && (
                    <Button type="button" variant="ghost" fullWidth onClick={() => setPetMode("existing")}>
                      Escolher pet já cadastrado
                    </Button>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </Card>

      {/* 5. Detalhes */}
      <Card>
        <StepTitle n={5} title="Detalhes" />
        <div className="mt-3 space-y-3">
          <SelectField
            label="Situação inicial"
            value={initialStatus}
            onChange={(e) => setInitialStatus(e.target.value === "pending" ? "pending" : "confirmed")}
          >
            <option value="confirmed">{STATUS_LABELS.confirmed}</option>
            <option value="pending">{STATUS_LABELS.pending}</option>
          </SelectField>
          <TextArea
            label="Observações (opcional)"
            rows={3}
            maxLength={NOTES_MAX}
            value={notes}
            hint={`${notes.length}/${NOTES_MAX} caracteres`}
            onChange={(e) => setNotes(e.target.value.slice(0, NOTES_MAX))}
          />
          {service?.requires_deposit && (
            <div className="space-y-2">
              <SelectField
                label={`Adiantamento${service.deposit_amount_cents !== null ? ` (${formatMoney(service.deposit_amount_cents)})` : ""}`}
                value={depositStatus}
                onChange={(e) => setDepositStatus(e.target.value === "received" ? "received" : "requested")}
              >
                <option value="requested">{DEPOSIT_LABELS.requested}</option>
                <option value="received">{DEPOSIT_LABELS.received}</option>
              </SelectField>
              <p className="text-sm text-muted">{DEPOSIT_HELP}</p>
            </div>
          )}
        </div>
      </Card>

      {/* 6. Revisar e salvar */}
      <Card>
        <StepTitle n={6} title="Revisar e salvar" />
        <dl className="mt-3 space-y-1.5 text-sm">
          <SummaryRow label="Serviço" value={service ? service.name : "—"} />
          <SummaryRow
            label="Quando"
            value={
              start && endIso
                ? `${capitalize(formatDateKeyLong(date))}, ${formatTimeRange(start.toISOString(), endIso, timeZone)}`
                : "—"
            }
          />
          <SummaryRow
            label="Tutor"
            value={tutorForSummary ? tutorForSummary.name : tutorMode === "new" && tutorName.trim() ? `${tutorName.trim()} (novo)` : "—"}
          />
          <SummaryRow
            label="Pet"
            value={
              petMode === "existing"
                ? selectedPet?.name ?? "—"
                : petName.trim()
                  ? `${petName.trim()} (novo)`
                  : "—"
            }
          />
          <SummaryRow label="Situação" value={STATUS_LABELS[initialStatus]} />
          {service?.requires_deposit && (
            <SummaryRow label="Adiantamento" value={DEPOSIT_LABELS[depositStatus]} />
          )}
        </dl>

        {saveError && (
          <div className="mt-3" aria-live="assertive">
            <InlineAlert tone="danger">{saveError}</InlineAlert>
          </div>
        )}

        <div className="mt-4">
          <Button type="submit" fullWidth size="lg" loading={saving} disabled={saving}>
            Salvar agendamento
          </Button>
        </div>
      </Card>
    </form>
  );
}

function StepTitle({ n, title }: { n: number; title: string }) {
  return (
    <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink">
      <span
        aria-hidden="true"
        className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-brand-soft text-sm text-brand"
      >
        {n}
      </span>
      {title}
    </h2>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-3">
      <dt className="w-28 shrink-0 text-muted">{label}</dt>
      <dd className="min-w-0 break-words text-ink">{value}</dd>
    </div>
  );
}
