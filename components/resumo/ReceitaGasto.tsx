"use client";

import { formatadorMoeda } from "@/lib/client/moeda";

export function ReceitaGasto({ receita, gasto }: { receita: number; gasto: number }) {
  const maximo = Math.max(1, receita, gasto);
  const moeda = formatadorMoeda.format;
  const barras = [
    { nome: "Receita", valor: receita, cor: "bg-emerald-600" },
    { nome: "Gasto", valor: gasto, cor: "bg-red-600" },
  ];
  return (
    <div className="space-y-3">
      {barras.map((b) => (
        <div key={b.nome}>
          <div className="mb-1 flex justify-between text-sm">
            <span>{b.nome}</span>
            <span className="tabular-nums">{moeda(b.valor)}</span>
          </div>
          <div className={`h-3 rounded-full ${b.cor}`} style={{ width: `${(b.valor / maximo) * 100}%` }} />
        </div>
      ))}
    </div>
  );
}
