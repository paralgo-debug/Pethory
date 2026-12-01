# Painel — Configurações › Taxi Dog

Seção "Taxi Dog" em `/painel/configuracoes?secao=taxi`, logo depois de "Regras de agendamento".

## O que lê e grava
- Lê `taxi_settings` com `select('*')...maybeSingle()` filtrando pelo `establishment_id` do pet shop. Sem linha = desativado, com valores padrão.
- Grava com `upsert(payload, { onConflict: 'establishment_id' })` e `.select('*').single()`; a primeira gravação cria a linha. Campos enviados: `enabled`, `pricing_mode`, `single_price_cents`, `accepted_sizes`, `price_*_cents`, `size_descriptions`. Preços e descrições dos dois modos são sempre guardados (trocar de modo não apaga nada).
- Dinheiro: o dono digita reais ("19,99", "1.234,50", "R$ 15"); a conversão para centavos usa só inteiros. Teto: R$ 9.999,99 por preço.

## Validação (igual ao banco)
- Com `enabled = true`: pelo menos 1 porte; em `single`, preço único; em `by_size`, preço de cada porte aceito.
- Sempre: preço digitado precisa ser válido e até R$ 9.999,99 (zero é aceito); descrição com até 80 caracteres.
- Com `enabled = false`, campos vazios não bloqueiam; texto de preço inválido continua bloqueando.
- Erro do banco → "Não foi possível salvar. Confira os dados e tente de novo.", sem perder o que foi digitado.

## Como foi registrada
- `settingsSections.ts`: chave `taxi`, ícone `home`, posição após `regras`, e `settingsSetTaxiSummary()` (resumo "Desativado" / "Ativo: N portes").
- `SettingsPage.tsx`: `case "taxi"` no seletor e busca do resumo ao abrir a página. A seção avisa a página (`onTaxiChanged`) ao carregar e ao salvar, para o cartão da lista atualizar.
- Arquivos novos: `TaxiSettingsSection.tsx`, `taxiSettingsApi.ts`, `taxiSettingsLogic.ts`, `TaxiPreview.tsx`, `TaxiPricingModePicker.tsx`.
