# Contrato Base da Pethory

Regras mínimas para as contas trabalharem em paralelo sem conflito.
Mudanças neste arquivo só pela conta principal.

## 1. Padrões

- Código em inglês, interface em português (pt-BR).
- Banco: tabelas e colunas em `snake_case`, no plural (`appointments`).
- TypeScript: variáveis em `camelCase`, componentes em `PascalCase`, arquivos de componente em `PascalCase.tsx`, demais arquivos em `camelCase.ts`.
- IDs: `uuid`. Datas: `timestamptz` (UTC). Dinheiro: inteiro em centavos (`price_cents`).
- Toda tabela de dados do pet shop tem `establishment_id` e RLS ativa.
- Nunca colocar chave secret, service_role ou senha no repositório.
- Dados de teste sempre fictícios e identificados como teste.

## 2. Tabelas (nomes fixos)

Detalhes de colunas podem ser ajustados pela conta de banco, avisando a principal.

| Tabela | Finalidade |
|---|---|
| `superadmins` | `user_id` do dono da Pethory. Não editável pelo site. |
| `establishments` | Pet shop: `owner_user_id`, `name`, `slug` (único), `description`, `address`, `phone`, `email`, `logo_url`, `cover_url`, `primary_color`, `status`, `settings` (jsonb), `created_at` |
| `plans` | Plano da Pethory (preços base por ciclo, em centavos) |
| `subscriptions` | `establishment_id`, `plan_id`, `billing_cycle` (monthly, quarterly, semiannual, annual), `price_cents` (congelado na contratação), `status`, `current_period_end`, `grace_days`, `cancel_reason` |
| `service_categories` | Categorias de serviço do pet shop |
| `services` | `category_id`, `name`, `description`, `duration_minutes`, `price_cents`, `requires_deposit`, `active` |
| `business_hours` | `weekday`, `opens_at`, `closes_at` |
| `tutors` | Tutores: `establishment_id`, `user_id` (nulo se sem conta), `name`, `phone`, `email` |
| `pets` | `establishment_id`, `tutor_id`, `name`, `species`, `breed`, `photo_url` |
| `pet_private_notes` | Observações internas do pet shop (nunca visíveis ao tutor) |
| `appointments` | `tutor_id`, `pet_id`, `service_id`, `starts_at`, `ends_at`, `status`, `deposit_status`, `idempotency_key` |
| `whatsapp_messages` | `appointment_id`, `type`, `body`, `status` (prepared, opened, sent_confirmed) |
| `admin_notifications` | Notificações do superadmin: `establishment_id`, `type`, `title`, `read_at`, `created_at` |

Status de agendamento: `pending`, `confirmed`, `completed`, `cancelled`, `no_show`, `reschedule_proposed`.
Status de assinatura: `active`, `pending_payment`, `past_due`, `suspended`, `cancelled`.

## 3. Rotas

| Rota | Área |
|---|---|
| `/` | Página institucional |
| `/entrar`, `/cadastrar`, `/recuperar-senha` | Autenticação |
| `/configuracao` | Assistente de configuração inicial |
| `/painel/*` | Painel do pet shop |
| `/agendar/:slug` | Página pública de agendamento |
| `/superadmin/*` | Painel superadmin |

## 4. Donos das pastas

Uma conta só edita a própria pasta. Arquivos compartilhados só pela conta principal.

| Pasta | Responsável |
|---|---|
| `supabase/migrations`, `supabase/seed` | Aux. 1 (banco) |
| `src/components`, `src/styles` | Aux. 2 (design system) |
| `src/features/auth`, `src/features/institutional` | Aux. 3 |
| `src/features/onboarding` | Aux. 4 (assistente e personalização) |
| `src/features/public-booking` | Aux. 5 |
| `src/features/dashboard` | Aux. 6 (painel) |
| `src/features/whatsapp` | Aux. 7 |
| `src/lib`, `src/App.tsx`, `src/main.tsx`, `docs`, arquivos de raiz | Conta principal |

## 5. Tema (tokens)

Classes Tailwind: `bg-surface`, `bg-card`, `text-ink`, `text-muted`, `border-line`, `bg-brand`, `text-brand`, `bg-brand-soft`.
Fontes: Sora (títulos, `font-display`) e Inter (texto, `font-sans`). Modo escuro pela classe `dark`.
**Os valores de cor atuais são provisórios** e serão trocados pela paleta oficial em `src/styles/index.css`.

## 6. Conexão com o banco

Importar sempre de `src/lib/supabase.ts`, com caminho relativo (ex.: `import { supabase } from "../../lib/supabase"`). Não usar aliases como `@/`.
Não criar outro cliente.
