// Pergunta de confirmação. Exemplo:
// <ConfirmDialog open={open} title="Excluir pet?" message="Essa ação não pode ser desfeita." confirmLabel="Excluir" tone="danger" onConfirm={apagar} onCancel={() => setOpen(false)} />
import type { ReactNode } from "react";
import { Button } from "./Button";
import { Modal } from "./Modal";

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message?: ReactNode;
  /** Padrão: "Confirmar". */
  confirmLabel?: string;
  /** Padrão: "Cancelar". */
  cancelLabel?: string;
  /** "danger" deixa o botão de confirmar vermelho. */
  tone?: "default" | "danger";
  /** Mostra spinner no botão de confirmar e bloqueia os botões. */
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirmar",
  cancelLabel = "Cancelar",
  tone = "default",
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button variant={tone === "danger" ? "danger" : "primary"} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {message ? <div className="text-base text-muted">{message}</div> : null}
    </Modal>
  );
}
