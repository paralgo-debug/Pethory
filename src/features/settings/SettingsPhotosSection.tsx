/* Settings section 3: up to 6 shop photos (add, caption, reorder, remove). Saved only with "Salvar alterações". */
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Button, Card, CardHeader, EmptyState, Icon, InlineAlert, Skeleton, TextField, useToast } from "../../components";
import {
  settingsDeletePhoto,
  settingsFetchPhotos,
  settingsInsertPhoto,
  settingsUpdatePhoto,
} from "./settingsApi";
import { settingsNewKey } from "./settingsHoursLogic";
import { settingsPrepareImage } from "./settingsImageCompress";
import {
  SETTINGS_CAPTION_MAX,
  SETTINGS_MAX_PHOTOS,
  settingsMovePhoto,
  settingsPhotosDirty,
  type SettingsPhotoItem,
  type SettingsSavedPhoto,
} from "./settingsPhotosLogic";
import type { SettingsSectionProps } from "./settingsSections";
import { SettingsSaveBar } from "./SettingsSaveBar";
import { settingsRemoveMediaByUrl, settingsUploadMedia } from "./settingsStorage";
import { useSettingsDirty } from "./settingsUseDirty";

const toItems = (rows: SettingsSavedPhoto[]): SettingsPhotoItem[] =>
  rows.map((r) => ({ key: settingsNewKey(), id: r.id, url: r.photo_url, caption: r.caption ?? "" }));

const nullable = (s: string): string | null => (s.trim() === "" ? null : s.trim());

