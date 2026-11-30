# Assistente de configuração (`/configuracao`)

Código em `src/features/onboarding`. Importe de `../onboarding` (`index.ts`).

## Como funciona
- Ao abrir, a página lê do banco o pet shop, serviços, categorias, horários e fotos (não confia no cache do `useAuth`) e retoma da etapa em `onboarding_step`. Se `onboarding_completed_at` já existe, redireciona para `/painel`.
- Salvamento automático: textos com debounce de 1,5 s, seletores e cores em ~0,3 a 0,6 s, e tudo é gravado ao tocar em Continuar/Voltar/Pular. Uma fila (`useSaveQueue`) roda uma gravação por vez; a última mudança vence. Valores inválidos nunca vão ao banco (ficam só na tela).
- `refreshEstablishment()` só é chamado ao concluir (para o painel enxergar o estado novo). Não é chamado a cada gravação, para não desmontar a tela.
- Serviços, categorias e fotos gravam na hora em que o usuário confirma a ação. Exemplos só são gravados depois de marcar e tocar em "Adicionar marcados".

## O que cada etapa grava
| Etapa | Onde |
|---|---|
| 1 Dados | `establishments`: name, description, phone, email, address, timezone |
| 2 Visual | `establishments`: logo_url, cover_url, primary_color, secondary_color; arquivos no bucket `establishment-media` |
| 3 Serviços | `service_categories`, `services` |
| 4 Horários | `business_hours` (substituição: apaga e insere; se o insert falhar, tenta restaurar o último estado salvo e mantém o estado local para nova tentativa) |
| 5 Regras | `establishments`: booking_capacity, min_notice_hours, max_advance_days, slot_interval_minutes, allow_tutor_cancel, tutor_cancel_deadline_hours |
| 6 Endereço | `establishments.slug` (só quando disponível; erro de unicidade vira "Já está em uso") |
| 7 Fotos | `establishment_photos` (photo_url, caption, sort_order); arquivos no bucket |
| 8 Publicar | `is_published = true` e `onboarding_completed_at`; "Concluir sem publicar" grava só `onboarding_completed_at` |

Controle do assistente: `onboarding_step` (etapa atual) e `onboarding_data` = `{ completed: number[], skipped: number[] }` (etapas confirmadas e puladas).

Publicar exige: nome válido, 1+ serviço ativo, 1+ horário salvo e slug salvo e válido.

## O que o painel pode reaproveitar
- `SlugField` (+ `validateSlugFormat`, `suggestSlug`, `RESERVED_SLUGS`): verificação com `is_slug_available`, debounce e proteção contra resposta antiga.
- `prepareImage` / `uploadMedia` / `removeMediaByUrl` / `ImagePicker`: redimensionar (logo 512 px, capa e fotos 1600 px), comprimir (webp, ou jpeg), enviar e apagar o antigo.
- `parseReaisToCents`, `centsToInput`, `formatCents`: reais ↔ centavos sem ponto flutuante.
- `PublicPagePreview`: prévia a partir de `PreviewData`.
- `buildPublicPageUrl` / `PUBLIC_PAGE_HOST_PATH` (em `constants.ts`): base do endereço público, num único lugar.
- `DEFAULT_PRIMARY_COLOR`, `DEFAULT_SECONDARY_COLOR`, `readableTextColor`.

## Observações
- As únicas cores hexadecimais estão em `constants.ts` (padrões e paletas da página pública do pet shop).
- Fuso: lista curta (Brasília, Manaus, Cuiabá, Acre, Fernando de Noronha); um valor diferente já salvo no banco é mantido como opção.
