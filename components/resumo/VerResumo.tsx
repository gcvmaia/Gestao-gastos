"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import { formatadorMoeda } from "@/lib/client/moeda";
import type { Destaques } from "@/lib/resumo/destaques";
import { diasNoMes } from "@/lib/resumo/serie";
import { cn } from "@/lib/utils";

export type Periodo = { de: string; ate: string };

const p2 = (v: string | number) => String(v).padStart(2, "0");

/** Filtro Ano/Mês/Dia como intervalo (sem ano não há intervalo contínuo). */
export function intervalo(ano: string, mes: string, dia: string): Periodo {
  if (!ano) return { de: "", ate: "" };
  if (!mes) return { de: `${ano}-01-01`, ate: `${ano}-12-31` };
  const ym = `${ano}-${p2(mes)}`;
  if (dia) return { de: `${ym}-${p2(dia)}`, ate: `${ym}-${p2(dia)}` };
  return { de: `${ym}-01`, ate: `${ym}-${diasNoMes(Number(ano), Number(mes))}` };
}

/** Resumo em texto do que o gráfico está mostrando. Fechado por padrão. */
export function VerResumo({
  de,
  ate,
  categoriaId = null,
  cartaoId,
}: Periodo & { categoriaId?: string | null; cartaoId: string }) {
  const [aberto, setAberto] = useState(false);
  const [dados, setDados] = useState<Destaques | null>(null);

  useEffect(() => {
    if (!aberto) return;
    const q = new URLSearchParams({ de, ate });
    if (categoriaId) q.set("categoriaId", categoriaId);
    if (cartaoId) q.set("cartaoId", cartaoId);
    let cancelado = false;
    fetch(`/api/resumo/destaques?${q}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelado) setDados(d);
      });
    return () => {
      cancelado = true;
    };
  }, [aberto, de, ate, categoriaId, cartaoId]);

  const moeda = formatadorMoeda.format;
  const variacao = dados?.anterior != null ? dados.total - dados.anterior : null;
  const destaque = (d: NonNullable<Destaques["maior"]>) =>
    `${d.nome} · ${moeda(d.valor)} (${d.percentual.toFixed(0)}%)`;

  return (
    <div className="mt-3 border-t border-border-strong pt-2">
      <button
        type="button"
        aria-expanded={aberto}
        onClick={() => setAberto(!aberto)}
        className="flex w-full items-center justify-between py-1 text-sm font-medium text-primary"
      >
        Ver resumo
        <ChevronDown className={cn("h-4 w-4 transition-transform", aberto && "rotate-180")} />
      </button>
      {aberto && dados ? (
        <ul className="mt-1 space-y-1 text-sm">
          <li>
            Total: <strong>{moeda(dados.total)}</strong>
          </li>
          {dados.maior ? (
            <li>
              Maior {dados.maiorRotulo}: {destaque(dados.maior)}
            </li>
          ) : null}
          {dados.fornecedor ? <li>Maior fornecedor: {destaque(dados.fornecedor)}</li> : null}
          {variacao !== null ? (
            <li>
              {moeda(Math.abs(variacao))} a {variacao > 0 ? "mais" : "menos"} que no período
              anterior
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  );
}
