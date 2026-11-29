// Diálogo acessível. No celular vira "bottom sheet"; em telas maiores fica centralizado.
// Exemplo: <Modal open={open} onClose={() => setOpen(false)} title="Novo serviço" footer={<Button>Salvar</Button>}>...</Modal>
import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from "react";
import { cx } from "./cx";
import { IconButton } from "./IconButton";

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: ReactNode;
  /** Área de botões no rodapé. */
  footer?: ReactNode;
  /** Fecha ao tocar no fundo escurecido. Padrão: true. */
  closeOnBackdrop?: boolean;
  hideCloseButton?: boolean;
  className?: string;
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  closeOnBackdrop = true,
  hideCloseButton = false,
  className,
}: ModalProps) {
  const titleId = useId();
  const descId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const pressedBackdrop = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
    };
    document.addEventListener("keydown", onKeyDown);

    const frame = requestAnimationFrame(() => setEntered(true));

    return () => {
      cancelAnimationFrame(frame);
      setEntered(false);
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      previous?.focus();
    };
  }, [open]);

  if (!open) return null;

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab") return;
    const panel = panelRef.current;
    if (!panel) return;
    const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) {
      event.preventDefault();
      panel.focus();
      return;
    }
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === panel)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[color-mix(in_srgb,var(--brand-dark)_60%,transparent)] sm:items-center sm:p-4"
      onPointerDown={(event) => {
        pressedBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        // Fecha só se o toque começou e terminou no fundo (evita fechar ao arrastar texto e evita "clique fantasma").
        if (closeOnBackdrop && pressedBackdrop.current && event.target === event.currentTarget) onClose();
        pressedBackdrop.current = false;
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        className={cx(
          "flex max-h-[90dvh] w-full max-w-lg flex-col rounded-t-3xl border border-line bg-card pb-[env(safe-area-inset-bottom)] text-ink",
          "focus:outline-none sm:rounded-2xl sm:pb-0",
          "transition duration-200 motion-reduce:transition-none",
          entered ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0",
          className,
        )}
      >
        <div className="flex items-start justify-between gap-3 px-5 pb-2 pt-5">
          <div className="min-w-0">
            <h2 id={titleId} className="font-display text-lg font-semibold text-ink">
              {title}
            </h2>
            {description ? (
              <p id={descId} className="mt-1 text-base text-muted">
                {description}
              </p>
            ) : null}
          </div>
          {hideCloseButton ? null : (
            <IconButton icon="close" aria-label="Fechar" variant="ghost" onClick={onClose} className="-mr-2 -mt-2" />
          )}
        </div>
        {children ? <div className="flex-1 overflow-y-auto px-5 py-3">{children}</div> : null}
        {footer ? <div className="flex flex-col-reverse gap-2 px-5 pb-5 pt-3 sm:flex-row sm:justify-end">{footer}</div> : null}
      </div>
    </div>
  );
}
