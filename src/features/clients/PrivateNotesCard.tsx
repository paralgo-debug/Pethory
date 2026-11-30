// Observações internas do pet (tabela pet_private_notes, só o dono lê e grava).
// Nunca registra o conteúdo no console. Para "apagar", grava texto vazio.
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Card, CardHeader, InlineAlert, Skeleton, TextArea, useToast } from "../../components";
import { getPrivateNote, savePrivateNote } from "./api";
import { NOTES_MAX_LENGTH } from "./validation";

type Props = {
  establishmentId: string;
  petId: string;
  onDirtyChange?: (dirty: boolean) => void;
};

type Phase = "loading" | "ready" | "error";

export function PrivateNotesCard({ establishmentId, petId, onDirtyChange }: Props) {
  const toast = useToast();
  const [phase, setPhase] = useState<Phase>("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saved, setSaved] = useState("");
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const requestRef = useRef(0);
  const busyRef = useRef(false);

  const load = useCallback(async () => {
    const id = ++requestRef.current;
    setPhase("loading");
    setLoadError(null);
    const res = await getPrivateNote(establishmentId, petId);
    if (id !== requestRef.current) return;
    if (!res.ok) {
      setLoadError(res.error);
      setPhase("error");
      return;
    }
    const note = res.data ?? "";
    setSaved(note);
    setText(note);
    setPhase("ready");
  }, [establishmentId, petId]);

  useEffect(() => {
    void load();
    return () => {
      requestRef.current += 1;
    };
  }, [load]);

  const dirty = phase === "ready" && text.trim() !== saved;

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  async function save() {
    if (busyRef.current || !dirty) return;
    busyRef.current = true;
    setSaving(true);
    setSaveError(null);
    const value = text.trim().slice(0, NOTES_MAX_LENGTH);
    const res = await savePrivateNote(establishmentId, petId, value);
    busyRef.current = false;
    setSaving(false);
    if (!res.ok) {
      setSaveError(res.error);
      return;
    }
    setSaved(value);
    setText(value);
    toast.show({ message: "Observações salvas", tone: "success" });
  }

  return (
    <Card padding="md">
      <CardHeader title="Observações internas" />
      <p className="mb-3 text-sm text-muted">
        Só você vê estas anotações. Elas não aparecem para o tutor nem para outros pet shops.
      </p>

      {phase === "loading" ? (
        <div aria-hidden="true">
          <Skeleton className="h-24 w-full" />
        </div>
      ) : phase === "error" ? (
        <InlineAlert
          tone="danger"
          title="Não foi possível carregar as observações"
          action={
            <Button variant="secondary" onClick={() => void load()}>
              Tentar de novo
            </Button>
          }
        >
          {loadError}
        </InlineAlert>
      ) : (
        <div className="flex flex-col gap-3">
          <TextArea
            label="Anotações"
            rows={5}
            value={text}
            maxLength={NOTES_MAX_LENGTH}
            disabled={saving}
            hint={`${text.length}/${NOTES_MAX_LENGTH} caracteres`}
            onChange={(e) => setText(e.target.value)}
          />
          <div aria-live="polite">
            {saveError ? (
              <InlineAlert tone="danger" title="Observações não salvas">
                {saveError}
              </InlineAlert>
            ) : null}
          </div>
          <div className="flex flex-col sm:flex-row">
            <Button
              variant="secondary"
              loading={saving}
              disabled={saving || !dirty}
              onClick={() => void save()}
            >
              Salvar observações
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
