// Link com a aparência de botão (usa o Link do react-router-dom).
// Exemplo: <ButtonLink to="/painel" variant="secondary">Abrir painel</ButtonLink>
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { LinkProps } from "react-router-dom";
import { buttonClasses } from "./Button";
import type { ButtonStyleProps } from "./Button";

export interface ButtonLinkProps extends LinkProps, ButtonStyleProps {
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

export function ButtonLink({ variant, size, fullWidth, className, leftIcon, rightIcon, children, ...rest }: ButtonLinkProps) {
  return (
    <Link className={buttonClasses({ variant, size, fullWidth, className })} {...rest}>
      {leftIcon}
      {children}
      {rightIcon}
    </Link>
  );
}
