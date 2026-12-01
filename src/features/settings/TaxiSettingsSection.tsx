/* Settings section: Taxi Dog (on/off, accepted sizes, descriptions, pricing). Explicit save, same pattern as SettingsRulesSection. */
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  Button,
  Card,
  CardHeader,
  Checkbox,
  InlineAlert,
  SectionTitle,
  Skeleton,
  Switch,
  TextField,
  useToast,
} from "../../components";
import type { TaxiSettingsRow, TaxiSize } from "../../lib/database.types";
import type { SettingsSectionProps } from "./settingsSections";
import { SettingsSaveBar } from "./SettingsSaveBar";
import { useSettingsDirty } from "./settingsUseDirty";
import { taxiSettingsFetch, taxiSettingsSave } from "./taxiSettingsApi";
import {
  TAXI_DESCRIPTION_MAX,
  TAXI_SIZES,
  TAXI_SIZE_LABELS,
  taxiFormSignature,
  taxiFormToPayload,
  taxiHasErrors,
  taxiIsDirty,
  taxiResolvePreview,
  taxiRowToForm,
  taxiValidate,
  type TaxiForm,
} from "./taxiSettingsLogic";
import { TaxiPreview } from "./TaxiPreview";
import { TaxiPricingModePicker } from "./TaxiPricingModePicker";

export type TaxiSettingsSectionProps = SettingsSectionProps & {
  /** Called after the row is loaded or saved, so the settings list can show its summary. */
  onTaxiChanged?: (row: TaxiSettingsRow | null) => void;
};

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; row: TaxiSettingsRow | null };

const PLACEHOLDERS: Record<TaxiSize, string> = {
  small: "Ex.: até 10 kg",
  medium: "Ex.: de 10 a 25 kg",
  large: "Ex.: de 25 a 40 kg",
  giant: "Ex.: acima de 40 kg",
};

export function TaxiSettingsSection({ shop, onDirtyChange, onTaxiChanged }: TaxiSettingsSectionProps) {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const loadId = useRef(0);
  const changedRef = useRef(onTaxiChanged);
  changedRef.current = onTaxiChanged;
  const shopId = shop.id;

  const load = useCallback(async (id: string) => {
    const requestId = ++loadId.current;
    setState({ status: "loading" });
    const res = await taxiSettingsFetch(id);
    if (requestId !== loadId.current) return; // an older answer never overwrites a newer one
    if (res.error !== null) {
      setState({ status: "error", message: res.error });
      return;
    }
    setState({ status: "ready", row: res.data });
    changedRef.current?.(res.data);
  }, []);

  useEffect(() => {
    void load(shopId);
    return () => {
      loadId.current += 1;
    };
  }, [shopId, load]);

  if (state.status === "loading") {
    return (
      <Card>
        <CardHeader title="Taxi Dog" subtitle="Busca e entrega do pet, como adicional do agendamento." />
        <div className="mt-4 flex flex-col gap-3">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      </Card>
    );
  }

  if (state.status === "error") {
    return (
      <Card>
        <CardHeader title="Taxi Dog" subtitle="Busca e entrega do pet, como adicional do agendamento." />
        <div className="mt-4">
          <InlineAlert
            tone="danger"
            title="Não foi possível carregar"
            action={
              <Button type="button" variant="secondary" size="md" onClick={() => void load(shopId)}>
                Tentar de novo
              </Button>
            }
          >
            {state.message}
          </InlineAlert>
        </div>
      </Card>
    );
  }

  return (
    <TaxiSettingsForm
      shopId={shopId}
      initial={state.row}
      onDirtyChange={onDirtyChange}
      onSaved={(row) => changedRef.current?.(row)}
    />
  );
}

type FormProps = {
  shopId: string;
  initial: TaxiSettingsRow | null;
  onDirtyChange: (dirty: boolean) => void;
  onSaved: (row: TaxiSettingsRow) => void;
};

