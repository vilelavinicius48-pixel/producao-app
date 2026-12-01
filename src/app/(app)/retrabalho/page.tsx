import { requireGestor } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatQtdPecas } from "@/lib/pcp/carteira";
import { RetrabalhoAcoes } from "./RetrabalhoAcoes";

export default async function RetrabalhoPage() {
  await requireGestor();
  const supabase = await createClient();

  const { data: sublotes } = await supabase
    .from("sublotes")
    .select(
      "id, quantidade, horario, peca_id, ordens_producao(numero, maquinas(nome)), pecas(codigo, descricao), operadores(nome)"
    )
    .eq("status", "aguardando_decisao")
    .order("horario", { ascending: true });

  const pecaIds = [...new Set((sublotes ?? []).map((s) => s.peca_id))];
  const { data: roteiros } =
    pecaIds.length > 0
      ? await supabase
          .from("peca_roteiro_etapas")
          .select("id, ordem, peca_id, etapas(nome)")
          .in("peca_id", pecaIds)
          .order("ordem")
      : { data: [] };
  const roteiroPorPeca = new Map<string, { id: string; ordem: number; etapaNome: string }[]>();
  for (const r of roteiros ?? []) {
    const etapa = r.etapas as unknown as { nome: string } | null;
    const lista = roteiroPorPeca.get(r.peca_id) ?? [];
    lista.push({ id: r.id, ordem: r.ordem, etapaNome: etapa?.nome ?? "-" });
    roteiroPorPeca.set(r.peca_id, lista);
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900">Retrabalho — aguardando decisão</h1>
      <p className="mt-1 text-sm text-slate-600">
        Sublotes que a inspeção de qualidade classificou como retrabalho. Escolha o que fazer com cada um.
      </p>

      <div className="mt-6 space-y-3">
        {(sublotes ?? []).map((s) => {
          const op = s.ordens_producao as unknown as { numero: number; maquinas: { nome: string } | null } | null;
          const peca = s.pecas as unknown as { codigo: string; descricao: string } | null;
          const operador = s.operadores as unknown as { nome: string } | null;
          const dataHora = new Date(s.horario);
          const outrosDaMesmaPeca = (sublotes ?? [])
            .filter((o) => o.id !== s.id && o.peca_id === s.peca_id)
            .map((o) => {
              const dh = new Date(o.horario);
              const oOp = o.ordens_producao as unknown as { numero: number } | null;
              return {
                id: o.id,
                label: `OP ${oOp?.numero ?? "-"} · ${formatQtdPecas(Number(o.quantidade))} pç · ${dh.toLocaleString("pt-BR")}`,
              };
            });

          return (
            <div key={s.id} className="rounded-xl border border-amber-200 bg-amber-50/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-slate-900">
                    OP {op?.numero ?? "-"} · {peca?.codigo} — {peca?.descricao}
                  </p>
                  <p className="text-sm text-slate-600">
                    Máquina {op?.maquinas?.nome ?? "-"} · {operador?.nome ?? "-"} ·{" "}
                    {dataHora.toLocaleString("pt-BR")}
                  </p>
                </div>
                <p className="text-xl font-bold text-slate-900">{formatQtdPecas(Number(s.quantidade))} pç</p>
              </div>

              <RetrabalhoAcoes
                subloteId={s.id}
                roteiro={roteiroPorPeca.get(s.peca_id) ?? []}
                outrosSublotes={outrosDaMesmaPeca}
              />
            </div>
          );
        })}
        {(sublotes ?? []).length === 0 && (
          <p className="rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">
            Nenhum sublote aguardando decisão.
          </p>
        )}
      </div>
    </div>
  );
}
