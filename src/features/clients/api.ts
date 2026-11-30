// Acesso ao banco e ao Storage (funções pequenas e tipadas). Nunca lançam exceção e
// nunca registram dados de tutor/pet no console. Sempre filtram pelo establishment_id.
import { supabase } from "../../lib/supabase";
import type {
  AppointmentStatus,
  DepositStatus,
  PetRow,
  PetSpecies,
  TutorRow,
} from "../../lib/database.types";
import { onlyDigits } from "./textFormat";
import type {
  AppointmentHistoryItem,
  CompletedSummary,
  HistoryFilter,
  PetBrief,
  PetFormValues,
  PetListItem,
  Result,
  SpeciesFilter,
  TutorBrief,
  TutorFormValues,
  TutorListItem,
} from "./types";

type ErrorLike = { code?: string; message?: string } | null;

export function friendlyMessage(error: ErrorLike): string {
  const code = error?.code ?? "";
  const msg = (error?.message ?? "").toLowerCase();
  if (
    msg.includes("failed to fetch") ||
    msg.includes("networkerror") ||
    msg.includes("network request failed") ||
    msg.includes("load failed")
  ) {
    return "Sem conexão com a internet. Confira o sinal e tente de novo.";
  }
  if (code === "42501" || msg.includes("row-level security")) {
    return "Você não tem permissão para esta ação. Entre de novo e tente outra vez.";
  }
  if (msg.includes("jwt") || msg.includes("not_authenticated")) {
    return "Sua sessão expirou. Entre de novo para continuar.";
  }
  return "Não foi possível concluir. Tente de novo.";
}

function ok<T>(data: T): Result<T> {
  return { ok: true, data };
}

function fail<T>(error: ErrorLike): Result<T> {
  return { ok: false, error: friendlyMessage(error), code: error?.code ?? null };
}

async function run<T>(fn: () => Promise<Result<T>>): Promise<Result<T>> {
  try {
    return await fn();
  } catch (e) {
    return fail<T>({ message: e instanceof Error ? e.message : "" });
  }
}