export function SettingsPhotosSection({ shop, onDirtyChange }: SettingsSectionProps) {
  const toast = useToast();
  const [saved, setSaved] = useState<SettingsSavedPhoto[] | null>(null);
  const [items, setItems] = useState<SettingsPhotoItem[]>([]);
  const [removed, setRemoved] = useState<SettingsPhotoItem[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pickMessage, setPickMessage] = useState<string | null>(null);
  const [busyPick, setBusyPick] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const savingRef = useRef(false);
  const loadId = useRef(0);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const load = useCallback(async () => {
    const id = ++loadId.current;
    setLoadError(null);
    const res = await settingsFetchPhotos(shop.id);
    if (id !== loadId.current) return;
    if (res.error !== null) {
      setLoadError(res.error);
      return;
    }
    setSaved(res.data);
    setItems(toItems(res.data));
    setRemoved([]);
  }, [shop.id]);

  useEffect(() => {
    void load();
    return () => {
      loadId.current += 1;
    };
  }, [load]);

  // Frees preview URLs of photos that were never saved.
  useEffect(
    () => () => {
      for (const it of itemsRef.current) if (it.previewUrl) URL.revokeObjectURL(it.previewUrl);
    },
    [],
  );

  const dirty = saved !== null && settingsPhotosDirty(items, removed, saved);
  useSettingsDirty(dirty, onDirtyChange);

  const onPick = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;
    setPickMessage(null);
    setBusyPick(true);
    const room = SETTINGS_MAX_PHOTOS - items.length;
    const messages: string[] = [];
    if (files.length > room) messages.push(`Só cabem mais ${room} foto(s). As demais foram ignoradas.`);
    const added: SettingsPhotoItem[] = [];
    for (const file of files.slice(0, Math.max(room, 0))) {
      try {
        const prepared = await settingsPrepareImage(file, 1600, "longest");
        added.push({ key: settingsNewKey(), url: "", caption: "", prepared, previewUrl: URL.createObjectURL(prepared.blob) });
      } catch (err) {
        messages.push(err instanceof Error ? err.message : "Não foi possível preparar uma imagem.");
      }
    }
    if (added.length > 0) setItems((list) => [...list, ...added].slice(0, SETTINGS_MAX_PHOTOS));
    setPickMessage(messages.length > 0 ? messages.join(" ") : null);
    setBusyPick(false);
  };

  const removeItem = (index: number) => {
    const it = items[index];
    if (!it) return;
    if (it.previewUrl) URL.revokeObjectURL(it.previewUrl);
    if (it.id) setRemoved((r) => [...r, it]);
    setItems((list) => list.filter((_, i) => i !== index));
  };

  const discard = () => {
    for (const it of items) if (it.previewUrl) URL.revokeObjectURL(it.previewUrl);
    if (saved) setItems(toItems(saved));
    setRemoved([]);
    setError(null);
    setPickMessage(null);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!dirty || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);

    // Work copies: progress is kept if something fails halfway, so a retry never duplicates photos.
    const work: SettingsPhotoItem[] = items.map((it) => ({ ...it }));
    const pendingRemoval: SettingsPhotoItem[] = [...removed];
    let failure: string | null = null;

    // 1) new photos: upload + insert
    for (let i = 0; i < work.length && !failure; i += 1) {
      const it = work[i];
      if (it.id || !it.prepared) continue;
      const up = await settingsUploadMedia(shop.id, "photo", it.prepared);
      if (up.error !== null || up.url === null) {
        failure = up.error ?? "Não foi possível enviar a foto.";
        break;
      }
      const ins = await settingsInsertPhoto(shop.id, up.url, nullable(it.caption), i);
      if (ins.error !== null) {
        await settingsRemoveMediaByUrl(shop.id, up.url);
        failure = ins.error;
        break;
      }
      if (it.previewUrl) URL.revokeObjectURL(it.previewUrl);
      work[i] = { key: it.key, id: ins.data, url: up.url, caption: it.caption };
    }
    // 2) existing photos: caption and consistent sort_order (0..n-1)
    if (!failure) {
      for (let i = 0; i < work.length && !failure; i += 1) {
        const it = work[i];
        const old = saved?.find((s) => s.id === it.id);
        if (!it.id || !old) continue;
        const sameCaption = (old.caption ?? "") === (nullable(it.caption) ?? "");
        if (sameCaption && old.sort_order === i) continue;
        failure = await settingsUpdatePhoto(shop.id, it.id, nullable(it.caption), i);
      }
    }
    // 3) removed photos last (a failure leaves an extra photo, never a missing one)
    if (!failure) {
      while (pendingRemoval.length > 0 && !failure) {
        const it = pendingRemoval[0];
        failure = it.id ? await settingsDeletePhoto(shop.id, it.id) : null;
        if (!failure) {
          await settingsRemoveMediaByUrl(shop.id, it.url);
          pendingRemoval.shift();
        }
      }
    }

    const fresh = await settingsFetchPhotos(shop.id);
    savingRef.current = false;
    setSaving(false);
    if (fresh.error === null) setSaved(fresh.data);
    if (failure) {
      setItems(work);
      setRemoved(pendingRemoval);
      setError(`${failure} O que já foi salvo foi mantido; confira a lista e tente de novo.`);
      return;
    }
    if (fresh.error === null) setItems(toItems(fresh.data));
    else setItems(work);
    setRemoved([]);
    setPickMessage(null);
    toast.show({ message: "Fotos salvas", tone: "success" });
  };

  if (loadError) {
    return (
      <Card>
        <InlineAlert tone="danger" title="Não foi possível carregar as fotos" action={<Button type="button" variant="secondary" size="md" onClick={() => void load()}>Tentar de novo</Button>}>
          {loadError}
        </InlineAlert>
      </Card>
    );
  }
  if (saved === null) {
    return (
      <Card>
        <Skeleton className="h-6 w-40" />
        <Skeleton className="mt-4 h-40 w-full" />
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader title="Fotos" subtitle={`Mostre sua loja na página pública. Até ${SETTINGS_MAX_PHOTOS} fotos.`} />
      <form onSubmit={(e) => void onSubmit(e)} noValidate className="mt-4 flex flex-col gap-4">
        {items.length === 0 ? (
          <EmptyState title="Nenhuma foto ainda" description="Adicione fotos da fachada, do atendimento ou dos pets." />
        ) : (
          <ul className="flex flex-col gap-4">
            {items.map((it, index) => (
              <li key={it.key} className="flex flex-col gap-3 rounded-xl border border-line p-3">
                <div className="aspect-[4/3] w-full overflow-hidden rounded-lg bg-surface">
                  <img
                    src={it.previewUrl ?? it.url}
                    alt={it.caption.trim() || `Foto ${index + 1} do pet shop`}
                    className="h-full w-full object-cover"
                  />
                </div>
                <TextField
                  label={`Legenda da foto ${index + 1} (opcional)`}
                  value={it.caption}
                  maxLength={SETTINGS_CAPTION_MAX}
                  hint={`${it.caption.length}/${SETTINGS_CAPTION_MAX}`}
                  onChange={(e) => {
                    const v = e.target.value;
                    setItems((list) => list.map((x, i) => (i === index ? { ...x, caption: v } : x)));
                  }}
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    disabled={index === 0 || saving}
                    aria-label={`Subir a foto ${index + 1}`}
                    onClick={() => setItems((l) => settingsMovePhoto(l, index, -1))}
                  >
                    Subir
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    disabled={index === items.length - 1 || saving}
                    aria-label={`Descer a foto ${index + 1}`}
                    onClick={() => setItems((l) => settingsMovePhoto(l, index, 1))}
                  >
                    Descer
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="md"
                    disabled={saving}
                    aria-label={`Remover a foto ${index + 1}`}
                    onClick={() => removeItem(index)}
                  >
                    Remover
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-col gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => void onPick(e)}
          />
          <div>
            <Button
              type="button"
              variant="secondary"
              size="md"
              loading={busyPick}
              disabled={items.length >= SETTINGS_MAX_PHOTOS || saving}
              leftIcon={<Icon name="plus" size={18} />}
              onClick={() => inputRef.current?.click()}
            >
              Adicionar fotos
            </Button>
          </div>
          <p className="text-sm text-muted">
            {items.length} de {SETTINGS_MAX_PHOTOS} fotos. As fotos são reduzidas no seu aparelho antes de enviar.
          </p>
          <div aria-live="polite">{pickMessage ? <InlineAlert tone="warning">{pickMessage}</InlineAlert> : null}</div>
        </div>
        <SettingsSaveBar dirty={dirty} saving={saving} error={error} onDiscard={discard} />
      </form>
    </Card>
  );
}

export default SettingsPhotosSection;
