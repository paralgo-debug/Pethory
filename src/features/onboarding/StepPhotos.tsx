/**
 * StepPhotos.tsx — Pethory onboarding (etapa 7)
 * Até 6 fotos com legenda opcional, subir/descer e remover. Grava em establishment_photos.
 */
import { useState } from "react";
import type { ChangeEvent } from "react";
import { Button, Card, InlineAlert, TextField, useToast } from "../../components";
import {
  NETWORK_ERROR_MESSAGE,
  deletePhoto,
  insertPhoto,
  updatePhotoCaption,
  updatePhotoOrder,
} from "./api";
import { AUTOSAVE_DELAY_MS, MAX_PHOTOS } from "./constants";
import { ImagePicker } from "./ImagePicker";
import { prepareImage, removeMediaByUrl, uploadMedia } from "./image";
import type { SaveTask } from "./useSaveQueue";
import type { EstablishmentPhotoRow } from "./types";

export interface StepPhotosProps {
  estId: string;
  photos: EstablishmentPhotoRow[];
  setPhotos: (updater: (prev: EstablishmentPhotoRow[]) => EstablishmentPhotoRow[]) => void;
  queueSave: (key: string, task: SaveTask, delayMs?: number) => void;
}

export function StepPhotos({ estId, photos, setPhotos, queueSave }: StepPhotosProps) {
  const toast = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);

  const addPhoto = async (file: File): Promise<void> => {
    if (photos.length >= MAX_PHOTOS) throw new Error(`Você já tem ${MAX_PHOTOS} fotos. Remova uma para adicionar outra.`);
    const prepared = await prepareImage(file, "photo");
    const url = await uploadMedia(estId, "photo", prepared);
    const sort = photos.reduce((m, p) => Math.max(m, p.sort_order), -1) + 1;
    const { data, error } = await insertPhoto(estId, url, sort);
    if (error || !data) {
      void removeMediaByUrl(url);
      throw new Error(NETWORK_ERROR_MESSAGE);
    }
    setPhotos((prev) => [...prev, data]);
  };

  const changeCaption = (photo: EstablishmentPhotoRow, value: string) => {
    setPhotos((prev) => prev.map((p) => (p.id === photo.id ? { ...p, caption: value } : p)));
    const caption = value.trim() === "" ? null : value.trim();
    queueSave(
      `caption:${photo.id}`,
      async () => {
        const { error } = await updatePhotoCaption(photo.id, caption);
        return !error;
      },
      AUTOSAVE_DELAY_MS,
    );
  };

  const remove = async (photo: EstablishmentPhotoRow) => {
    setBusyId(photo.id);
    const { error } = await deletePhoto(photo.id);
    setBusyId(null);
    if (error) {
      toast.show({ message: NETWORK_ERROR_MESSAGE, tone: "danger" });
      return;
    }
    setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
    void removeMediaByUrl(photo.photo_url);
  };

  const move = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= photos.length) return;
    const next = [...photos];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    const reordered = next.map((p, i) => ({ ...p, sort_order: i }));
    const previous = photos;
    setPhotos(() => reordered);
    const ok = await updatePhotoOrder(reordered.map((p) => ({ id: p.id, sort_order: p.sort_order })));
    if (!ok) {
      setPhotos(() => previous);
      toast.show({ message: NETWORK_ERROR_MESSAGE, tone: "danger" });
    }
  };

  const full = photos.length >= MAX_PHOTOS;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        {`Mostre seu espaço e sua equipe. Até ${MAX_PHOTOS} fotos (${photos.length} de ${MAX_PHOTOS}). Cada foto é reduzida no seu celular antes de enviar.`}
      </p>

      {photos.length > 0 && (
        <ul className="flex flex-col gap-3">
          {photos.map((p, i) => (
            <li key={p.id}>
              <Card padding="sm">
                <div className="flex flex-col gap-3">
                  <img
                    src={p.photo_url}
                    alt={p.caption ?? `Foto ${i + 1}`}
                    className="aspect-[4/3] w-full rounded-xl border border-line object-cover"
                  />
                  <TextField
                    label="Legenda"
                    value={p.caption ?? ""}
                    maxLength={120}
                    hint="Opcional."
                    onChange={(e: ChangeEvent<HTMLInputElement>) => changeCaption(p, e.target.value)}
                  />
                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      aria-label={`Subir foto ${i + 1}`}
                      disabled={i === 0}
                      onClick={() => void move(i, -1)}
                    >
                      Subir
                    </Button>
                    <Button
                      variant="secondary"
                      aria-label={`Descer foto ${i + 1}`}
                      disabled={i === photos.length - 1}
                      onClick={() => void move(i, 1)}
                    >
                      Descer
                    </Button>
                    <span className="flex-1" />
                    <Button variant="ghost" loading={busyId === p.id} onClick={() => void remove(p)}>
                      Remover
                    </Button>
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {full ? (
        <InlineAlert tone="info">Você chegou ao limite de {MAX_PHOTOS} fotos. Remova uma para adicionar outra.</InlineAlert>
      ) : (
        <ImagePicker
          label="Adicionar foto"
          shape="wide"
          value={null}
          addLabel="Escolher foto"
          onPick={addPhoto}
        />
      )}
    </div>
  );
}
