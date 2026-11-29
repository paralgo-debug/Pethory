// Logo da Pethory. Exemplo: <Logo variant="full" height={32} /> ou <Logo variant="icon" height={40} />
// Troca sozinha entre as versões clara e escura (classe "dark" no <html>).
import { cx } from "./cx";

export interface LogoProps {
  variant?: "full" | "icon";
  className?: string;
  /** Altura em pixels. Padrão: 32. */
  height?: number;
}

export function Logo({ variant = "full", className, height = 32 }: LogoProps) {
  if (variant === "icon") {
    const src = height <= 32 ? "/icon-64.png" : "/icon-192.png";
    return <img src={src} alt="Pethory" width={height} height={height} className={cx("shrink-0", className)} />;
  }
  const style = { height, width: "auto" };
  return (
    <>
      <img
        src="/logo-horizontal.png"
        alt="Pethory"
        style={style}
        className={cx("block max-w-full dark:hidden", className)}
      />
      <img
        src="/logo-horizontal-dark.png"
        alt="Pethory"
        style={style}
        className={cx("hidden max-w-full dark:block", className)}
      />
    </>
  );
}
