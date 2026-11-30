/**
 * image.ts — Pethory onboarding
 * Redimensiona e comprime imagens no aparelho (canvas) e envia ao bucket "establishment-media".
 */
import { supabase } from "../../lib/supabase";
import { ACCEPTED_IMAGE_TYPES, MAX_UPLOAD_BYTES, MEDIA_BUCKET } from "./constants";

export type ImageKind = "logo" | "cover" | "photo";

export interface PreparedImage {
  blob: Blob;
  ext: "webp" | "jpg";
  contentType: "image/webp" | "image/jpeg";
}

interface Decoded {
  source: CanvasImageSource;
  width: number;
  height: number;
  release: () => void;
}

function loadViaElement(file: File): Promise<Decoded> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () =>
      resolve({
        source: img,
        width: img.naturalWidth,
        height: img.naturalHeight,
        release: () => URL.revokeObjectURL(url),
      });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("decode_failed"));
    };
    img.src = url;
  });
}

async function decode(file: File): Promise<Decoded> {
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bmp, width: bmp.width, height: bmp.height, release: () => bmp.close() };
    } catch {
      // cai para o carregamento por <img>
    }
  }
  return loadViaElement(file);
}

function targetSize(kind: ImageKind, w: number, h: number): { w: number; h: number } {
  let scale = 1;
  if (kind === "logo") scale = Math.min(1, 512 / Math.max(w, h));
  else if (kind === "cover") scale = Math.min(1, 1600 / w);
  else scale = Math.min(1, 1600 / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) };
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), type, quality));
}

function draw(decoded: Decoded, w: number, h: number, whiteBackground: boolean): HTMLCanvasElement | null {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  if (whiteBackground) {
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(decoded.source, 0, 0, w, h);
  return canvas;
}

const QUALITIES = [0.85, 0.75, 0.65, 0.5];

/** Redimensiona e comprime. Lança Error com mensagem em português se não der. */
export async function prepareImage(file: File, kind: ImageKind): Promise<PreparedImage> {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    throw new Error("Use uma imagem JPG, PNG ou WebP.");
  }
  let decoded: Decoded;
  try {
    decoded = await decode(file);
  } catch {
    throw new Error("Não foi possível abrir essa imagem. Escolha outro arquivo.");
  }
  try {
    const size = targetSize(kind, decoded.width, decoded.height);
    const webpCanvas = draw(decoded, size.w, size.h, false);
    if (!webpCanvas) throw new Error("Não foi possível preparar a imagem neste aparelho.");

    let useWebp = true;
    const probe = await toBlob(webpCanvas, "image/webp", QUALITIES[0]);
    if (!probe || probe.type !== "image/webp") useWebp = false;

    const canvas = useWebp ? webpCanvas : draw(decoded, size.w, size.h, true);
    if (!canvas) throw new Error("Não foi possível preparar a imagem neste aparelho.");
    const type = useWebp ? "image/webp" : "image/jpeg";

    for (const q of QUALITIES) {
      const blob = await toBlob(canvas, type, q);
      if (blob && blob.size < MAX_UPLOAD_BYTES) {
        return useWebp
          ? { blob, ext: "webp", contentType: "image/webp" }
          : { blob, ext: "jpg", contentType: "image/jpeg" };
      }
    }
    throw new Error("A imagem continua grande demais (mais de 2 MB). Escolha uma foto menor.");
  } finally {
    decoded.release();
  }
}

function randomSuffix(): string {
  return Math.random().toString(36).slice(2, 8);
}

/** Envia ao Storage e devolve a URL pública. Nome seguro: <prefixo>-<timestamp>-<aleatório>.<ext> */
export async function uploadMedia(
  establishmentId: string,
  prefix: "logo" | "cover" | "photo",
  prepared: PreparedImage,
): Promise<string> {
  const path = `${establishmentId}/${prefix}-${Date.now()}-${randomSuffix()}.${prepared.ext}`;
  const { error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .upload(path, prepared.blob, { contentType: prepared.contentType, upsert: false });
  if (error) {
    throw new Error("Não foi possível enviar a imagem. Confira sua conexão e tente de novo.");
  }
  const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

/** Extrai o caminho dentro do bucket a partir da URL pública. */
export function pathFromPublicUrl(url: string): string | null {
  const marker = `/${MEDIA_BUCKET}/`;
  const i = url.indexOf(marker);
  if (i === -1) return null;
  const raw = url.slice(i + marker.length).split("?")[0];
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

/** Tenta apagar um arquivo antigo. Falhas são ignoradas em silêncio. */
export async function removeMediaByUrl(url: string | null): Promise<void> {
  if (!url) return;
  const path = pathFromPublicUrl(url);
  if (!path) return;
  try {
    await supabase.storage.from(MEDIA_BUCKET).remove([path]);
  } catch {
    // ignorado de propósito
  }
}