function TaxiSettingsForm({ shopId, initial, onDirtyChange, onSaved }: FormProps) {
  const toast = useToast();
  const [base, setBase] = useState<TaxiSettingsRow | null>(initial);
  const [form, setForm] = useState<TaxiForm>(() => taxiRowToForm(initial));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savingRef = useRef(false);

  const errors = taxiValidate(form);
  const invalid = taxiHasErrors(errors);
  const baseForm = taxiRowToForm(base);
  const dirty = taxiIsDirty(form, baseForm);
  useSettingsDirty(dirty, onDirtyChange);

  const patch = (p: Partial<TaxiForm>) => setForm((f) => ({ ...f, ...p }));
  const setAccepted = (size: TaxiSize, value: boolean) =>
    setForm((f) => ({ ...f, accepted: { ...f.accepted, [size]: value } }));
  const setDescription = (size: TaxiSize, value: string) =>
    setForm((f) => ({ ...f, descriptions: { ...f.descriptions, [size]: value } }));
  const setSizePrice = (size: TaxiSize, value: string) =>
    setForm((f) => ({ ...f, sizePrices: { ...f.sizePrices, [size]: value } }));

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!dirty || invalid || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);
    const submitted = form;
    const res = await taxiSettingsSave(taxiFormToPayload(submitted, shopId));
    savingRef.current = false;
    setSaving(false);
    if (res.error !== null) {
      setError(res.error); // keeps everything the owner typed
      return;
    }
    setBase(res.data);
    // Only rewrite the fields if the owner did not keep typing while saving.
    setForm((current) =>
      taxiFormSignature(current) === taxiFormSignature(submitted) ? taxiRowToForm(res.data) : current,
    );
    onSaved(res.data);
    toast.show({ message: "Taxi Dog salvo", tone: "success" });
  };

  const acceptedSizes = TAXI_SIZES.filter((s) => form.accepted[s]);
  const preview = taxiResolvePreview(form);

  return (
    <Card>
      <CardHeader title="Taxi Dog" subtitle="Busca e entrega do pet, como adicional do agendamento." />
      <form onSubmit={(e) => void onSubmit(e)} noValidate className="mt-4 flex flex-col gap-5">
        <Switch
          label="Oferecer Taxi Dog"
          hint="O Taxi Dog aparece como opção para o tutor na hora de agendar. Desativar não apaga suas configurações."
          checked={form.enabled}
          onChange={(v) => patch({ enabled: v })}
        />

        {!form.enabled ? (
          <p className="text-sm text-muted">Desligado: você já pode preparar as opções abaixo antes de ligar.</p>
        ) : null}

        <div className={form.enabled ? "flex flex-col gap-5" : "flex flex-col gap-5 opacity-60"}>
          <section className="flex flex-col gap-3" aria-label="Portes aceitos">
            <SectionTitle as="h3">Portes aceitos</SectionTitle>
            <p className="text-sm text-muted">
              Descrições de portes não aceitos ficam guardadas, mas o tutor só vê as dos portes aceitos.
            </p>
            {errors.sizes ? (
              <p role="alert" className="text-sm" style={{ color: "var(--danger)" }}>
                {errors.sizes}
              </p>
            ) : null}
            <div className="flex flex-col gap-4">
              {TAXI_SIZES.map((s) => (
                <div key={s} className="flex flex-col gap-2 border-t border-line pt-4 first:border-t-0 first:pt-0">
                  <Checkbox
                    label={TAXI_SIZE_LABELS[s]}
                    checked={form.accepted[s]}
                    onChange={(e) => setAccepted(s, e.target.checked)}
                  />
                  <TextField
                    label="Descrição (opcional)"
                    aria-label={`Descrição (opcional) do porte ${TAXI_SIZE_LABELS[s].toLowerCase()}`}
                    hint="O tutor lê isto ao escolher o porte do pet."
                    placeholder={PLACEHOLDERS[s]}
                    value={form.descriptions[s]}
                    error={errors.descriptions[s]}
                    autoComplete="off"
                    onChange={(e) => setDescription(s, e.target.value)}
                  />
                  <p className="text-right text-xs text-muted">
                    {Array.from(form.descriptions[s].trim()).length}/{TAXI_DESCRIPTION_MAX}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="flex flex-col gap-3" aria-label="Preço">
            <SectionTitle as="h3">Preço</SectionTitle>
            <TaxiPricingModePicker value={form.pricingMode} onChange={(m) => patch({ pricingMode: m })} />
            {form.pricingMode === "single" ? (
              <TextField
                label="Preço único (R$)"
                placeholder="Ex.: 15,00"
                inputMode="decimal"
                autoComplete="off"
                maxLength={14}
                value={form.singlePrice}
                error={errors.singlePrice}
                onChange={(e) => patch({ singlePrice: e.target.value })}
              />
            ) : acceptedSizes.length === 0 ? (
              <p className="text-sm text-muted">Marque os portes aceitos para definir o preço de cada um.</p>
            ) : (
              <div className="flex flex-col gap-4">
                {acceptedSizes.map((s) => (
                  <TextField
                    key={s}
                    label={`Preço ${TAXI_SIZE_LABELS[s].toLowerCase()} (R$)`}
                    placeholder="Ex.: 15,00"
                    inputMode="decimal"
                    autoComplete="off"
                    maxLength={14}
                    value={form.sizePrices[s]}
                    error={errors.sizePrices[s]}
                    onChange={(e) => setSizePrice(s, e.target.value)}
                  />
                ))}
              </div>
            )}
            <p className="text-sm text-muted">O valor cobre busca e entrega.</p>
          </section>

          <TaxiPreview items={preview} />
        </div>

        <InlineAlert tone="info">
          O pagamento do Taxi Dog é combinado diretamente com o tutor, pelo WhatsApp. A Pethory não recebe esse valor.
        </InlineAlert>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-muted">
          <li>Mudar preços vale para novos agendamentos; os já feitos mantêm o valor de quando foram pedidos.</li>
          <li>Ao pedir Taxi Dog, o tutor informa o endereço para buscar e deixar o pet.</li>
        </ul>

        <SettingsSaveBar
          dirty={dirty}
          saving={saving}
          invalid={invalid}
          error={error}
          onDiscard={() => {
            setForm(taxiRowToForm(base));
            setError(null);
          }}
        />
      </form>
    </Card>
  );
}

export default TaxiSettingsSection;
