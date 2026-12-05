"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Surface } from "@/components/shared/Surface";
import {
  blocosDoMes,
  MESES_NOMES,
  type ItemSerie,
  type Nivel,
  type RespostaSerie,
} from "@/lib/resumo/serie";
import { classeSelect } from "./SeletorDiaMesAno";

const formatadorMoeda = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
const formatadorCompacto = new Intl.NumberFormat("pt-BR", {
  notation: "compact",
  maximumFractionDigits: 1,
});

const COR_BASE = "#2B3B34";
const COR_MAIOR = "#C2410C";
const COR_MENOR = "#15803D";

const NIVEIS: { valor: Nivel; rotulo: string }[] = [
  { valor: "ano", rotulo: "Anos" },
  { valor: "mes", rotulo: "Meses" },
  { valor: "semana", rotulo: "Semanas" },
  { valor: "dia", rotulo: "Dias" },
];

type Params = { nivel: Nivel; ano?: number; mes?: number; semana?: number };

const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Nome por extenso de uma barra (usado no tooltip e na legenda). */
function nomeCompleto(item: ItemSerie, resposta: RespostaSerie): string {
  switch (resposta.nivel) {
    case "ano":
      return item.label;
    case "mes":
      return `${maiuscula(MESES_NOMES[Number(item.chave) - 1])} de ${resposta.ano}`;
    case "semana":
      return `Semana ${item.chave} (dias ${item.detalhe})`;
    default:
      return `Dia ${item.label} (${item.detalhe})`;
  }
}

function titulo(r: RespostaSerie): string {
  const mes = r.mes ? maiuscula(MESES_NOMES[r.mes - 1]) : "";
  switch (r.nivel) {
    case "ano":
      return "Gasto por ano";
    case "mes":
      return `Gasto por mês — ${r.ano}`;
    case "semana":
      return `Gasto por semana — ${mes} de ${r.ano}`;
    default: {
      const bloco =
        r.semana && r.ano && r.mes
          ? blocosDoMes(r.ano, r.mes).find((b) => b.indice === r.semana)
          : null;
      return `Gasto por dia — ${mes} de ${r.ano}${
        bloco ? ` · semana ${bloco.indice} (${bloco.inicio}–${bloco.fim})` : ""
      }`;
    }
  }
}

/**
 * Gráfico de gasto por período com navegação própria:
 * Anos → Meses → Semanas → Dias (clique numa barra pra detalhar).
 * Mostra todos os períodos (inclusive os sem gasto) pra dar pra ver o maior
 * e o menor. Independente do filtro geral (que só define o ponto de partida).
 */
