// Cadastro de tutor. Telefone repetido (23505) mostra aviso com atalho para o tutor existente.
import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Card, PageHeader, useToast } from "../../components";
import { useAuth } from "../auth";
import { createTutor, findTutorByPhone } from "./api";
import { MissingEstablishment } from "./Notices";
import { TutorForm } from "./TutorForm";
import type { TutorFormIntent, TutorSubmitResult } from "./TutorForm";
import type { TutorFormValues } from "./types";

const EMPTY: TutorFormValues = { name: "", phone: "", email: null };

export function NewTutorPage() {
  const { establishment } = useAuth();
  if (!establishment) return <MissingEstablishment />;
  return <NewTutorView establishmentId={establishment.id} />;
}

function NewTutorView({ establishmentId }: { establishmentId: string }) {
  const navigate = useNavigate();
  const toast = useToast();

  const handleSubmit = useCallback(
    async (values: TutorFormValues, intent: TutorFormIntent): Promise<TutorSubmitResult> => {
      const res = await createTutor(establishmentId, values);
      if (!res.ok) {
        if (res.code === "23505") {
          const existing = await findTutorByPhone(establishmentId, values.phone);
          return {
            ok: false,
            message: "Já existe um tutor com este telefone.",
            phoneError: "Confira o número ou abra o tutor que já existe.",
            duplicate:
              existing.ok && existing.data
                ? { id: existing.data.id, name: existing.data.name }
                : undefined,
          };
        }
        return { ok: false, message: res.error };
      }
      toast.show({ message: "Tutor salvo", tone: "success" });
      navigate(
        intent === "save-and-pet"
          ? `/painel/pets/novo?tutor=${res.data.id}`
          : `/painel/tutores/${res.data.id}`,
      );
      return { ok: true };
    },
    [establishmentId, navigate, toast],
  );

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Novo tutor"
        onBack={() => navigate("/painel/tutores")}
        backLabel="Tutores"
      />
      <Card padding="md">
        <TutorForm
          initial={EMPTY}
          submitLabel="Salvar tutor"
          showSaveAndPet
          lockAfterSuccess
          onSubmit={handleSubmit}
        />
      </Card>
    </div>
  );
}
