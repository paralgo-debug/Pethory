/* Settings: upload and removal of images in the "establishment-media" bucket. */
import { supabase } from "../../lib/supabase";
import type { SettingsPreparedImage } from "./settingsImageCompress";

const BUCKET = "establishment-media";
const MARKER = `/${BUCKET}/`;

function safeName(prefix: string, ext: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}.${ext}`;
}

/** Uploads to {establishmentId}/{prefix}-<timestamp>.<ext> and returns the public URL. */
export async function settingsUploadMedia(
  establishmentId: string,
  prefix: "logo" | "cover" | "photo",
  image: SettingsPreparedImage,
): Promise<{ url: string | null; error: string | null }> {
  const path = `${establishmentId}/${safeName(prefix, image.ext)}`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, image.blob, { contentType: image.contentType, upsert: false });
  if (error) {
    const msg = (error as { message?: string }).message ?? "";
    if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) {
      return { url: null, error: "Sem conexão. Confira a internet e tente de novo." };
    }
    return { url: null, error: "Não foi possível enviar a imagem. Tente de novo ou escolha outra imagem." };
  }
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  return { url: data.publicUrl, error: null };
}

/** Object path = part of the public URL after "/establishment-media/" (without query string). */
export function settingsMediaPathFromUrl(url: string): string | null {
  const i = url.indexOf(MARKER);
  if (i < 0) return null;
  const raw = url.slice(i + MARKER.length).split("?")[0].split("#")[0];
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/** Best effort: never throws. Only removes files inside the shop's own folder. */
export async function settingsRemoveMediaByUrl(establishmentId: string, url: string | null | undefined): Promise<void> {
  if (!url) return;
  const path = settingsMediaPathFromUrl(url);
  if (!path || !path.startsWith(`${establishmentId}/`)) return;
  try {
    await supabase.storage.from(BUCKET).remove([path]);
  } catch {
    /* ignored on purpose */
  }
}
