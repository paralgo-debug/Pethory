# Banco de dados da Pethory (MVP)

Supabase (Postgres). O frontend usa só a chave pública: **toda a segurança está em RLS e funções**.

## Ordem de execução (SQL Editor, um arquivo por vez)
1. `supabase/migrations/001_core_schema.sql`
2. `supabase/migrations/002_security_rls.sql`
3. `supabase/migrations/003_booking_functions.sql`
4. `supabase/migrations/004_storage.sql`
5. `supabase/migrations/005_adjustments.sql` (ajustes de LGPD, pet/tutor e fuso)
6. `supabase/seed/001_test_plan.sql` (plano de TESTE)
7. `supabase/seed/002_isolation_tests.sql` (opcional; nada fica gravado; mostra PASSOU/FALHOU, 10 testes)

Todos podem ser rodados mais de uma vez.

## Tabelas
`superadmins`, `establishments`, `plans`, `subscriptions`, `service_categories`, `services`,
`business_hours`, `establishment_photos`, `tutors`, `pets`, `pet_private_notes`, `appointments`,
`whatsapp_messages`, `admin_notifications`. Todas com RLS. Sem DELETE em establishments, subscriptions,
tutors, pets, appointments, whatsapp_messages, pet_private_notes e admin_notifications.
Tipos: `src/lib/database.types.ts`.

## RPCs
| Função | Quem chama | Retorno |
|---|---|---|
| `is_slug_available(p_slug)` | logado | boolean |
| `get_public_establishment(p_slug)` | anon/logado | jsonb (`PublicEstablishment`) ou null |
| `get_available_slots(p_slug, p_service_id, p_date)` | anon/logado | linhas `slot_start`, `slot_end` |
| `create_public_appointment(...11 args)` | anon/logado | `{appointment_id, status, starts_at, ends_at}` |
| `request_subscription_cancellation(p_reason)` | logado | void |
| `is_superadmin()`, `owns_establishment(est_id)` | logado | boolean |

`establishment_accepts_bookings(est_id)` é interna (não chamável pelo cliente).

```ts
const { data: shop } = await supabase.rpc('get_public_establishment', { p_slug: 'meu-petshop' });
const { data: slots } = await supabase.rpc('get_available_slots',
  { p_slug: 'meu-petshop', p_service_id: serviceId, p_date: '2026-12-10' });
const { data, error } = await supabase.rpc('create_public_appointment', {
  p_slug: 'meu-petshop', p_service_id: serviceId, p_starts_at: slots[0].slot_start,
  p_tutor_name: 'Maria', p_tutor_phone: '(27) 99999-0000', p_tutor_email: null,
  p_pet_name: 'Rex', p_pet_species: 'dog', p_pet_breed: null,
  p_customer_notes: null, p_idempotency_key: crypto.randomUUID() });
await supabase.rpc('request_subscription_cancellation', { p_reason: 'Motivo opcional' });
```
Use uma `p_idempotency_key` por tentativa de envio; reenviar a mesma devolve o mesmo agendamento.

## Valores de status
- establishments.status: `active`, `suspended`, `cancelled`
- subscriptions.status: `active`, `pending_payment`, `past_due`, `suspended`, `cancelled`
- subscriptions.billing_cycle: `monthly`, `quarterly`, `semiannual`, `annual`
- appointments.status: `pending`, `confirmed`, `completed`, `cancelled`, `no_show`, `reschedule_proposed`
- appointments.source: `public`, `manual`; deposit_status: `not_required`, `requested`, `received`, `refunded`; cancelled_by: `shop`, `tutor`
- whatsapp_messages.status: `prepared`, `opened`, `sent_confirmed`
- whatsapp_messages.type: `confirmation`, `deposit_request`, `reminder_3d`, `reminder_1d`, `cancellation`, `reschedule`, `custom`
- pets.species: `dog`, `cat`, `other`; pets.size: `small`, `medium`, `large`

## Códigos de erro (`error.message`)
`invalid_input`, `bookings_closed`, `slot_unavailable` (também vem do trigger ao gravar agendamento),
`min_notice`, `too_far`, `not_authenticated`, `subscription_not_found`, `invalid_timezone`, `forbidden_field...`
(não-superadmin tentou alterar status/owner do pet shop).

## Regras importantes
- Agendamento ativo = `pending`, `confirmed`, `reschedule_proposed`; ocupa capacidade (`booking_capacity`).
- Tutor/pet/serviço do agendamento sempre do mesmo pet shop (FK composta).
- `tutors.phone` é normalizado para dígitos por trigger (8 a 15 dígitos).
- Storage: `establishment-media` (público) e `pet-photos` (privado), 2 MB, jpeg/png/webp; caminho começa por `{establishment_id}/`.
- Sem assinatura = aceita agendamentos (modo desenvolvimento; REVER antes do lançamento).
- Superadmin: ver comentário em `supabase/seed/001_test_plan.sql`.

## Mudanças da migração 005
- O fuso é configurável por pet shop; o padrão é America/Sao_Paulo e só aceita nomes de fuso válidos (erro `invalid_timezone`).
- O superadmin NÃO lê tutors, pets, appointments nem whatsapp_messages (LGPD). Continua lendo establishments, subscriptions, plans e admin_notifications.
- Um agendamento só aceita pet que pertence ao `tutor_id` do próprio agendamento (erro de chave estrangeira `appointments_pet_fk`). Efeito: não dá para trocar o `tutor_id` de um pet que já tem agendamentos.
