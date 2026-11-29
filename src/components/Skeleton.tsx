// Bloco de carregamento. Defina o tamanho com className. Exemplo: <Skeleton className="h-4 w-40" />
import { cx } from "./cx";

export interface SkeletonProps {
  className?: string;
  /** "rect" (cantos arredondados) ou "circle" (para avatares). */
  shape?: "rect" | "circle";
}

export function Skeleton({ className, shape = "rect" }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cx(
        "animate-pulse motion-reduce:animate-none bg-[color-mix(in_srgb,var(--ink)_12%,transparent)]",
        shape === "circle" ? "rounded-full" : "rounded-lg",
        className,
      )}
    />
  );
}
