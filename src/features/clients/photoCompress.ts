// Redimensiona e comprime a foto no aparelho (canvas) antes do envio.
// Lado maior até 1024 px, saída WebP (JPEG se o navegador não gerar WebP), menos de 2 MB.

export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const MAX_SIDE = 1024;
const MAX_BYTES = 2 * 1024 * 1024;
const MAX_INPUT_BYTES = 25 * 1024 * 1024;
const QUALITIES = [0.85, 0.7, 0.55];

const MSG_FORMAT = "Formato não aceito. Use JPG, PNG ou WebP.";
const MSG_TOO_LARGE = "A foto é muito grande. Escolha outra ou tire uma com menos resolução.";
const MSG_PREPARE = "Não foi possível preparar a foto. Tente outra imagem.";

export type CompressResult =
  | { ok: true; blob: Blob; ext: "webp" | "jpg" }
  | { ok: false; message: string };

type Decoded = {
  source: CanvasImageSource;
  width: number;
  height: number;
  release: () => void;
};

async function decode(file: File): Promise<Decoded | null> {
  if (typeof createImageBitmap === "function") {
    try {
      // "from-image" aplica a orientação EXIF (foto de celular em pé).
      const options = { imageOrientation: "from-image" } as unknown as ImageBitmapOptions;
      const bitmap = await createImageBitmap(file, options);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        release: () => bitmap.close(),
      };
    } catch {
      // cai no <img>, que nos navegadores atuais também respeita o EXIF
    }
  }
  return new Promise<Decoded | null>((resolve) => {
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
      resolve(null);
    };
    img.src = url;
  });
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise<Blob | null>((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), type, quality);
    } catch {
      resolve(null);
    }
  });
}

async function encode(
  canvas: HTMLCanvasElement,
  type: "image/webp" | "image/jpeg",
  ext: "webp" | "jpg",
): Promise<{ blob: Blob; ext: "webp" | "jpg" } | "unsupported" | "too-large"> {
  for (const quality of QUALITIES) {
    const blob = await toBlob(canvas, type, quality);
    if (!blob || blob.type !== type) return "unsupported";
    if (blob.size < MAX_BYTES) return { blob, ext };
  }
  return "too-large";
}

export async function compressImage(file: File): Promise<CompressResult> {
  if (file.type !== "" && !ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    return { ok: false, message: MSG_FORMAT };
  }
  if (file.size > MAX_INPUT_BYTES) {
    return { ok: false, message: MSG_TOO_LARGE };
  }

  const decoded = await decode(file);
  if (!decoded || decoded.width < 1 || decoded.height < 1) {
    return { ok: false, message: MSG_FORMAT };
  }

  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(decoded.width, decoded.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(decoded.width * scale));
    canvas.height = Math.max(1, Math.round(decoded.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return { ok: false, message: MSG_PREPARE };
    // Fundo branco: PNG com transparência não vira preto no JPEG.
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(decoded.source, 0, 0, canvas.width, canvas.height);

    let result = await encode(canvas, "image/webp", "webp");
    if (result === "unsupported") {
      result = await encode(canvas, "image/jpeg", "jpg");
    }
    if (result === "too-large") return { ok: false, message: MSG_TOO_LARGE };
    if (result === "unsupported") return { ok: false, message: MSG_PREPARE };
    return { ok: true, blob: result.blob, ext: result.ext };
  } catch {
    return { ok: false, message: MSG_PREPARE };
  } finally {
    decoded.release();
  }
}
