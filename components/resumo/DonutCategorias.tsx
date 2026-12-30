"use client";

import { formatadorMoeda } from "@/lib/client/moeda";
import { ChevronLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { DynamicIcon } from "@/components/shared/DynamicIcon";
import { FilterPill } from "@/components/shared/FilterPill";
import type { ResumoPayload } from "@/lib/resumo/calculos";
import { intervalo, VerResumo, type Periodo } from "./VerResumo";
import { rotuloDiaMesAno, SeletorDiaMesAno } from "./SeletorDiaMesAno";

type Donut = ResumoPayload["donut"];
type ItemDonut = { id: string; nome: string; valor: number; cor: string; icone?: string };

function misturarComBranco(hex: string, quantidade: number): string {
  const num = Number.parseInt(hex.replace("#", ""), 16);
  const r = (num >> 16) & 0xff;
  const g = (num >> 8) & 0xff;
  const b = num & 0xff;
  const mesclar = (c: number) => Math.round(c + (255 - c) * quantidade);
  return `rgb(${mesclar(r)}, ${mesclar(g)}, ${mesclar(b)})`;
}

/** Nível 1: categorias (cor própria). Ao clicar numa fatia, entra no nível 2:
 * subcategorias daquela categoria (tons derivados da cor da categoria, ícone
 * na legenda). Drill-down é navegação local.
 *
 * Filtro próprio (Dia/Mês/Ano): vazio = acompanha o filtro geral do Resumo;
 * preenchido = busca os dados daquele período só pra este gráfico. */
export function DonutCategorias({
  donutGeral,
  anos,
  cartaoId,
  periodoGeral,
}: {
  cartaoId: string;
  periodoGeral: Periodo;
  donutGeral: Donut;
  anos: string[];
}) {
  const [dia, setDia] = useState("");
  const [mes, setMes] = useState("");
  const [ano, setAno] = useState("");
  const [donutProprio, setDonutProprio] = useState<Donut | null>(null);
  const [categoriaAtivaId, setCategoriaAtivaId] = useState<string | null>(null);

  const temFiltroProprio = Boolean(dia || mes || ano);

  useEffect(() => {
    if (!temFiltroProprio) return;
    const q = new URLSearchParams();
    if (ano) q.set("ano", ano);
    if (mes) q.set("mes", mes);
    if (dia) q.set("dia", dia);
    if (cartaoId) q.set("cartaoId", cartaoId);
    let cancelado = false;
    fetch(`/api/resumo?${q.toString()}`)
      .then((r) => r.json())
      .then((r: { donut: Donut }) => {
        if (!cancelado) setDonutProprio(r.donut);
      });
    return () => {
      cancelado = true;
    };
  }, [dia, mes, ano, temFiltroProprio, cartaoId]);

  const donut = temFiltroProprio ? (donutProprio ?? []) : donutGeral;
  const categoriaAtiva = donut.find((c) => c.categoriaId === categoriaAtivaId) ?? null;

  const filtro = (
    <FilterPill
      label={temFiltroProprio ? rotuloDiaMesAno(dia, mes, ano) : "Período do gráfico"}
      ativo={temFiltroProprio}
      align="end"
    >
      <div className="space-y-3">
        <SeletorDiaMesAno
          dia={dia}
          mes={mes}
          ano={ano}
          anos={anos}
          onDia={setDia}
          onMes={setMes}
          onAno={setAno}
        />
        <p className="text-sm text-muted-foreground">
          Sem escolher nada, o gráfico segue o filtro geral da tela.
        </p>
        {temFiltroProprio ? (
          <button
            type="button"
            className="text-sm text-muted-foreground underline-offset-2 hover:underline"
            onClick={() => {
              setDia("");
              setMes("");
              setAno("");
              setCategoriaAtivaId(null);
            }}
          >
            Voltar ao filtro geral
          </button>
        ) : null}
      </div>
    </FilterPill>
  );

  const cabecalho = (
    <div className="mb-2 flex items-center justify-between gap-2 text-base font-medium">
      {categoriaAtiva ? (
        <button
          type="button"
          onClick={() => setCategoriaAtivaId(null)}
          className="flex items-center gap-1 text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="h-4 w-4" /> {categoriaAtiva.nome}
        </button>
      ) : (
        <span />
      )}
      {filtro}
    </div>
  );

  if (donut.length === 0) {
    return (
      <>
        {cabecalho}
        <div className="flex h-56 items-center justify-center text-center text-base text-muted-foreground">
          Sem gastos confirmados no período.
        </div>
      </>
    );
  }

  const dados: ItemDonut[] = categoriaAtiva
    ? categoriaAtiva.subcategorias.map((s, i) => ({
        id: s.subcategoriaId,
        nome: s.nome,
        valor: s.valor,
        cor: misturarComBranco(
          categoriaAtiva.cor,
          0.15 + (categoriaAtiva.subcategorias.length <= 1 ? 0 : i / (categoriaAtiva.subcategorias.length - 1)) * 0.55
        ),
        icone: s.icone,
      }))
    : donut.map((c) => ({ id: c.categoriaId, nome: c.nome, valor: c.valor, cor: c.cor }));

  return (
    <>
      {cabecalho}
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={dados}
              dataKey="valor"
              nameKey="nome"
              innerRadius={55}
              outerRadius={85}
              paddingAngle={dados.length > 1 ? 2 : 0}
              isAnimationActive={false}
              onClick={(_data, index) => {
                if (!categoriaAtiva) setCategoriaAtivaId(dados[index].id);
              }}
            >
              {dados.map((d) => (
                <Cell
                  key={d.id}
                  fill={d.cor}
                  className={categoriaAtiva ? undefined : "cursor-pointer"}
                />
              ))}
            </Pie>
            <Tooltip formatter={(valor) => formatadorMoeda.format(Number(valor))} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-2 space-y-1 text-base">
        {dados.map((d) => (
          <li key={d.id} className="flex items-center gap-2">
            {d.icone ? (
              <DynamicIcon name={d.icone} className="h-3.5 w-3.5 text-muted-foreground" />
            ) : (
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: d.cor }} />
            )}
            <span className="flex-1">{d.nome}</span>
            <span className="text-muted-foreground">{formatadorMoeda.format(d.valor)}</span>
          </li>
        ))}
      </ul>
      <VerResumo
        {...(temFiltroProprio ? intervalo(ano, mes, dia) : periodoGeral)}
        categoriaId={categoriaAtiva?.categoriaId ?? null}
        cartaoId={cartaoId}
      />
    </>
  );
}
