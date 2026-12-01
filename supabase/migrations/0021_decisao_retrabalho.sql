-- =============================================================================
-- 0021 — Tela do gestor pra decidir o que fazer com sublotes em
-- "aguardando_decisao" (retrabalho): reenviar pra uma etapa do roteiro,
-- descartar (perda), aceitar como está (vira peça pronta) ou juntar com
-- outro sublote de retrabalho da mesma peça.
-- =============================================================================

alter table public.sublotes drop constraint if exists sublotes_status_check;
alter table public.sublotes add constraint sublotes_status_check
  check (status in ('aguardando_etapa', 'em_etapa', 'aguardando_decisao', 'concluida', 'mesclada', 'transferida', 'descartada'));

-- ----------------------------------------------------------------------------
-- reenviar_sublote_retrabalho: manda o sublote de volta pro roteiro, numa
-- etapa escolhida pelo gestor (não necessariamente a seguinte).
-- ----------------------------------------------------------------------------
create or replace function public.reenviar_sublote_retrabalho(
  p_sublote_id uuid,
  p_peca_roteiro_etapa_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_sublote public.sublotes%rowtype;
  v_etapa_roteiro public.peca_roteiro_etapas%rowtype;
  v_etapa public.etapas%rowtype;
begin
  select * into v_sublote from public.sublotes where id = p_sublote_id for update;
  if not found then
    raise exception 'Sublote nao encontrado';
  end if;
  if v_sublote.status <> 'aguardando_decisao' then
    raise exception 'Sublote nao esta aguardando decisao';
  end if;

  select * into v_etapa_roteiro from public.peca_roteiro_etapas where id = p_peca_roteiro_etapa_id;
  if not found or v_etapa_roteiro.peca_id <> v_sublote.peca_id then
    raise exception 'Etapa nao encontrada no roteiro dessa peca';
  end if;
  select * into v_etapa from public.etapas where id = v_etapa_roteiro.etapa_id;

  update public.sublotes
  set roteiro_atual_id = v_etapa_roteiro.id,
      status = case when v_etapa.tipo = 'inspecao' then 'em_etapa' else 'aguardando_etapa' end
  where id = p_sublote_id;

  insert into public.sublote_etapas (
    sublote_id, peca_roteiro_etapa_id, etapa_id, status, operador_inicio_id, timestamp_inicio
  )
  values (
    p_sublote_id, v_etapa_roteiro.id, v_etapa_roteiro.etapa_id,
    case when v_etapa.tipo = 'inspecao' then 'em_andamento' else 'aguardando' end,
    case when v_etapa.tipo = 'inspecao' then v_sublote.operador_id else null end,
    case when v_etapa.tipo = 'inspecao' then now() else null end
  );
end;
$fn$;

-- ----------------------------------------------------------------------------
-- descartar_sublote_retrabalho: vira perda, não entra no estoque.
-- ----------------------------------------------------------------------------
create or replace function public.descartar_sublote_retrabalho(p_sublote_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_sublote public.sublotes%rowtype;
begin
  select * into v_sublote from public.sublotes where id = p_sublote_id for update;
  if not found then
    raise exception 'Sublote nao encontrado';
  end if;
  if v_sublote.status <> 'aguardando_decisao' then
    raise exception 'Sublote nao esta aguardando decisao';
  end if;

  update public.sublotes
  set status = 'descartada', roteiro_atual_id = null
  where id = p_sublote_id;
end;
$fn$;

-- ----------------------------------------------------------------------------
-- aceitar_sublote_retrabalho: gestor decide que serve assim mesmo — entra
-- no estoque de peças prontas igual o fim normal do roteiro.
-- ----------------------------------------------------------------------------
create or replace function public.aceitar_sublote_retrabalho(
  p_sublote_id uuid,
  p_gestor_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_sublote public.sublotes%rowtype;
begin
  select * into v_sublote from public.sublotes where id = p_sublote_id for update;
  if not found then
    raise exception 'Sublote nao encontrado';
  end if;
  if v_sublote.status <> 'aguardando_decisao' then
    raise exception 'Sublote nao esta aguardando decisao';
  end if;

  update public.sublotes
  set status = 'concluida', roteiro_atual_id = null
  where id = p_sublote_id;

  if v_sublote.quantidade > 0 then
    insert into public.estoque_movimentos (peca_id, tipo, quantidade, observacao, criado_por)
    values (
      v_sublote.peca_id, 'entrada', v_sublote.quantidade,
      'Pós-máquina: retrabalho aceito como está pelo gestor, entrada no estoque',
      p_gestor_id
    );
  end if;
end;
$fn$;

-- ----------------------------------------------------------------------------
-- juntar_sublotes_retrabalho: soma a quantidade do sublote de origem no de
-- destino (mesma peça, os dois aguardando decisão) e fecha a origem.
-- ----------------------------------------------------------------------------
create or replace function public.juntar_sublotes_retrabalho(
  p_sublote_origem_id uuid,
  p_sublote_destino_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_origem public.sublotes%rowtype;
  v_destino public.sublotes%rowtype;
begin
  if p_sublote_origem_id = p_sublote_destino_id then
    raise exception 'Escolha dois sublotes diferentes';
  end if;

  select * into v_origem from public.sublotes where id = p_sublote_origem_id for update;
  select * into v_destino from public.sublotes where id = p_sublote_destino_id for update;
  if not found then
    raise exception 'Sublote nao encontrado';
  end if;
  if v_origem.status <> 'aguardando_decisao' or v_destino.status <> 'aguardando_decisao' then
    raise exception 'Os dois sublotes precisam estar aguardando decisao';
  end if;
  if v_origem.peca_id <> v_destino.peca_id then
    raise exception 'Os dois sublotes precisam ser da mesma peca';
  end if;

  update public.sublotes set quantidade = quantidade + v_origem.quantidade where id = v_destino.id;
  update public.sublotes set status = 'mesclada', mesclada_em_id = v_destino.id where id = v_origem.id;
end;
$fn$;

grant execute on function public.reenviar_sublote_retrabalho(uuid, uuid) to authenticated;
grant execute on function public.descartar_sublote_retrabalho(uuid) to authenticated;
grant execute on function public.aceitar_sublote_retrabalho(uuid, uuid) to authenticated;
grant execute on function public.juntar_sublotes_retrabalho(uuid, uuid) to authenticated;
