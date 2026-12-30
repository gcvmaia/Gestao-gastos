"use client";

import { formatadorMoeda } from "@/lib/client/moeda";
import {
  ChartLine,
  ChartPie,
  CreditCard,
  Repeat,
  Scale,
  Target,
  Wallet,
} from "lucide-react";
import { useEffect, useState } from "react";
import { FilterPill } from "@/components/shared/FilterPill";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ResumoPayload } from "@/lib/resumo/calculos";
import type { Insights } from "@/lib/resumo/insights";
import { useCartoes } from "@/components/shared/CartoesProvider";
import { SeletorCartao } from "@/components/shared/SeletorCartao";
import type { Recorrencia } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CartaoRecolhivel } from "./CartaoRecolhivel";
import { Comparacao } from "./Comparacao";
import { ativos, Recorrencias, totalNoMes } from "./Recorrencias";
import { intervalo } from "./VerResumo";
import { DonutCategorias } from "./DonutCategorias";
import { GastoPorPeriodo } from "./GastoPorPeriodo";
import { Metas, type OpcaoMeta } from "./Metas";
import { ReceitaGasto } from "./ReceitaGasto";
import { rotuloDiaMesAno, SeletorDiaMesAno } from "./SeletorDiaMesAno";

type ResumoResposta = ResumoPayload & {
  insights: Insights;
  opcoesMetas: OpcaoMeta[];
  anosDisponiveis: string[];
};

const BLOCOS = [
  { id: "categorias", titulo: "Categorias", icone: ChartPie },
  { id: "periodo", titulo: "Período", icone: ChartLine },
  { id: "comparacao", titulo: "Comparação", icone: Scale },
  { id: "receita", titulo: "Receita", icone: Wallet },
  { id: "parcelas", titulo: "Parcelas", icone: CreditCard },
  { id: "fixos", titulo: "Fixos", icone: Repeat },
  { id: "metas", titulo: "Metas", icone: Target },
] as const;
type Bloco = (typeof BLOCOS)[number]["id"];
const CHAVE_BLOCOS = "gg:resumo-ocultos";

