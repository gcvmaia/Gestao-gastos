"use client";

import { useEffect, useState } from "react";
import { FilterPill } from "@/components/shared/FilterPill";
import { IndicatorHeroBar } from "@/components/shared/IndicatorBar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AnaliseDetalhada as Analise } from "@/lib/resumo/analise-detalhada";
import type { ResumoPayload } from "@/lib/resumo/calculos";
import type { Insights } from "@/lib/resumo/insights";
import { AnaliseResumo, type OpcaoMeta } from "./AnaliseResumo";
import { DonutCategorias } from "./DonutCategorias";
import { GastoPorPeriodo } from "./GastoPorPeriodo";
import { rotuloDiaMesAno, SeletorDiaMesAno } from "./SeletorDiaMesAno";
import { TabelaCategoriaSubcategoria } from "./TabelaCategoriaSubcategoria";

const formatadorMoeda = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

type ResumoResposta = ResumoPayload & {
  analise: Analise;
  insights: Insights;
  opcoesMetas: OpcaoMeta[];
  anosDisponiveis: string[];
};

export function ResumoScreen() {
  const [periodoDe, setPeriodoDe] = useState("");
  const [periodoAte, setPeriodoAte] = useState("");
  const [ano, setAno] = useState("");
  const [mes, setMes] = useState("");
  const [dia, setDia] = useState("");
  const [resumo, setResumo] = useState<ResumoResposta | null>(null);
  const [recarga, setRecarga] = useState(0);

  useEffect(() => {
    const params = new URLSearchParams();
    if (periodoDe) params.set("periodoDe", periodoDe);
    if (periodoAte) params.set("periodoAte", periodoAte);
    if (ano) params.set("ano", ano);
    if (mes) params.set("mes", mes);
    if (dia) params.set("dia", dia);

    fetch(`/api/resumo?${params.toString()}`)
      .then((r) => r.json())
      .then(setResumo);
  }, [periodoDe, periodoAte, ano, mes, dia, recarga]);

  const temFiltroData = Boolean(ano || mes || dia);
  const temIntervalo = Boolean(periodoDe || periodoAte);

  const periodoLabel = temFiltroData
    ? rotuloDiaMesAno(dia, mes, ano)
    : temIntervalo
      ? `${periodoDe || "…"} – ${periodoAte || "…"}`
      : "Período";

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Resumo</h1>
        <FilterPill label={periodoLabel} ativo={temFiltroData || temIntervalo} align="end">
          <div className="space-y-3">
            <SeletorDiaMesAno
              dia={dia}
              mes={mes}
              ano={ano}
              anos={resumo?.anosDisponiveis ?? []}
              onDia={setDia}
              onMes={setMes}
              onAno={setAno}
            />
            <p className="text-sm text-muted-foreground">Ou escolha um intervalo:</p>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-sm">De</Label>
                <Input
                  type="date"
                  value={periodoDe}
                  onChange={(e) => setPeriodoDe(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-sm">Até</Label>
                <Input
                  type="date"
                  value={periodoAte}
                  onChange={(e) => setPeriodoAte(e.target.value)}
                />
              </div>
            </div>
            {temFiltroData || temIntervalo ? (
              <button
                type="button"
                className="text-sm text-muted-foreground underline-offset-2 hover:underline"
                onClick={() => {
                  setDia("");
                  setMes("");
                  setAno("");
                  setPeriodoDe("");
                  setPeriodoAte("");
                }}
              >
                Limpar filtros
              </button>
            ) : null}
          </div>
        </FilterPill>
      </div>

      {resumo && resumo.transparencia.naoConfirmadas > 0 ? (
        <p className="mt-2 rounded-md bg-amber-100 px-3 py-2 text-base text-amber-900">
          {resumo.transparencia.naoConfirmadas} transações ainda não confirmadas não entram
          nesse resumo.
        </p>
      ) : null}

      {resumo ? (
        <>
          <div className="mt-4">
            <IndicatorHeroBar
              itens={[
                {
                  chave: "receita",
                  label: "Receita total",
                  valor: formatadorMoeda.format(resumo.indicadores.receitaTotal),
                },
                {
                  chave: "saldo",
                  label: "Saldo líquido",
                  valor: formatadorMoeda.format(resumo.indicadores.saldoLiquido),
                },
                {
                  chave: "media",
                  label: "Média mensal de gasto",
                  valor: formatadorMoeda.format(resumo.indicadores.mediaMensalGasto),
                },
              ]}
              destaque={{
                label: "Total gasto",
                valor: formatadorMoeda.format(resumo.indicadores.totalGasto),
              }}
            />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <DonutCategorias donutGeral={resumo.donut} anos={resumo.anosDisponiveis} />
            {/* key: ao mudar o filtro geral, o gráfico recomeça a partir dele. */}
            <GastoPorPeriodo key={`${ano}-${mes}`} anoGlobal={ano} mesGlobal={mes} />
          </div>

          <div className="mt-4">
            <TabelaCategoriaSubcategoria arvore={resumo.arvore} />
          </div>

          <div className="mt-4">
            <AnaliseResumo
              analise={resumo.analise}
              insights={resumo.insights}
              opcoesMetas={resumo.opcoesMetas}
              onMetasAlteradas={() => setRecarga((n) => n + 1)}
            />
          </div>
        </>
      ) : (
        <p className="mt-8 text-base text-muted-foreground">Carregando...</p>
      )}
    </div>
  );
}
