/* Settings: resizes and compresses an image on the device (canvas, EXIF-aware) before upload. */

export type SettingsPreparedImage = {
  blob: Blob;
  contentType: "image/webp" | "image/jpeg";
  ext: "webp" | "jpg";
};
/** "longest" limits the longest side (logo, photos); "width" limits only the width (cover). */
export type SettingsResizeMode = "longest" | "width";

export const SETTINGS_MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const MAX_INPUT_BYTES = 25 * 1024 * 1024;
const ALLOWED_INPUT = ["image/jpeg", "image/png", "image/webp"];

let webpSupport: boolean | null = null;
function supportsWebp(): boolean {
  if (webpSupport === null) {
    try {
      const c = document.createElement("canvas");
      c.width = 1;
      c.height = 1;
      webpSupport = c.toDataURL("image/webp").startsWith("data:image/webp");
    } catch {
      webpSupport = false;
    }
  }
  return webpSupport;
}

type Decoded = { source: CanvasImageSource; width: number; height: number; close: () => void };

async function decode(file: File): Promise<Decoded> {
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
    } catch {
      try {
        const bmp = await createImageBitmap(file);
        return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
      } catch {
        /* falls back to <img> below */
      }
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("decode"));
      img.src = url;
    });
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => undefined };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), type, quality));
}

function targetSize(w: number, h: number, max: number, mode: SettingsResizeMode, scale: number) {
  const ratio = mode === "width" ? Math.min(1, max / w) : Math.min(1, max / Math.max(w, h));
  const r = ratio * scale;
  return { width: Math.max(1, Math.round(w * r)), height: Math.max(1, Math.round(h * r)) };
}

export async function settingsPrepareImage(
  file: File,
  maxPixels: number,
  mode: SettingsResizeMode,
): Promise<SettingsPreparedImage> {
  if (!ALLOWED_INPUT.includes(file.type)) {
    throw new Error("Esse tipo de arquivo não é aceito. Escolha uma imagem JPG, PNG ou WebP.");
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error("A imagem é muito grande. Escolha uma imagem de até 25 MB.");
  }
  let decoded: Decoded;
  try {
    decoded = await decode(file);
  } catch {
    throw new Error("Não foi possível abrir essa imagem. Tente outra imagem JPG, PNG ou WebP.");
  }
  try {
    const useWebp = supportsWebp();
    const contentType = useWebp ? "image/webp" : "image/jpeg";
    const ext = useWebp ? "webp" : "jpg";
    const attempts: { quality: number; scale: number }[] = [
      { quality: 0.85, scale: 1 },
      { quality: 0.7, scale: 1 },
      { quality: 0.6, scale: 0.75 },
      { quality: 0.5, scale: 0.5 },
    ];
    for (const a of attempts) {
      const { width, height } = targetSize(decoded.width, decoded.height, maxPixels, mode, a.scale);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("canvas");
      if (!useWebp) {
        // JPEG has no transparency: paint a white background first.
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, width, height);
      }
      ctx.drawImage(decoded.source, 0, 0, width, height);
      const blob = await toBlob(canvas, contentType, a.quality);
      if (blob && blob.size > 0 && blob.size < SETTINGS_MAX_UPLOAD_BYTES) {
        return { blob, contentType, ext };
      }
    }
    throw new Error("A imagem ficou grande demais mesmo depois de reduzida. Escolha uma imagem menor.");
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("A imagem")) throw err;
    throw new Error("Não foi possível preparar essa imagem. Tente outra imagem.");
  } finally {
    decoded.close();
  }
}
