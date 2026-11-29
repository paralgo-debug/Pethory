// Botão de alternar tema claro/escuro. Exemplo: <ThemeToggle /> ou <ThemeToggle showLabel />
import { Button } from "./Button";
import { cx } from "./cx";
import { Icon } from "./Icon";
import { IconButton } from "./IconButton";
import { useTheme } from "./useTheme";

export interface ThemeToggleProps {
  className?: string;
  /** Mostra o texto ("Modo escuro"/"Modo claro") ao lado do ícone. */
  showLabel?: boolean;
}

export function ThemeToggle({ className, showLabel = false }: ThemeToggleProps) {
  const { isDark, toggle } = useTheme();
  const label = isDark ? "Modo claro" : "Modo escuro";
  const iconName = isDark ? "sun" : "moon";

  if (showLabel) {
    return (
      <Button variant="ghost" onClick={toggle} leftIcon={<Icon name={iconName} />} className={cx(className)}>
        {label}
      </Button>
    );
  }
  return <IconButton icon={iconName} aria-label={label} title={label} onClick={toggle} className={className} />;
}
