# Página pública de agendamento (`/agendar/:slug`)

Pasta: `src/features/public-booking/`. Rota pública, sem login. A conta principal liga em `App.tsx`:
`<Route path="/agendar/:slug" element={<PublicBookingPage />} />` (import de `./features/public-booking`).

## Fluxo
Vitrine (capa, logo, contatos, galeria, horários, serviços) → botão fixo "Agendar" (ou toque num serviço, que pula para o passo 2) →
1. Serviço → 2. Dia e horário → 3. Seus dados e do pet → 4. Revisão e envio → Confirmação.
Se `accepting_bookings = false`: só vitrine, com aviso no topo e sem fluxo.

## RPCs chamadas (sempre `supabase.rpc`, nada de leitura direta de tabelas)
- `get_public_establishment(p_slug)`: nulo = "Página não encontrada".
- `get_available_slots(p_slug, p_service_id, p_date)`: a cada troca de dia/serviço.
- `create_public_appointment(...)`: no envio. Erros tratados: `slot_unavailable`, `min_notice`, `too_far`, `bookings_closed`, `invalid_input`; qualquer outro vira erro de rede (dados e chave mantidos).

## Idempotência
Uma chave UUID por tentativa, guardada em `useRef`. Reutilizada se serviço, horário e dados forem os mesmos; nova se algo mudar ou após sucesso. Botão desabilitado e trava síncrona durante o envio.

## Cores do pet shop
`primary_color` e `secondary_color` (`#RRGGBB`; senão `#168A68` e `#48B995`) viram variáveis CSS inline **só no contêiner da página**: `--brand`, `--brand-secondary`, `--on-brand` (branco ou escuro, o de maior contraste), `--brand-soft`. `--brand-text` é a cor para textos e links: a própria cor se tiver contraste >= 4.5:1 com o fundo (claro ou escuro), senão é clareada/escurecida só para o texto. O botão mantém a cor escolhida.

## Fuso
Todo horário é formatado com `Intl.DateTimeFormat` e `timeZone` do pet shop, nunca o do aparelho. "Hoje" e os dias da faixa são calculados no calendário do pet shop; `p_date` é essa data. Horários agrupados por hora local do pet shop (manhã < 12h, tarde < 18h, noite). A observação "Horários no fuso do pet shop (cidade)" aparece quando o deslocamento UTC do aparelho difere do do pet shop.

## Pendências
- TODO antes do lançamento: proteger o envio com Turnstile e limite de requisições (comentário no ponto do envio).
- Sem cancelar/reagendar pelo tutor neste MVP.
