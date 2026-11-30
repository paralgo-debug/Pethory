/* Settings: shows a public page link with "Copiar link" and "Abrir" (new tab). */
import { Button, buttonClasses, Icon, useToast } from "../../components";

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* tries the fallback below */
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export function SettingsLinkActions({ url }: { url: string }) {
  const toast = useToast();
  const copy = async () => {
    const ok = await copyText(url);
    toast.show(
      ok
        ? { message: "Link copiado", tone: "success" }
        : { message: "Não foi possível copiar. Selecione o link e copie manualmente.", tone: "warning" },
    );
  };
  return (
    <div className="flex flex-col gap-3">
      <p className="break-all rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink">{url}</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button type="button" variant="secondary" size="md" leftIcon={<Icon name="copy" size={18} />} onClick={() => void copy()}>
          Copiar link
        </Button>
        <a
          className={buttonClasses({ variant: "secondary", size: "md" })}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Icon name="external-link" size={18} />
          <span className="ml-2">Abrir</span>
        </a>
      </div>
    </div>
  );
}