export function ResumoScreen() {
  const [periodoDe, setPeriodoDe] = useState("");
  const [periodoAte, setPeriodoAte] = useState("");
  const [ano, setAno] = useState("");
  const [mes, setMes] = useState("");
  const [dia, setDia] = useState("");
  const [resumo, setResumo] = useState<ResumoResposta | null>(null);
  const [recarga, setRecarga] = useState(0);
  const { cartaoId } = useCartoes();
  const [ocultos, setOcultos] = useState<string[]>([]);
  const [planos, setPlanos] = useState<Recorrencia[]>([]);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setOcultos(JSON.parse(localStorage.getItem(CHAVE_BLOCOS) ?? "[]"));
    } catch {}
  }, []);

  useEffect(() => {
    fetch("/api/recorrencias")
      .then((r) => (r.ok ? r.json() : []))
      .then(setPlanos);
  }, [recarga]);

  function alternarBloco(id: Bloco) {
    const novo = ocultos.includes(id) ? ocultos.filter((o) => o !== id) : [...ocultos, id];
    setOcultos(novo);
    try {
      localStorage.setItem(CHAVE_BLOCOS, JSON.stringify(novo));
    } catch {}
  }

  useEffect(() => {
    const params = new URLSearchParams();
    if (periodoDe) params.set("periodoDe", periodoDe);
    if (periodoAte) params.set("periodoAte", periodoAte);
    if (ano) params.set("ano", ano);
    if (mes) params.set("mes", mes);
    if (dia) params.set("dia", dia);
    if (cartaoId) params.set("cartaoId", cartaoId);

    fetch(`/api/resumo?${params.toString()}`)
      .then((r) => r.json())
      .then(setResumo);
  }, [periodoDe, periodoAte, ano, mes, dia, recarga, cartaoId]);

  const temFiltroData = Boolean(ano || mes || dia);
  const temIntervalo = Boolean(periodoDe || periodoAte);

  const periodoLabel = temFiltroData
    ? rotuloDiaMesAno(dia, mes, ano)
    : temIntervalo
      ? `${periodoDe || "…"} – ${periodoAte || "…"}`
      : "Período";

  const moeda = formatadorMoeda.format;
  const recarregar = () => setRecarga((n) => n + 1);
  const parcelas = ativos(planos, "parcela", cartaoId);
  const fixos = ativos(planos, "fixo", cartaoId);

  function bloco(id: Bloco, valor: string | undefined, conteudo: React.ReactNode, aberto = false) {
    if (ocultos.includes(id)) return null;
    const b = BLOCOS.find((x) => x.id === id)!;
    return (
      <CartaoRecolhivel titulo={b.titulo} icone={b.icone} valor={valor} abertoInicial={aberto}>
        {conteudo}
      </CartaoRecolhivel>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">Resumo</h1>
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
      <div className="mt-2 empty:hidden">
        <SeletorCartao />
      </div>

      <div className="mt-3 flex justify-between gap-0.5 rounded-full bg-muted p-1" aria-label="Blocos na tela">
        {BLOCOS.map((b) => {
          const visivel = !ocultos.includes(b.id);
          const Icone = b.icone;
          return (
            <button
              key={b.id}
              type="button"
              aria-pressed={visivel}
              aria-label={b.titulo}
              title={b.titulo}
              onClick={() => alternarBloco(b.id)}
              className={cn(
                "flex h-9 flex-1 items-center justify-center rounded-full transition-colors",
                visivel ? "bg-background text-primary shadow-sm" : "text-muted-foreground/60"
              )}
            >
              <Icone className="h-4 w-4" />
            </button>
          );
        })}
      </div>

      {resumo && resumo.transparencia.naoConfirmadas > 0 ? (
        <p className="mt-2 rounded-md bg-amber-100 px-3 py-2 text-sm text-amber-900">
          {resumo.transparencia.naoConfirmadas === 1
            ? "1 pendente fica de fora."
            : `${resumo.transparencia.naoConfirmadas} pendentes ficam de fora.`}
        </p>
      ) : null}

      {resumo ? (
        <>
          <p className="mt-3 text-sm text-muted-foreground">
            Total gasto{" "}
            <strong className="text-base text-foreground tabular-nums">
              {moeda(resumo.indicadores.totalGasto)}
            </strong>
            {" · "}média {moeda(resumo.indicadores.mediaMensalGasto)}/mês
          </p>
          <div className="mt-3 grid grid-cols-[minmax(0,1fr)] items-start gap-3 lg:grid-cols-2">
            {bloco(
              "categorias",
              resumo.donut[0]?.nome,
              <DonutCategorias
                donutGeral={resumo.donut}
                anos={resumo.anosDisponiveis}
                cartaoId={cartaoId}
                periodoGeral={
                  temFiltroData ? intervalo(ano, mes, dia) : { de: periodoDe, ate: periodoAte }
                }
              />,
              true
            )}
            {bloco(
              "periodo",
              undefined,
              // key: ao mudar o filtro, o gráfico recomeça a partir dele.
              <GastoPorPeriodo
                key={`${ano}-${mes}-${cartaoId}`}
                anoGlobal={ano}
                mesGlobal={mes}
                cartaoId={cartaoId}
              />
            )}
            {bloco(
              "comparacao",
              resumo.insights.comparacao.percentual === null
                ? undefined
                : `${resumo.insights.comparacao.delta > 0 ? "▲" : "▼"} ${Math.abs(resumo.insights.comparacao.percentual).toFixed(0)}%`,
              <Comparacao dados={resumo.insights.comparacao} />
            )}
            {bloco(
              "receita",
              `saldo ${moeda(resumo.indicadores.saldoLiquido)}`,
              <ReceitaGasto
                receita={resumo.indicadores.receitaTotal}
                gasto={resumo.indicadores.totalGasto}
              />
            )}
            {bloco(
              "parcelas",
              `${moeda(totalNoMes(parcelas))} no mês`,
              <Recorrencias tipo="parcela" planos={parcelas} onAlterado={recarregar} />
            )}
            {bloco(
              "fixos",
              `${moeda(totalNoMes(fixos))} no mês`,
              <Recorrencias tipo="fixo" planos={fixos} onAlterado={recarregar} />
            )}
            {bloco(
              "metas",
              resumo.insights.metas.alertas > 0 ? `${resumo.insights.metas.alertas} em alerta` : undefined,
              <Metas insights={resumo.insights} opcoes={resumo.opcoesMetas} onAlterou={recarregar} />
            )}
          </div>
        </>
      ) : (
        <p className="mt-8 text-sm text-muted-foreground">Carregando...</p>
      )}
    </div>
  );
}
