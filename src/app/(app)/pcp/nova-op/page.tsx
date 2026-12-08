import { createClient } from "@/lib/supabase/server";
import { buscarTodos } from "@/lib/pcp/paginar";
import { calcularCarteira, type OPEntrada } from "@/lib/pcp/carteira";
import { NovaOPForm, type ItemPedidoOpcao, type PecaOpcao } from "./NovaOPForm";

const ATIVOS = ["planejada", "aberta", "setup", "em_producao", "parada"] as const;

type ItemAberto = {
  id: string;
  peca_id: string | null;
  cliente: string;
  numero_pedido: string;
  data_entrega: string;
  quantidade: number;
};

type OPParaCalculo = {
  numero: number;
  status: OPEntrada["status"];
  quantidade_planejada: number;
  op_pedido_itens: { pedido_item_id: string }[];
};

export default async function NovaOPPage() {
  const supabase = await createClient();

  const [{ data: pecasData }, { data: maquinas }, itensAbertos, opsCalculo, { data: estoque }, { data: fila }] =
    await Promise.all([
      supabase
        .from("pecas")
        .select("id, codigo, descricao, pecas_maquinas(maquina_id)")
        .eq("ativo", true)
        .order("codigo"),
      supabase.from("maquinas").select("id, codigo, nome").eq("ativo", true).order("codigo"),
      buscarTodos<ItemAberto>((de, ate) =>
        supabase
          .from("pedido_itens")
          .select("id, peca_id, cliente, numero_pedido, data_entrega, quantidade")
          .eq("status", "aberto")
          .order("data_entrega")
          .order("id")
          .range(de, ate)
      ),
      buscarTodos<OPParaCalculo>((de, ate) =>
        supabase
          .from("ordens_producao")
          .select("numero, status, quantidade_planejada, op_pedido_itens!inner(pedido_item_id)")
          .range(de, ate)
          .overrideTypes<OPParaCalculo[], { merge: false }>()
      ),
      supabase.from("estoque_pecas").select("peca_id, saldo"),
      supabase
        .from("ordens_producao")
        .select("maquina_id, tempo_estimado_segundos")
        .in("status", ATIVOS),
    ]);

  const saldoMap = new Map((estoque ?? []).map((e) => [e.peca_id, Number(e.saldo)]));
  const opsEntrada: OPEntrada[] = opsCalculo.map((o) => ({
    numero: o.numero,
    status: o.status,
    quantidade_planejada: Number(o.quantidade_planejada),
    pedido_item_ids: o.op_pedido_itens.map((v) => v.pedido_item_id),
  }));
  const calculo = calcularCarteira(itensAbertos, opsEntrada, saldoMap);

  const itensPedido: ItemPedidoOpcao[] = itensAbertos
    .filter((it) => it.peca_id)
    .map((it) => ({
      id: it.id,
      pecaId: it.peca_id as string,
      numeroPedido: it.numero_pedido,
      cliente: it.cliente,
      dataEntrega: it.data_entrega,
      quantidade: Number(it.quantidade),
      falta: calculo.get(it.id)?.falta ?? Number(it.quantidade),
    }));

  const pecasOpcoes: PecaOpcao[] = (pecasData ?? []).map((p) => ({
    id: p.id,
    codigo: p.codigo,
    descricao: p.descricao,
    pecasMaquinas: (p.pecas_maquinas ?? []) as { maquina_id: string }[],
  }));

  const cargaPorMaquina = new Map<string, { ops: number; segundos: number }>();
  for (const f of fila ?? []) {
    const c = cargaPorMaquina.get(f.maquina_id) ?? { ops: 0, segundos: 0 };
    c.ops++;
    c.segundos += Number(f.tempo_estimado_segundos ?? 0);
    cargaPorMaquina.set(f.maquina_id, c);
  }
  const carga = [...cargaPorMaquina.entries()].map(([maquinaId, c]) => ({ maquinaId, ...c }));

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold text-slate-900">Nova OP</h1>
      <p className="mt-1 text-sm text-slate-600">
        Escolha a peça e marque os pedidos em aberto que essa OP vai atender — pode ser nenhum, um ou vários
        (quando dá pra fazer tudo junto, ou produzir pro estoque sem vincular a pedido nenhum).
      </p>

      <NovaOPForm pecas={pecasOpcoes} maquinas={maquinas ?? []} itensPedido={itensPedido} carga={carga} />
    </div>
  );
}
