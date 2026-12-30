"use client";

import { formatadorMoeda } from "@/lib/client/moeda";
import type { Comparacao as Dados } from "@/lib/resumo/insights";
import { cn } from "@/lib/utils";

/** Barras por categoria: período atual (colorida) sobre o anterior (cinza). */
export function Comparacao({ dados }: { dados: Dados }) {
  const linhas = dados.linhas.filter((l) => l.atual > 0 || l.anterior > 0);
  const maximo = Math.max(1, ...linhas.map((l) => Math.max(l.atual, l.anterior)));
  const largura = (v: number) => ({ width: `${(v / maximo) * 100}%` });
  const moeda = formatadorMoeda.format;

  if (linhas.length === 0) {
    return <p className="text-sm text-muted-foreground">Sem gastos para comparar.</p>;
  }

  return (
    <div>
      <p className="mb-3 text-xs text-muted-foreground">
        Colorido: {dados.atualRotulo}. Cinza: {dados.anteriorRotulo}.
      </p>
      <ul className="space-y-3">
        {linhas.map((l) => (
          <li key={l.categoriaId}>
            <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate font-medium">{l.nome}</span>
              <span className="shrink-0 tabular-nums">
                {moeda(l.atual)}
                {l.anterior > 0 && Math.abs(l.delta) >= 0.005 ? (
                  <span className={cn("ml-1 text-xs", l.delta > 0 ? "text-red-700" : "text-green-700")}>
                    {l.delta > 0 ? "▲" : "▼"} {moeda(Math.abs(l.delta))}
                  </span>
                ) : null}
              </span>
            </div>
            <div className="h-2.5 rounded-full" style={{ ...largura(l.atual), backgroundColor: l.cor }} />
            <div className="mt-0.5 h-1.5 rounded-full bg-neutral-300" style={largura(l.anterior)} />
          </li>
        ))}
      </ul>
    </div>
  );
}
