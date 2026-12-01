# DATABASE_TAXI — Taxi Dog no banco (migrações 007a e 007b)

Adicional **opcional** de um agendamento (nunca serviço avulso). Pagamento fora da Pethory. O valor cobre busca e entrega.

## Tabela `taxi_settings` (1 linha por pet shop; sem linha = desativado)
`establishment_id` (PK), `enabled`, `pricing_mode` (`single` | `by_size`), `single_price_cents`, `accepted_sizes` (`small|medium|large|giant`, sem repetição), `price_small/medium/large/giant_cents`, `size_descriptions` (jsonb, ex. `{"small":"até 10 kg"}`, até 80 caracteres por porte), `created_at`, `updated_at`.
Ativado exige: pelo menos 1 porte aceito; em `single`, `single_price_cents`; em `by_size`, preço de cada porte aceito. Só o **dono** faz select/insert/update (use `upsert`); sem delete; anon e superadmin não acessam.

## Novidades em tabelas existentes
- `pets.size` aceita também `giant` (constraint `pets_size_check`).
- `appointments`: `taxi_requested`, `taxi_size`, `taxi_price_cents` (valor **congelado** no pedido), `taxi_address` (5–300 caracteres; só o dono do pet shop lê). Sem Taxi Dog, os três `taxi_*` são nulos; com Taxi Dog, os três são preenchidos.
- Trigger valida Taxi Dog ativado e porte aceito ao inserir ou ao mudar `taxi_requested`/`taxi_size`. Mudar outros campos não revalida.

## Funções públicas
```ts
// Config pública: data.taxi é null (desativado) ou { sizes: [{ size, price_cents, description }] }
const { data } = await supabase.rpc('get_public_establishment', { p_slug: 'meu-petshop' });

// Pedido (p_taxi* são opcionais; sem eles, tudo funciona como antes)
const { data: r, error } = await supabase.rpc('create_public_appointment', {
  p_slug: 'meu-petshop', p_service_id, p_starts_at, p_tutor_name, p_tutor_phone, p_tutor_email: null,
  p_pet_name: 'Rex', p_pet_species: 'dog', p_pet_breed: null, p_customer_notes: null,
  p_idempotency_key: crypto.randomUUID(),
  p_taxi: true, p_taxi_size: 'medium', p_taxi_address: 'Rua das Flores, 100',
});
// r = { appointment_id, status, starts_at, ends_at, taxi_requested, taxi_price_cents }
```
Total (serviço + Taxi Dog) é calculado na tela. Pet novo recebe `p_taxi_size` como porte; pet existente (mesmo nome) não é alterado.

## Erros novos (`error.message`)
`taxi_unavailable` (pet shop sem Taxi Dog ativado) · `taxi_size_not_accepted` (porte inexistente ou não aceito). Endereço fora de 5–300 caracteres → `invalid_input` (já existente).
