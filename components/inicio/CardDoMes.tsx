"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import { formatadorMoeda } from "@/lib/client/moeda";
import { MESES_NOMES } from "@/lib/resumo/serie";
import type { ResumoDoMes } from "@/lib/resumo/inicio";
import { cn } from "@/lib/utils";

/** Card do topo do Início: fechado mostra o gasto do mês; aberto, a projeção e o resto. */
export function CardDoMes({ cartaoId, recarga }: { cartaoId: string; recarga: unknown }) {
  const [dados, setDados] = useState<ResumoDoMes | null>(null);
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    let cancelado = false;
    fetch(`/api/inicio${cartaoId ? `?cartaoId=${cartaoId}` : ""}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelado) setDados(d);
      });
    return () => {
      cancelado = true;
    };
  }, [cartaoId, recarga]);

  const nomeMes = dados ? MESES_NOMES[Number(dados.mes.slice(5, 7)) - 1] : "";
  const moeda = formatadorMoeda.format;

  return (
    <div className="rounded-2xl bg-primary text-primary-foreground">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
        aria-expanded={aberto}
        onClick={() => setAberto(!aberto)}
      >
        <span>
          <span className="block text-xs text-white/70">Gasto em {nomeMes || "…"}</span>
          <span className="block text-xl font-semibold tabular-nums">
            {dados ? moeda(dados.gasto) : "…"}
          </span>
        </span>
        <ChevronDown className={cn("h-5 w-5 transition-transform", aberto && "rotate-180")} />
      </button>

      {aberto && dados ? (
        <dl className="space-y-2.5 border-t border-white/15 px-4 py-3 text-sm">
          <Linha rotulo="Projeção do mês">
            {moeda(dados.projecao)}
            {dados.diferenca !== null ? (
              <span className={dados.diferenca > 0 ? "text-amber-300" : "text-emerald-300"}>
                {" "}
                {dados.diferenca > 0 ? "▲" : "▼"} {moeda(Math.abs(dados.diferenca))}
              </span>
            ) : null}
          </Linha>
          <Linha
            rotulo={
              dados.mesesNaMedia > 1 ? `Média de ${dados.mesesNaMedia} meses` : "Média mensal"
            }
          >
            {dados.media === null ? "sem histórico" : moeda(dados.media)}
          </Linha>
          <Linha rotulo="Fixos · Parcelas">
            {moeda(dados.fixos)} · {moeda(dados.parcelas)}
          </Linha>
          <Linha rotulo="Maior área">
            {dados.maiorCategoria
              ? `${dados.maiorCategoria.nome} · ${moeda(dados.maiorCategoria.valor)}`
              : "—"}
          </Linha>
        </dl>
      ) : null}
    </div>
  );
}

function Linha({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-white/70">{rotulo}</dt>
      <dd className="text-right font-medium tabular-nums">{children}</dd>
    </div>
  );
}
