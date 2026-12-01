"use client";

import { useState } from "react";
import {
  reenviarSubloteRetrabalho,
  descartarSubloteRetrabalho,
  aceitarSubloteRetrabalho,
  juntarSublotesRetrabalho,
} from "./actions";

type View = "botoes" | "reenviar" | "juntar";

export function RetrabalhoAcoes({
  subloteId,
  roteiro,
  outrosSublotes,
}: {
  subloteId: string;
  roteiro: { id: string; ordem: number; etapaNome: string }[];
  outrosSublotes: { id: string; label: string }[];
}) {
  const [view, setView] = useState<View>("botoes");

  if (view === "reenviar") {
    return (
      <form action={reenviarSubloteRetrabalho} className="mt-3 flex flex-wrap items-end gap-2">
        <input type="hidden" name="sublote_id" value={subloteId} />
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Reenviar pra etapa</label>
          <select
            name="peca_roteiro_etapa_id"
            required
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
          >
            <option value="">Selecione...</option>
            {roteiro.map((r) => (
              <option key={r.id} value={r.id}>
                {r.ordem}. {r.etapaNome}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={() => setView("botoes")}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700"
        >
          Cancelar
        </button>
        <button
          type="submit"
          className="rounded-lg bg-brand-600 px-3 py-2 text-sm font-bold text-white hover:bg-brand-700"
        >
          Confirmar
        </button>
      </form>
    );
  }

  if (view === "juntar") {
    return (
      <form action={juntarSublotesRetrabalho} className="mt-3 flex flex-wrap items-end gap-2">
        <input type="hidden" name="sublote_id" value={subloteId} />
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Juntar com (soma a quantidade e fecha este)
          </label>
          <select
            name="sublote_destino_id"
            required
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
          >
            <option value="">Selecione...</option>
            {outrosSublotes.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={() => setView("botoes")}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700"
        >
          Cancelar
        </button>
        <button
          type="submit"
          className="rounded-lg bg-brand-600 px-3 py-2 text-sm font-bold text-white hover:bg-brand-700"
        >
          Confirmar
        </button>
      </form>
    );
  }

  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <button
        onClick={() => setView("reenviar")}
        disabled={roteiro.length === 0}
        title={roteiro.length === 0 ? "Essa peça não tem roteiro cadastrado" : ""}
        className="rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:cursor-not-allowed disabled:bg-slate-300"
      >
        Reenviar pra etapa
      </button>
      <form action={descartarSubloteRetrabalho}>
        <input type="hidden" name="sublote_id" value={subloteId} />
        <button
          type="submit"
          className="rounded-lg bg-red-600 px-3 py-2 text-sm font-semibold text-white hover:bg-red-700"
        >
          Descartar
        </button>
      </form>
      <form action={aceitarSubloteRetrabalho}>
        <input type="hidden" name="sublote_id" value={subloteId} />
        <button
          type="submit"
          className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          Aceitar como está
        </button>
      </form>
      <button
        onClick={() => setView("juntar")}
        disabled={outrosSublotes.length === 0}
        title={outrosSublotes.length === 0 ? "Não tem outro sublote dessa peça aguardando decisão" : ""}
        className="rounded-lg bg-slate-600 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-300"
      >
        Juntar com outro sublote
      </button>
    </div>
  );
}
