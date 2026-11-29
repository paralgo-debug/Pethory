// Foto ou iniciais. Exemplo: <Avatar name="Thor" src={pet.photoUrl} size="lg" shape="rounded" />
// Se a imagem faltar ou falhar ao carregar, mostra as iniciais do "name".
import { useState } from "react";
import { cx } from "./cx";

export type AvatarSize = "sm" | "md" | "lg";

const sizeClasses: Record<AvatarSize, string> = {
  sm: "h-8 w-8 text-xs",
  md: "h-11 w-11 text-sm",
  lg: "h-16 w-16 text-lg",
};

export interface AvatarProps {
  /** Nome (usado nas iniciais e como texto alternativo). */
  name: string;
  src?: string | null;
  size?: AvatarSize;
  /** "circle" para pessoas, "rounded" para fotos de pets. */
  shape?: "circle" | "rounded";
  className?: string;
}

function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words[0];
  if (!first) return "?";
  const last = words.length > 1 ? words[words.length - 1] : undefined;
  const letters = (first.charAt(0) + (last ? last.charAt(0) : "")).toUpperCase();
  return letters;
}

export function Avatar({ name, src, size = "md", shape = "circle", className }: AvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = Boolean(src) && failedSrc !== src;
  const base = cx(
    "inline-flex shrink-0 items-center justify-center overflow-hidden border border-line bg-brand-soft font-display font-semibold text-ink",
    sizeClasses[size],
    shape === "circle" ? "rounded-full" : "rounded-xl",
    className,
  );

  if (showImage && src) {
    return (
      <span className={base}>
        <img src={src} alt={name} className="h-full w-full object-cover" onError={() => setFailedSrc(src)} />
      </span>
    );
  }
  return (
    <span role="img" aria-label={name} className={base}>
      {initialsOf(name)}
    </span>
  );
}
