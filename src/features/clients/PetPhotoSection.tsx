// Foto do pet: enviar/trocar/remover. Bucket privado, URL assinada, compressão no aparelho.
// Ao trocar: sobe a nova, atualiza photo_path e só então tenta apagar a antiga (falha ignorada).
import { useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { Button, Card, ConfirmDialog, Icon, InlineAlert, useToast } from "../../components";
import type { PetRow } from "../../lib/database.types";
import { removePhoto, setPetPhotoPath, uploadPetPhoto } from "./api";
import { useSignedUrls } from "./hooks";
import { ACCEPTED_IMAGE_TYPES, compressImage } from "./photoCompress";

type Props = {
  establishmentId: string;
  pet: PetRow;
  onPetChange: (pet: PetRow) => void;
};

type Phase = "idle" | "processing" | "uploading" | "removing";

const SEND_ERROR = "Não foi possível enviar. Tente de novo.";

export function PetPhotoSection({ establishmentId, pet, onPetChange }: Props) {
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const busyRef = useRef(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  const urls = useSignedUrls([pet.photo_path]);
  const photoUrl = pet.photo_path ? (urls.get(pet.photo_path) ?? null) : null;
  const busy = phase !== "idle";

  const statusText =
    phase === "processing"
      ? "Preparando a foto..."
      : phase === "uploading"
        ? "Enviando..."
        : phase === "removing"
          ? "Removendo a foto..."
          : "";

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || busyRef.current) return;
    busyRef.current = true;
    setError(null);
    setPhase("processing");
    try {
      const compressed = await compressImage(file);
      if (!compressed.ok) {
        setError(compressed.message);
        return;
      }
      setPhase("uploading");
      const uploaded = await uploadPetPhoto(
        establishmentId,
        pet.id,
        compressed.blob,
        compressed.ext,
      );
      if (!uploaded.ok) {
        setError(SEND_ERROR);
        return;
      }
      const updated = await setPetPhotoPath(establishmentId, pet.id, uploaded.data);
      if (!updated.ok || !updated.data) {
        await removePhoto(uploaded.data);
        setError(SEND_ERROR);
        return;
      }
      const oldPath = pet.photo_path;
      onPetChange(updated.data);
      toast.show({ message: "Foto salva", tone: "success" });
      if (oldPath) await removePhoto(oldPath);
    } finally {
      busyRef.current = false;
      setPhase("idle");
    }
  }

  async function handleRemove() {
    if (busyRef.current || !pet.photo_path) return;
    busyRef.current = true;
    setError(null);
    setPhase("removing");
    try {
      const oldPath = pet.photo_path;
      const updated = await setPetPhotoPath(establishmentId, pet.id, null);
      if (!updated.ok || !updated.data) {
        setError("Não foi possível remover a foto. Tente de novo.");
        return;
      }
      onPetChange(updated.data);
      toast.show({ message: "Foto removida", tone: "success" });
      await removePhoto(oldPath);
    } finally {
      busyRef.current = false;
      setPhase("idle");
      setConfirmOpen(false);
    }
  }

  return (
    <Card padding="md">
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
        {photoUrl && failedUrl !== photoUrl ? (
          <img
            src={photoUrl}
            alt={`Foto de ${pet.name}`}
            className="h-40 w-40 shrink-0 rounded-2xl object-cover"
            onError={() => setFailedUrl(photoUrl)}
          />
        ) : (
          <div
            role="img"
            aria-label={`${pet.name} ainda não tem foto`}
            className="flex h-40 w-40 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand"
          >
            <Icon name="paw" size={48} />
          </div>
        )}

        <div className="flex w-full min-w-0 flex-col gap-3">
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPTED_IMAGE_TYPES.join(",")}
            className="hidden"
            tabIndex={-1}
            onChange={(e) => void handleFile(e)}
          />
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              variant="secondary"
              leftIcon={<Icon name="upload" size={18} />}
              disabled={busy}
              onClick={() => inputRef.current?.click()}
            >
              {pet.photo_path ? "Trocar foto" : "Enviar foto"}
            </Button>
            {pet.photo_path ? (
              <Button variant="ghost" disabled={busy} onClick={() => setConfirmOpen(true)}>
                Remover foto
              </Button>
            ) : null}
          </div>
          <p className="text-sm text-muted">
            Use JPG, PNG ou WebP. A foto é reduzida no seu aparelho antes de ser enviada.
          </p>
          <div aria-live="polite">
            {statusText ? <p className="text-sm text-ink">{statusText}</p> : null}
            {error ? (
              <InlineAlert tone="danger" title="Foto não enviada">
                {error}
              </InlineAlert>
            ) : null}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Remover a foto?"
        message="A foto será apagada. Você pode enviar outra depois."
        confirmLabel="Remover foto"
        cancelLabel="Cancelar"
        tone="danger"
        loading={phase === "removing"}
        onConfirm={() => void handleRemove()}
        onCancel={() => setConfirmOpen(false)}
      />
    </Card>
  );
}
