// Avisos rápidos (somem em 4s). Coloque <ToastProvider> uma vez na raiz do app e use o hook onde precisar:
// const toast = useToast();  toast.show({ message: "Agendamento salvo", tone: "success" });
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { cx } from "./cx";
import { Icon } from "./Icon";
import type { IconName } from "./Icon";
import { IconButton } from "./IconButton";

export type ToastTone = "info" | "success" | "warning" | "danger";

export interface ToastOptions {
  message: string;
  tone?: ToastTone;
  /** Tempo em ms até fechar sozinho. Padrão: 4000. Use 0 para não fechar sozinho. */
  duration?: number;
}

export interface ToastApi {
  show: (options: ToastOptions) => number;
  dismiss: (id: number) => void;
}

interface ToastData {
  id: number;
  message: string;
  tone: ToastTone;
}

const ToastContext = createContext<ToastApi | null>(null);

const toneBorder: Record<ToastTone, string> = {
  info: "border-line",
  success: "border-brand",
  warning: "border-[var(--warning)]",
  danger: "border-[var(--danger)]",
};

const toneIconColor: Record<ToastTone, string> = {
  info: "text-brand",
  success: "text-brand",
  warning: "text-[var(--warning)]",
  danger: "text-[var(--danger)]",
};

const toneIcon: Record<ToastTone, IconName> = {
  info: "info",
  success: "check",
  warning: "alert",
  danger: "alert",
};

function ToastView({ toast, onClose }: { toast: ToastData; onClose: () => void }) {
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <div
      className={cx(
        "pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-xl border bg-card py-1 pl-4 pr-1 text-ink shadow-lg",
        "transition duration-200 motion-reduce:transition-none",
        toneBorder[toast.tone],
        entered ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0",
      )}
    >
      <Icon name={toneIcon[toast.tone]} className={toneIconColor[toast.tone]} />
      <p className="min-w-0 flex-1 py-2 text-sm">{toast.message}</p>
      <IconButton icon="close" aria-label="Fechar aviso" variant="ghost" onClick={onClose} />
    </div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastData[]>([]);
  const nextId = useRef(1);
  const timers = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer !== undefined) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  const show = useCallback(
    ({ message, tone = "info", duration = 4000 }: ToastOptions) => {
      const id = nextId.current++;
      setToasts((current) => [...current, { id, message, tone }].slice(-3));
      if (duration > 0) {
        timers.current.set(
          id,
          setTimeout(() => dismiss(id), duration),
        );
      }
      return id;
    },
    [dismiss],
  );

  useEffect(() => {
    const map = timers.current;
    return () => {
      map.forEach((timer) => clearTimeout(timer));
      map.clear();
    };
  }, []);

  const api = useMemo<ToastApi>(() => ({ show, dismiss }), [show, dismiss]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex flex-col items-center gap-2 px-3 pb-3 pt-[calc(env(safe-area-inset-top)+0.75rem)]"
      >
        {toasts.map((toast) => (
          <ToastView key={toast.id} toast={toast} onClose={() => dismiss(toast.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const context = useContext(ToastContext);
  if (context) return context;
  // Fora do ToastProvider: não derruba a tela, só avisa no console.
  return {
    show: () => {
      console.warn("useToast: falta envolver o app com <ToastProvider>.");
      return 0;
    },
    dismiss: () => undefined,
  };
}
