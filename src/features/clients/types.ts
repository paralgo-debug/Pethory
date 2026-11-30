// Tipos próprios da pasta clients (tutores e pets).
import type {
  AppointmentStatus,
  DepositStatus,
  PetRow,
  PetSize,
  PetSpecies,
  TutorRow,
} from "../../lib/database.types";

/** Resultado padrão das funções de acesso ao banco (nunca lançam exceção). */
export type Result<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; code: string | null };

export type TutorBrief = Pick<TutorRow, "id" | "name" | "phone">;

export type TutorListItem = Pick<TutorRow, "id" | "name" | "phone" | "email"> & {
  /** Nulo quando a contagem não pôde ser carregada. */
  petCount: number | null;
};

export type PetBrief = Pick<
  PetRow,
  "id" | "name" | "species" | "breed" | "photo_path" | "tutor_id"
>;

export type PetListItem = PetBrief & { tutor: TutorBrief | null };

export type SpeciesFilter = "all" | PetSpecies;

export type TutorFormValues = {
  name: string;
  /** Só dígitos. */
  phone: string;
  email: string | null;
};

export type PetFormValues = {
  name: string;
  species: PetSpecies;
  breed: string | null;
  size: PetSize | null;
  /** "AAAA-MM-DD" */
  birth_date: string | null;
};

export type HistoryFilter = { kind: "pet" | "tutor"; id: string };

export type AppointmentHistoryItem = {
  id: string;
  startsAt: string;
  endsAt: string | null;
  status: AppointmentStatus;
  depositStatus: DepositStatus;
  petName: string | null;
  serviceName: string | null;
  /** Preço ATUAL do serviço (o agendamento não guarda preço). */
  servicePriceCents: number | null;
};

export type CompletedSummary = {
  count: number;
  lastStartsAt: string | null;
};