/** Tira caracteres que quebram o filtro ilike/or do PostgREST. */
export function sanitizeSearch(term: string): string {
  return term.replace(/[,()*%_\\"'`]/g, " ").replace(/\s+/g, " ").trim();
}

function tutorSearchFilter(search: string): string | null {
  const clean = sanitizeSearch(search);
  if (clean.length < 2) return null;
  const parts = [`name.ilike."%${clean}%"`];
  const digits = onlyDigits(search);
  if (digits.length >= 2) parts.push(`phone.ilike."%${digits}%"`);
  return parts.join(",");
}

// ---------- Tutores ----------

async function countPetsByTutor(
  establishmentId: string,
  tutorIds: string[],
): Promise<Map<string, number> | null> {
  const counts = new Map<string, number>();
  if (tutorIds.length === 0) return counts;
  try {
    const { data, error } = await supabase
      .from("pets")
      .select("tutor_id")
      .eq("establishment_id", establishmentId)
      .in("tutor_id", tutorIds);
    if (error) return null;
    for (const row of (data ?? []) as unknown as { tutor_id: string }[]) {
      counts.set(row.tutor_id, (counts.get(row.tutor_id) ?? 0) + 1);
    }
    return counts;
  } catch {
    return null;
  }
}

export function listTutors(
  establishmentId: string,
  search: string,
  offset: number,
  limit: number,
): Promise<Result<TutorListItem[]>> {
  return run<TutorListItem[]>(async () => {
    let query = supabase
      .from("tutors")
      .select("id,name,phone,email")
      .eq("establishment_id", establishmentId);
    const filter = tutorSearchFilter(search);
    if (filter) query = query.or(filter);
    const { data, error } = await query
      .order("name", { ascending: true })
      .order("id", { ascending: true })
      .range(offset, offset + limit - 1);
    if (error) return fail(error);
    const rows = (data ?? []) as unknown as Pick<TutorRow, "id" | "name" | "phone" | "email">[];
    const counts = await countPetsByTutor(
      establishmentId,
      rows.map((r) => r.id),
    );
    return ok(
      rows.map((r) => ({
        id: r.id,
        name: r.name,
        phone: r.phone,
        email: r.email,
        petCount: counts ? (counts.get(r.id) ?? 0) : null,
      })),
    );
  });
}

export function getTutor(establishmentId: string, id: string): Promise<Result<TutorRow | null>> {
  return run<TutorRow | null>(async () => {
    const { data, error } = await supabase
      .from("tutors")
      .select("*")
      .eq("establishment_id", establishmentId)
      .eq("id", id)
      .maybeSingle();
    if (error) return fail(error);
    return ok((data ?? null) as unknown as TutorRow | null);
  });
}

export function getTutorBrief(
  establishmentId: string,
  id: string,
): Promise<Result<TutorBrief | null>> {
  return run<TutorBrief | null>(async () => {
    const { data, error } = await supabase
      .from("tutors")
      .select("id,name,phone")
      .eq("establishment_id", establishmentId)
      .eq("id", id)
      .maybeSingle();
    if (error) return fail(error);
    return ok((data ?? null) as unknown as TutorBrief | null);
  });
}

export function findTutorByPhone(
  establishmentId: string,
  digits: string,
): Promise<Result<TutorBrief | null>> {
  return run<TutorBrief | null>(async () => {
    const { data, error } = await supabase
      .from("tutors")
      .select("id,name,phone")
      .eq("establishment_id", establishmentId)
      .eq("phone", digits)
      .maybeSingle();
    if (error) return fail(error);
    return ok((data ?? null) as unknown as TutorBrief | null);
  });
}

export function createTutor(
  establishmentId: string,
  values: TutorFormValues,
): Promise<Result<TutorRow>> {
  return run<TutorRow>(async () => {
    const { data, error } = await supabase
      .from("tutors")
      .insert({
        establishment_id: establishmentId,
        name: values.name,
        phone: values.phone,
        email: values.email,
      })
      .select("*")
      .single();
    if (error) return fail(error);
    return ok(data as unknown as TutorRow);
  });
}

export function updateTutor(
  establishmentId: string,
  id: string,
  values: TutorFormValues,
): Promise<Result<TutorRow | null>> {
  return run<TutorRow | null>(async () => {
    const { data, error } = await supabase
      .from("tutors")
      .update({ name: values.name, phone: values.phone, email: values.email })
      .eq("establishment_id", establishmentId)
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) return fail(error);
    return ok((data ?? null) as unknown as TutorRow | null);
  });
}

// ---------- Pets ----------

const PET_BRIEF_COLUMNS = "id,name,species,breed,photo_path,tutor_id";

export function listPetsOfTutor(
  establishmentId: string,
  tutorId: string,
): Promise<Result<PetBrief[]>> {
  return run<PetBrief[]>(async () => {
    const { data, error } = await supabase
      .from("pets")
      .select(PET_BRIEF_COLUMNS)
      .eq("establishment_id", establishmentId)
      .eq("tutor_id", tutorId)
      .order("name", { ascending: true })
      .limit(200);
    if (error) return fail(error);
    return ok((data ?? []) as unknown as PetBrief[]);
  });
}

export function listPets(
  establishmentId: string,
  search: string,
  species: SpeciesFilter,
  offset: number,
  limit: number,
): Promise<Result<PetListItem[]>> {
  return run<PetListItem[]>(async () => {
    const clean = sanitizeSearch(search);
    let orFilter: string | null = null;
    if (clean.length >= 2) {
      // Busca por nome do pet OU nome do tutor (ids dos tutores achados, até 100).
      const found = await supabase
        .from("tutors")
        .select("id")
        .eq("establishment_id", establishmentId)
        .ilike("name", `%${clean}%`)
        .limit(100);
      if (found.error) return fail(found.error);
      const ids = ((found.data ?? []) as unknown as { id: string }[]).map((r) => r.id);
      orFilter = `name.ilike."%${clean}%"`;
      if (ids.length > 0) orFilter += `,tutor_id.in.(${ids.join(",")})`;
    }

    let query = supabase
      .from("pets")
      .select(PET_BRIEF_COLUMNS)
      .eq("establishment_id", establishmentId);
    if (species !== "all") query = query.eq("species", species);
    if (orFilter) query = query.or(orFilter);
    const { data, error } = await query
      .order("name", { ascending: true })
      .order("id", { ascending: true })
      .range(offset, offset + limit - 1);
    if (error) return fail(error);
    const pets = (data ?? []) as unknown as PetBrief[];

    const tutorsById = new Map<string, TutorBrief>();
    const tutorIds = Array.from(new Set(pets.map((p) => p.tutor_id)));
    if (tutorIds.length > 0) {
      const tutorRes = await supabase
        .from("tutors")
        .select("id,name,phone")
        .eq("establishment_id", establishmentId)
        .in("id", tutorIds);
      if (!tutorRes.error) {
        for (const t of (tutorRes.data ?? []) as unknown as TutorBrief[]) {
          tutorsById.set(t.id, t);
        }
      }
    }
    return ok(pets.map((p) => ({ ...p, tutor: tutorsById.get(p.tutor_id) ?? null })));
  });
}

export function getPet(establishmentId: string, id: string): Promise<Result<PetRow | null>> {
  return run<PetRow | null>(async () => {
    const { data, error } = await supabase
      .from("pets")
      .select("*")
      .eq("establishment_id", establishmentId)
      .eq("id", id)
      .maybeSingle();
    if (error) return fail(error);
    return ok((data ?? null) as unknown as PetRow | null);
  });
}

export function createPet(
  establishmentId: string,
  tutorId: string,
  values: PetFormValues,
): Promise<Result<PetRow>> {
  return run<PetRow>(async () => {
    const { data, error } = await supabase
      .from("pets")
      .insert({
        establishment_id: establishmentId,
        tutor_id: tutorId,
        name: values.name,
        species: values.species as PetSpecies,
        breed: values.breed,
        size: values.size,
        birth_date: values.birth_date,
      })
      .select("*")
      .single();
    if (error) return fail(error);
    return ok(data as unknown as PetRow);
  });
}

/** Não envia tutor_id: o tutor de um pet não pode ser trocado. */
export function updatePet(
  establishmentId: string,
  id: string,
  values: PetFormValues,
): Promise<Result<PetRow | null>> {
  return run<PetRow | null>(async () => {
    const { data, error } = await supabase
      .from("pets")
      .update({
        name: values.name,
        species: values.species,
        breed: values.breed,
        size: values.size,
        birth_date: values.birth_date,
      })
      .eq("establishment_id", establishmentId)
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) return fail(error);
    return ok((data ?? null) as unknown as PetRow | null);
  });
}

