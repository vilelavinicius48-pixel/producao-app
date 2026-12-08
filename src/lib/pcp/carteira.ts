import type { StatusOP } from "@/types/database";

/** Data de hoje (aaaa-mm-dd) no fuso da fábrica. */
export function hojeISO(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

export function formatData(iso: string | null): string {
  if (!iso) return "-";
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}

export function diasEntre(deISO: string, ateISO: string): number {
  return Math.round((Date.parse(ateISO) - Date.parse(deISO)) / 86_400_000);
}

export function formatQtd(n: number): string {
  return n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}

/** Quantidade de peças: sempre número inteiro, nunca com vírgula. */
export function formatQtdPecas(n: number): string {
  return Math.round(n).toLocaleString("pt-BR");
}

export type Situacao = "a_programar" | "parcial" | "aguardando" | "liberada" | "producao" | "produzido" | "estoque";

export const SITUACAO_LABEL: Record<Situacao, string> = {
  a_programar: "A programar",
  parcial: "OP parcial",
  aguardando: "Aguardando preparo",
  liberada: "Liberada",
  producao: "Em produção",
  produzido: "Produzido",
  estoque: "Coberto pelo estoque",
};

export const SITUACAO_CLASS: Record<Situacao, string> = {
  a_programar: "bg-red-100 text-red-700",
  parcial: "bg-orange-100 text-orange-800",
  aguardando: "bg-amber-100 text-amber-800",
  liberada: "bg-emerald-100 text-emerald-800",
  producao: "bg-green-100 text-green-700",
  produzido: "bg-brand-100 text-brand-700",
  estoque: "bg-sky-100 text-sky-700",
};

export type ItemEntrada = {
  id: string;
  peca_id: string | null;
  data_entrega: string;
  quantidade: number;
};

export type OPEntrada = {
  numero: number;
  status: StatusOP;
  pedido_item_ids: string[];
  quantidade_planejada: number;
};

export type CalculoItem = {
  qtdEmOP: number;
  cobertoEstoque: number;
  falta: number;
  situacao: Situacao;
  ops: OPEntrada[];
};

/**
 * Para cada item aberto: quanto já tem OP, quanto o estoque cobre (por ordem de entrega) e quanto falta programar.
 *
 * Uma mesma OP pode estar vinculada a vários pedidos (quando o gestor junta pedidos da mesma peça
 * numa única OP): a quantidade dessa OP é rateada entre os pedidos vinculados, começando pelo de
 * entrega mais cedo — o mesmo princípio já usado abaixo para o estoque. Isso é só para o cálculo da
 * carteira; a OP em si continua com uma única quantidade gravada.
 */
export function calcularCarteira(
  itens: ItemEntrada[],
  ops: OPEntrada[],
  saldoEstoque: Map<string, number>
): Map<string, CalculoItem> {
  const opsPorItem = new Map<string, OPEntrada[]>();
  for (const op of ops) {
    for (const itemId of op.pedido_item_ids) {
      const lista = opsPorItem.get(itemId) ?? [];
      lista.push(op);
      opsPorItem.set(itemId, lista);
    }
  }

  const opRestante = new Map(ops.map((o) => [o.numero, Number(o.quantidade_planejada)]));
  const restanteEstoque = new Map(saldoEstoque);
  const ordenados = [...itens].sort((a, b) => a.data_entrega.localeCompare(b.data_entrega));
  const resultado = new Map<string, CalculoItem>();

  for (const item of ordenados) {
    const opsItem = (opsPorItem.get(item.id) ?? []).slice().sort((a, b) => a.numero - b.numero);

    let qtdEmOP = 0;
    let necessidade = Number(item.quantidade);
    for (const op of opsItem) {
      if (necessidade <= 0) break;
      const disponivelOP = opRestante.get(op.numero) ?? 0;
      const usar = Math.min(disponivelOP, necessidade);
      if (usar > 0) {
        qtdEmOP += usar;
        necessidade -= usar;
        opRestante.set(op.numero, disponivelOP - usar);
      }
    }

    let cobertoEstoque = 0;
    if (item.peca_id && necessidade > 0) {
      const disponivel = Math.max(restanteEstoque.get(item.peca_id) ?? 0, 0);
      cobertoEstoque = Math.min(disponivel, necessidade);
      restanteEstoque.set(item.peca_id, disponivel - cobertoEstoque);
    }
    const falta = necessidade - cobertoEstoque;

    let situacao: Situacao;
    if (falta > 0) situacao = opsItem.length === 0 ? "a_programar" : "parcial";
    else if (opsItem.length === 0) situacao = "estoque";
    else if (opsItem.some((o) => ["setup", "em_producao", "parada"].includes(o.status))) situacao = "producao";
    else if (opsItem.some((o) => o.status === "planejada")) situacao = "aguardando";
    else if (opsItem.some((o) => o.status === "aberta")) situacao = "liberada";
    else situacao = "produzido";

    resultado.set(item.id, { qtdEmOP, cobertoEstoque, falta, situacao, ops: opsItem });
  }

  return resultado;
}
