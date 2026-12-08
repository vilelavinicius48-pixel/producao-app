-- =============================================================================
-- 0022 — Uma OP pode agora se referir a vários pedidos (e vice-versa): tabela
-- de ligação N:N entre ordens_producao e pedido_itens, no lugar da coluna
-- única ordens_producao.pedido_item_id. Motivo: às vezes vários pedidos da
-- mesma peça viram uma OP só; a coluna antiga só guardava um pedido por OP.
--
-- ordens_producao.pedido_item_id FICA na tabela (não é apagada), só deixa de
-- ser usada pelo código a partir de agora — dado histórico preservado, sem
-- risco de quebrar nada que ainda não tenha sido atualizado.
-- =============================================================================

create table public.op_pedido_itens (
  id uuid primary key default gen_random_uuid(),
  op_id uuid not null references public.ordens_producao (id) on delete cascade,
  pedido_item_id uuid not null references public.pedido_itens (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (op_id, pedido_item_id)
);

create index if not exists op_pedido_itens_op_idx on public.op_pedido_itens (op_id);
create index if not exists op_pedido_itens_item_idx on public.op_pedido_itens (pedido_item_id);

alter table public.op_pedido_itens enable row level security;

create policy "op_pedido_itens_select_autenticados" on public.op_pedido_itens
  for select to authenticated using (true);
create policy "op_pedido_itens_write_gestor" on public.op_pedido_itens
  for all to authenticated using (public.is_gestor()) with check (public.is_gestor());

-- Backfill: toda OP que já tinha um pedido_item_id direto ganha a linha correspondente aqui.
insert into public.op_pedido_itens (op_id, pedido_item_id)
select id, pedido_item_id from public.ordens_producao where pedido_item_id is not null
on conflict (op_id, pedido_item_id) do nothing;