export function GastoPorPeriodo({
  anoGlobal,
  mesGlobal,
}: {
  anoGlobal: string;
  mesGlobal: string;
}) {
  // Ponto de partida acompanha o filtro geral; sem filtro, decide após a 1ª resposta.
  const [params, setParams] = useState<Params | null>(() => {
    if (anoGlobal && mesGlobal)
      return { nivel: "semana", ano: Number(anoGlobal), mes: Number(mesGlobal) };
    if (anoGlobal) return { nivel: "mes", ano: Number(anoGlobal) };
    return null;
  });
  const [dados, setDados] = useState<RespostaSerie | null>(null);

  useEffect(() => {
    const efetivo: Params = params ?? { nivel: "ano" };
    const q = new URLSearchParams({ nivel: efetivo.nivel });
    if (efetivo.ano) q.set("ano", String(efetivo.ano));
    if (efetivo.mes) q.set("mes", String(efetivo.mes));
    if (efetivo.semana) q.set("semana", String(efetivo.semana));

    let cancelado = false;
    fetch(`/api/resumo/serie?${q.toString()}`)
      .then((r) => r.json())
      .then((r: RespostaSerie) => {
        if (cancelado) return;
        if (params === null) {
          // Início automático: vários anos -> visão por ano; um só -> por mês.
          if (r.anosDisponiveis.length > 1) {
            setParams({ nivel: "ano" });
          } else {
            setParams({ nivel: "mes", ano: r.anosDisponiveis[0] });
          }
          return;
        }
        setDados(r);
      });
    return () => {
      cancelado = true;
    };
  }, [params]);

  if (!dados) {
    return (
      <Surface className="flex h-72 items-center justify-center text-base text-muted-foreground">
        Carregando...
      </Surface>
    );
  }

  const semAnos = dados.anosDisponiveis.length === 0;

  function mudarNivel(novo: Nivel) {
    if (!dados || novo === dados.nivel) return;
    const ano =
      dados.ano ??
      (dados.nivel === "ano" && dados.maior ? Number(dados.maior.chave) : dados.anosDisponiveis[0]);
    const mes =
      dados.mes ?? (dados.nivel === "mes" && dados.maior ? Number(dados.maior.chave) : 1);
    if (novo === "ano") setParams({ nivel: "ano" });
    else if (novo === "mes") setParams({ nivel: "mes", ano });
    else setParams({ nivel: novo, ano, mes });
  }

  function irPara(item: ItemSerie) {
    if (!item.proximo) return;
    setParams({ ...item.proximo });
  }

  const dadosGrafico = dados.itens.map((i) => ({
    ...i,
    nomeCompleto: nomeCompleto(i, dados),
  }));
  const semGasto = dados.itens.filter((i) => i.valor === 0).length;
  const temGasto = dados.itens.some((i) => i.valor > 0);
  const anosLista = dados.anosDisponiveis;
  const blocos = dados.ano && dados.mes ? blocosDoMes(dados.ano, dados.mes) : [];

  return (
    <Surface>
      <h2 className="mb-2 text-base font-medium">{titulo(dados)}</h2>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="inline-flex overflow-hidden rounded-lg border border-input">
          {NIVEIS.map((n) => (
            <button
              key={n.valor}
              type="button"
              onClick={() => mudarNivel(n.valor)}
              className={
                "px-3 py-1 text-sm " +
                (dados.nivel === n.valor
                  ? "bg-primary text-primary-foreground"
                  : "bg-background text-muted-foreground hover:text-foreground")
              }
            >
              {n.rotulo}
            </button>
          ))}
        </div>

        {dados.nivel !== "ano" && !semAnos ? (
          <select
            aria-label="Ano"
            className={classeSelect + " !w-auto"}
            value={dados.ano ?? ""}
            onChange={(e) =>
              setParams({
                nivel: dados.nivel,
                ano: Number(e.target.value),
                mes: dados.mes ?? undefined,
                semana: undefined,
              })
            }
          >
            {[...new Set([...anosLista, ...(dados.ano ? [dados.ano] : [])])]
              .sort((a, b) => b - a)
              .map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
          </select>
        ) : null}

        {dados.nivel === "semana" || dados.nivel === "dia" ? (
          <select
            aria-label="Mês"
            className={classeSelect + " !w-auto"}
            value={dados.mes ?? 1}
            onChange={(e) =>
              setParams({
                nivel: dados.nivel,
                ano: dados.ano ?? undefined,
                mes: Number(e.target.value),
                semana: undefined,
              })
            }
          >
            {MESES_NOMES.map((nome, i) => (
              <option key={nome} value={i + 1}>
                {maiuscula(nome)}
              </option>
            ))}
          </select>
        ) : null}

        {dados.nivel === "dia" ? (
          <select
            aria-label="Semana"
            className={classeSelect + " !w-auto"}
            value={dados.semana ?? ""}
            onChange={(e) =>
              setParams({
                nivel: "dia",
                ano: dados.ano ?? undefined,
                mes: dados.mes ?? undefined,
                semana: e.target.value ? Number(e.target.value) : undefined,
              })
            }
          >
            <option value="">Mês todo</option>
            {blocos.map((b) => (
              <option key={b.indice} value={b.indice}>
                Semana {b.indice} ({b.inicio}–{b.fim})
              </option>
            ))}
          </select>
        ) : null}
      </div>

      {semAnos ? (
        <div className="flex h-56 items-center justify-center text-center text-base text-muted-foreground">
          Sem gastos confirmados ainda.
        </div>
      ) : (
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dadosGrafico} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-strong)" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                fontSize={13}
                interval={dadosGrafico.length > 16 ? "preserveStartEnd" : 0}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                fontSize={13}
                width={72}
                tickFormatter={(v: number) => `R$ ${formatadorCompacto.format(v)}`}
              />
              <Tooltip
                cursor={{ fill: "rgba(0,0,0,0.05)" }}
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const item = payload[0].payload as (typeof dadosGrafico)[number];
                  return (
                    <div className="rounded-md border bg-background px-3 py-2 text-sm shadow">
                      <div className="font-medium">{item.nomeCompleto}</div>
                      <div>{formatadorMoeda.format(item.valor)}</div>
                      {item.proximo ? (
                        <div className="text-muted-foreground">Clique pra detalhar</div>
                      ) : null}
                    </div>
                  );
                }}
              />
              <Bar
                dataKey="valor"
                radius={[4, 4, 0, 0]}
                isAnimationActive={false}
                onClick={(_d, index) => irPara(dadosGrafico[index])}
              >
                {dadosGrafico.map((d) => (
                  <Cell
                    key={d.chave}
                    fill={
                      dados.maior && d.chave === dados.maior.chave
                        ? COR_MAIOR
                        : dados.menor && d.chave === dados.menor.chave
                          ? COR_MENOR
                          : COR_BASE
                    }
                    className={d.proximo ? "cursor-pointer" : undefined}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {temGasto ? (
        <div className="mt-2 space-y-0.5 text-sm text-muted-foreground">
          {dados.maior ? (
            <p>
              <span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ backgroundColor: COR_MAIOR }} />
              Maior gasto: <strong className="text-foreground">{nomeCompleto(dados.maior, dados)}</strong>{" "}
              ({formatadorMoeda.format(dados.maior.valor)})
            </p>
          ) : null}
          {dados.menor ? (
            <p>
              <span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ backgroundColor: COR_MENOR }} />
              Menor gasto: <strong className="text-foreground">{nomeCompleto(dados.menor, dados)}</strong>{" "}
              ({formatadorMoeda.format(dados.menor.valor)})
            </p>
          ) : null}
          {semGasto > 0 ? <p>{semGasto} sem gasto neste recorte.</p> : null}
        </div>
      ) : !semAnos ? (
        <p className="mt-2 text-sm text-muted-foreground">Sem gastos confirmados neste recorte.</p>
      ) : null}
    </Surface>
  );
}