export function setPetPhotoPath(
  establishmentId: string,
  id: string,
  photoPath: string | null,
): Promise<Result<PetRow | null>> {
  return run<PetRow | null>(async () => {
    const { data, error } = await supabase
      .from("pets")
      .update({ photo_path: photoPath })
      .eq("establishment_id", establishmentId)
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) return fail(error);
    return ok((data ?? null) as unknown as PetRow | null);
  });
}

// ---------- Observações privadas ----------

export function getPrivateNote(
  establishmentId: string,
  petId: string,
): Promise<Result<string | null>> {
  return run<string | null>(async () => {
    const { data, error } = await supabase
      .from("pet_private_notes")
      .select("note")
      .eq("establishment_id", establishmentId)
      .eq("pet_id", petId)
      .maybeSingle();
    if (error) return fail(error);
    const row = (data ?? null) as unknown as { note: string } | null;
    return ok(row ? row.note : null);
  });
}

/** No máximo 1 registro por pet. Para "apagar", grave texto vazio. */
export function savePrivateNote(
  establishmentId: string,
  petId: string,
  note: string,
): Promise<Result<null>> {
  return run<null>(async () => {
    const { error } = await supabase
      .from("pet_private_notes")
      .upsert(
        { establishment_id: establishmentId, pet_id: petId, note },
        { onConflict: "pet_id" },
      );
    if (error) return fail(error);
    return ok(null);
  });
}

// ---------- Histórico (somente leitura) ----------

function asObject(value: unknown): Record<string, unknown> | null {
  if (Array.isArray(value)) return asObject(value[0]);
  if (value !== null && typeof value === "object") return value as Record<string, unknown>;
  return null;
}

