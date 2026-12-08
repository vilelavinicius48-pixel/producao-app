"use client";

import { useMemo, useState } from "react";
import { criarOPManual } from "../actions";
import { SearchableSelect } from "@/components/SearchableSelect";
import { formatData, formatQtd } from "@/lib/pcp/carteira";
import { formatHoras } from "@/lib/tempo";

export type PecaOpcao = {
  id: string;
  codigo: string;
  descricao: string;
  pecasMaquinas: { maquina_id: string }[];
};

export type ItemPedidoOpcao = {
  id: string;
  pecaId: string;
  numeroPedido: string;
  cliente: string;
  dataEntrega: string;
  quantidade: number;
  falta: number;
};

export type CargaMaquina = { maquinaId: string; ops: number; segundos: number };

export function NovaOPForm({
  pecas,
  maquinas,
  itensPedido,
  carga,
}: {
  pecas: PecaOpcao[];
  maquinas: { id: string; codigo: string; nome: string }[];
  itensPedido: ItemPedidoOpcao[];
  carga: CargaMaquina[];
}) {
  const [pecaId, setPecaId] = useState("");
  const [maquinaId, setMaquinaId] = useState("");
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set());
  const [quantidade, setQuantidade] = useState("");

  const peca = useMemo(() => pecas.find((p) => p.id === pecaId) ?? null, [pecas, pecaId]);
  const itensDaPeca = useMemo(() => itensPedido.filter((i) => i.pecaId === pecaId), [itensPedido, pecaId]);
  const cargaMap = useMemo(() => new Map(carga.map((c) => [c.maquinaId, c])), [carga]);
  const compativeis = useMemo(() => new Set(peca?.pecasMaquinas.map((pm) => pm.maquina_id) ?? []), [peca]);
  const opcoesMaquina = compativeis.size > 0 ? maquinas.filter((m) => compativeis.has(m.id)) : maquinas;

  function somaFalta(itens: ItemPedidoOpcao[], ids: Set<string>) {
    return itens.filter((i) => ids.has(i.id)).reduce((s, i) => s + i.falta, 0);
  }

  function selecionarPeca(id: string) {
    setPecaId(id);
    setMaquinaId("");
    const itens = itensPedido.filter((i) => i.pecaId === id);
    const padrao = new Set(itens.filter((i) => i.falta > 0).map((i) => i.id));
    setSelecionados(padrao);
    const soma = somaFalta(itens, padrao);
    setQuantidade(soma > 0 ? String(Math.ceil(soma)) : "");
  }

  function alternarItem(id: string) {
    setSelecionados((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      const soma = somaFalta(itensDaPeca, next);
      setQuantidade(soma > 0 ? String(Math.ceil(soma)) : "");
      return next;
    });
  }

  return (
    <form action={criarOPManual} className="mt-4 space-y-4">
      <input type="hidden" name="peca_id" value={pecaId} />
      <input type="hidden" name="maquina_id" value={maquinaId} />
      {[...selecionados].map((id) => (
        <input key={id} type="hidden" name="pedido_item_ids" value={id} />
      ))}

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <label className="mb-1 block text-sm font-medium text-slate-700">Peça</label>
        <SearchableSelect
          value={pecaId}
          onChange={selecionarPeca}
          placeholder="Digite o código ou a descrição…"
          options={pecas.map((p) => ({ id: p.id, label: `${p.codigo} — ${p.descricao}` }))}
        />
      </div>

      {peca && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="mb-2 text-sm font-medium text-slate-700">Pedidos em aberto dessa peça</p>
          {itensDaPeca.length === 0 ? (
            <p className="text-sm text-slate-500">
              Nenhum pedido em aberto pra essa peça — a OP nasce sem pedido vinculado (ex.: pra estoque).
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {itensDaPeca.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={selecionados.has(i.id)}
                      onChange={() => alternarItem(i.id)}
                    />
                    <span className="min-w-0 truncate">
                      Pedido {i.numeroPedido} · {i.cliente} · entrega {formatData(i.dataEntrega)}
                    </span>
                  </label>
                  <span className={`shrink-0 text-xs ${i.falta > 0 ? "font-semibold text-red-700" : "text-slate-400"}`}>
                    {formatQtd(i.quantidade)} pç{i.falta > 0 ? ` · falta ${formatQtd(i.falta)}` : " · coberto"}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-xs text-slate-500">
            Marque quantos pedidos quiser — a quantidade abaixo é só uma sugestão (soma do que falta dos
            marcados), ajuste se quiser fazer um lote maior.
          </p>
        </div>
      )}

      {peca && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <label className="mb-1 block text-sm font-medium text-slate-700">Quantidade da OP</label>
          <input
            name="quantidade"
            type="number"
            min="1"
            step="1"
            required
            value={quantidade}
            onChange={(e) => setQuantidade(e.target.value)}
            className="w-40 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
          />
        </div>
      )}

      {peca && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="mb-2 text-sm font-medium text-slate-700">Máquina</p>
          {compativeis.size === 0 && (
            <p className="mb-2 text-xs text-amber-700">
              Peça sem máquinas cadastradas — a escolhida será gravada no cadastro da peça.
            </p>
          )}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {opcoesMaquina.map((m) => {
              const c = cargaMap.get(m.id);
              return (
                <label
                  key={m.id}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50"
                >
                  <span className="flex items-center gap-2">
                    <input type="radio" checked={maquinaId === m.id} onChange={() => setMaquinaId(m.id)} required />
                    <span className="font-medium">{m.nome}</span>
                  </span>
                  <span className="text-xs text-slate-500">
                    {c ? `${c.ops} OP${c.ops > 1 ? "s" : ""} · ${formatHoras(c.segundos)}` : "livre"}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      )}

      {peca && maquinaId && (
        <button
          type="submit"
          className="rounded-lg bg-brand-600 px-5 py-3 text-sm font-semibold text-white hover:bg-brand-700"
        >
          Criar OP planejada
        </button>
      )}
    </form>
  );
}
