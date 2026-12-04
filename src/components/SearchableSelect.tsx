"use client";

import { useMemo, useRef, useState } from "react";

export type SearchableSelectOption = { id: string; label: string; sublabel?: string };

function normalizarBusca(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

/**
 * Select com busca: digite parte do nome/código pra filtrar em vez de rolar a lista.
 * Funciona tanto não controlado (name + defaultValue, pra form action) quanto controlado
 * (value + onChange, pra estado local tipo "Peça" no formulário de OP).
 */
export function SearchableSelect({
  name,
  options,
  value,
  defaultValue,
  onChange,
  placeholder = "Digite pra buscar…",
  required,
  disabled,
  emptyText = "Nenhum resultado",
  inputClassName = "w-full rounded-lg border border-slate-300 px-3 py-2 pr-7 text-sm focus:border-brand-500 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400",
}: {
  name?: string;
  options: SearchableSelectOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  emptyText?: string;
  inputClassName?: string;
}) {
  const controlado = value !== undefined;
  const [valorInterno, setValorInterno] = useState(defaultValue ?? "");
  const valor = controlado ? value! : valorInterno;
  const selecionado = useMemo(() => options.find((o) => o.id === valor) ?? null, [options, valor]);
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  const filtradas = useMemo(() => {
    const q = normalizarBusca(busca.trim());
    if (!q) return options;
    return options.filter(
      (o) => normalizarBusca(o.label).includes(q) || (o.sublabel && normalizarBusca(o.sublabel).includes(q))
    );
  }, [options, busca]);

  function selecionar(id: string) {
    if (!controlado) setValorInterno(id);
    setAberto(false);
    setBusca("");
    onChange?.(id);
  }

  return (
    <div
      ref={containerRef}
      className="relative"
      onBlur={(e) => {
        if (!containerRef.current?.contains(e.relatedTarget as Node)) setAberto(false);
      }}
    >
      {name && <input type="hidden" name={name} value={valor} />}
      <input
        type="text"
        disabled={disabled}
        required={required}
        value={aberto ? busca : (selecionado?.label ?? "")}
        onChange={(e) => {
          setBusca(e.target.value);
          if (!aberto) setAberto(true);
        }}
        onFocus={() => {
          if (disabled) return;
          setAberto(true);
          setBusca("");
        }}
        placeholder={placeholder}
        className={inputClassName}
      />
      {!aberto && valor && !disabled && (
        <button
          type="button"
          onClick={() => selecionar("")}
          title="Limpar"
          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
        >
          ✕
        </button>
      )}
      {aberto && (
        <ul className="absolute z-10 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-slate-200 bg-white text-sm shadow-lg">
          {filtradas.map((o) => (
            <li key={o.id}>
              <button
                type="button"
                onClick={() => selecionar(o.id)}
                className={`block w-full px-3 py-2 text-left hover:bg-slate-50 ${o.id === valor ? "bg-brand-50 font-medium" : ""}`}
              >
                {o.label}
                {o.sublabel && <span className="ml-1 text-xs text-slate-500">{o.sublabel}</span>}
              </button>
            </li>
          ))}
          {filtradas.length === 0 && <li className="px-3 py-2 text-slate-500">{emptyText}</li>}
        </ul>
      )}
    </div>
  );
}
