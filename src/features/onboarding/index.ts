/**
 * index.ts — Pethory onboarding
 * Exportações públicas. Não renomeie sem avisar (o painel reaproveita SlugField e a lógica de imagem).
 */
export { OnboardingPage, default } from "./OnboardingPage";
export { SlugField } from "./SlugField";
export type { SlugFieldProps } from "./SlugField";
export { PublicPagePreview } from "./PublicPagePreview";
export type { PublicPagePreviewProps } from "./PublicPagePreview";
export { RESERVED_SLUGS, SLUG_MAX, SLUG_MIN, SLUG_REGEX, suggestSlug, validateSlugFormat } from "./slug";
export { centsToInput, formatCents, parseReaisToCents } from "./money";
export type { MoneyParseResult } from "./money";
export { prepareImage, pathFromPublicUrl, removeMediaByUrl, uploadMedia } from "./image";
export type { ImageKind, PreparedImage } from "./image";
export { ImagePicker } from "./ImagePicker";
export type { ImagePickerProps } from "./ImagePicker";
export {
  DEFAULT_PRIMARY_COLOR,
  DEFAULT_SECONDARY_COLOR,
  PUBLIC_PAGE_HOST_PATH,
  buildPublicPageUrl,
} from "./constants";
export { isHexColor, normalizeHex, readableTextColor } from "./color";
export type { PreviewData, PreviewService, SlugStatus } from "./types";