function asString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function asNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function parseAppointment(raw: unknown): AppointmentHistoryItem | null {
  const row = asObject(raw);
  if (!row) return null;
  const id = asString(row.id);
  const startsAt = asString(row.starts_at);
  const status = asString(row.status);
  if (!id || !startsAt || !status) return null;
  const pet = asObject(row.pet);
  const service = asObject(row.service);
  return {
    id,
    startsAt,
    endsAt: asString(row.ends_at),
    status: status as AppointmentStatus,
    depositStatus: (asString(row.deposit_status) ?? "not_required") as DepositStatus,
    petName: pet ? asString(pet.name) : null,
    serviceName: service ? asString(service.name) : null,
    servicePriceCents: service ? asNumber(service.price_cents) : null,
  };
}

export function listAppointments(
  establishmentId: string,
  filter: HistoryFilter,
  offset: number,
  limit: number,
): Promise<Result<AppointmentHistoryItem[]>> {
  return run<AppointmentHistoryItem[]>(async () => {
    const column = filter.kind === "pet" ? "pet_id" : "tutor_id";
    const { data, error } = await supabase
      .from("appointments")
      .select(
        "id,starts_at,ends_at,status,deposit_status,pet:pets(id,name),service:services(id,name,price_cents)",
      )
      .eq("establishment_id", establishmentId)
      .eq(column, filter.id)
      .order("starts_at", { ascending: false })
      .order("id", { ascending: true })
      .range(offset, offset + limit - 1);
    if (error) return fail(error);
    const rows = (data ?? []) as unknown as unknown[];
    const items: AppointmentHistoryItem[] = [];
    for (const raw of rows) {
      const item = parseAppointment(raw);
      if (item) items.push(item);
    }
    return ok(items);
  });
}

export function getPetCompletedSummary(
  establishmentId: string,
  petId: string,
): Promise<Result<CompletedSummary>> {
  return run<CompletedSummary>(async () => {
    const [countRes, lastRes] = await Promise.all([
      supabase
        .from("appointments")
        .select("id", { count: "exact", head: true })
        .eq("establishment_id", establishmentId)
        .eq("pet_id", petId)
        .eq("status", "completed"),
      supabase
        .from("appointments")
        .select("starts_at")
        .eq("establishment_id", establishmentId)
        .eq("pet_id", petId)
        .eq("status", "completed")
        .order("starts_at", { ascending: false })
        .limit(1),
    ]);
    if (countRes.error) return fail(countRes.error);
    if (lastRes.error) return fail(lastRes.error);
    const lastRows = (lastRes.data ?? []) as unknown as { starts_at: string }[];
    return ok({
      count: countRes.count ?? 0,
      lastStartsAt: lastRows.length > 0 ? lastRows[0].starts_at : null,
    });
  });
}

// ---------- Storage (bucket privado "pet-photos") ----------

const PHOTO_BUCKET = "pet-photos";
const SIGNED_URL_SECONDS = 3600;

/** Caminho obrigatório: {establishment_id}/{pet_id}/photo-<timestamp>.<ext> */
export function uploadPetPhoto(
  establishmentId: string,
  petId: string,
  blob: Blob,
  ext: "webp" | "jpg",
): Promise<Result<string>> {
  return run<string>(async () => {
    const path = `${establishmentId}/${petId}/photo-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from(PHOTO_BUCKET).upload(path, blob, {
      contentType: blob.type,
      cacheControl: "3600",
      upsert: false,
    });
    if (error) return fail(error);
    return ok(path);
  });
}

/** Apaga arquivos; qualquer falha é ignorada em silêncio. */
export async function removePhoto(path: string): Promise<void> {
  try {
    await supabase.storage.from(PHOTO_BUCKET).remove([path]);
  } catch {
    // ignorado de propósito
  }
}

/** URLs assinadas em lote. Falha devolve mapa vazio (a tela mostra iniciais). */
export async function getSignedUrls(paths: string[]): Promise<Map<string, string>> {
  const urls = new Map<string, string>();
  if (paths.length === 0) return urls;
  try {
    const { data, error } = await supabase.storage
      .from(PHOTO_BUCKET)
      .createSignedUrls(paths, SIGNED_URL_SECONDS);
    if (error || !data) return urls;
    for (const item of data) {
      if (!item.error && item.path && item.signedUrl) {
        urls.set(item.path, item.signedUrl);
      }
    }
  } catch {
    // mapa vazio
  }
  return urls;
}
