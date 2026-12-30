"use client";

import { esconderValores, formatadorMoeda } from "@/lib/client/moeda";
import { ArrowDown, ArrowUp } from "lucide-react";
import { addMonths, addWeeks, endOfMonth, endOfWeek, format, startOfMonth, startOfWeek } from "date-fns";
import { useState } from "react";
import { toast } from "sonner";
import { BotaoLixeira } from "@/components/shared/BotaoLixeira";
import { Surface } from "@/components/shared/Surface";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { lerErro } from "@/lib/client/erros";
import type { AnaliseDetalhada as Analise } from "@/lib/resumo/analise-detalhada";
import type { Insights, MetaProgresso, StatusMeta } from "@/lib/resumo/insights";
import { AnaliseDetalhada } from "./AnaliseDetalhada";
import { classeSelect } from "./SeletorDiaMesAno";

const dinheiro = (v: number) => formatadorMoeda.format(v);
const pct = (n: number, casas = 0) => `${n.toFixed(casas).replace(".", ",")}%`;

export type OpcaoMeta = { id: string; nome: string; subcategorias: { id: string; nome: string }[] };

const ESTILO_STATUS: Record<StatusMeta | "sem_meta", { rotulo: string; classe: string }> = {
  ok: { rotulo: "No caminho", classe: "bg-green-100 text-green-800" },
  atencao: { rotulo: "Apertado", classe: "bg-amber-100 text-amber-900" },
  fora: { rotulo: "Fora do caminho", classe: "bg-red-100 text-red-800" },
  estourou: { rotulo: "Passou do limite", classe: "bg-red-100 text-red-800" },
  concluida: { rotulo: "Cumprida", classe: "bg-green-100 text-green-800" },
  falhou: { rotulo: "Não cumprida", classe: "bg-red-100 text-red-800" },
  futura: { rotulo: "Ainda não começou", classe: "bg-muted text-muted-foreground" },
  sem_meta: { rotulo: "Sem meta", classe: "bg-muted text-muted-foreground" },
};

function ChipStatus({ status }: { status: StatusMeta | "sem_meta" }) {
  const e = ESTILO_STATUS[status];
  return <span className={"rounded-full px-2 py-0.5 text-xs font-medium " + e.classe}>{e.rotulo}</span>;
}

type Aba = "visao" | "comparacao" | "fora" | "recorrentes" | "metas" | "categoria";

// Gasto subir = ruim (vermelho); gasto cair = bom (verde).
const corGasto = (delta: number) =>
  delta > 0 ? "text-red-700" : delta < 0 ? "text-green-700" : "text-muted-foreground";

function Variacao({ delta, percentual }: { delta: number; percentual: number | null }) {
  if (Math.abs(delta) < 0.005) return <span className="text-muted-foreground">igual</span>;
  const Seta = delta > 0 ? ArrowUp : ArrowDown;
  return (
    <span className={"inline-flex items-center gap-0.5 " + corGasto(delta)}>
      <Seta className="h-3.5 w-3.5" />
      {dinheiro(Math.abs(delta))}
      {percentual !== null ? ` (${pct(Math.abs(percentual))})` : ""}
    </span>
  );
}

function Cartao({
  titulo,
  valor,
  sub,
}: {
  titulo: string;
  valor: React.ReactNode;
  sub?: React.ReactNode;
}) {
  return (
    <Surface className="space-y-1 p-3">
      <p className="text-sm text-muted-foreground">{titulo}</p>
      <p className="text-base font-semibold">{valor}</p>
      {sub ? <p className="text-sm text-muted-foreground">{sub}</p> : null}
    </Surface>
  );
}

export function AnaliseResumo({
  analise,
  insights,
  opcoesMetas,
  onMetasAlteradas,
}: {
  analise: Analise;
  insights: Insights;
  opcoesMetas: OpcaoMeta[];
  onMetasAlteradas: () => void;
}) {
  const [aba, setAba] = useState<Aba>("visao");

  if (insights.vazio) {
    return (
      <Surface>
        <h2 className="mb-2 text-base font-medium">Análise</h2>
        <p className="text-base text-muted-foreground">Importe um extrato pra ver a análise.</p>
      </Surface>
    );
  }

  const { poupanca, projecao, recorrentes, comparacao, foraDoPadrao, metas } = insights;
  const deltaPoupanca =
    poupanca.atual.taxa !== null && poupanca.anterior.taxa !== null
      ? poupanca.atual.taxa - poupanca.anterior.taxa
      : null;
  const nFora = foraDoPadrao.itens.length + foraDoPadrao.novos.length;

  const abas: { id: Aba; rotulo: string; badge?: number }[] = [
    { id: "visao", rotulo: "Visão geral" },
    { id: "comparacao", rotulo: "Comparação" },
    { id: "fora", rotulo: "Fora do padrão", badge: nFora },
    { id: "recorrentes", rotulo: "Recorrentes" },
    { id: "metas", rotulo: "Metas", badge: metas.alertas },
    { id: "categoria", rotulo: "Por categoria" },
  ];

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Cartao
          titulo="Taxa de poupança"
          valor={poupanca.atual.taxa !== null ? pct(poupanca.atual.taxa) : "—"}
          sub={
            poupanca.atual.taxa === null ? (
              "Sem receita confirmada no período"
            ) : (
              <>
                Sobrou {dinheiro(poupanca.atual.sobra)}
                {deltaPoupanca !== null ? (
                  <span className={deltaPoupanca >= 0 ? " text-green-700" : " text-red-700"}>
                    {" "}
                    · {deltaPoupanca >= 0 ? "▲" : "▼"} {Math.abs(deltaPoupanca).toFixed(0)} p.p.
                  </span>
                ) : null}
              </>
            )
          }
        />
        <Cartao
          titulo="Projeção de gastos"
          valor={projecao ? dinheiro(projecao.projetado) : "—"}
          sub={
            projecao ? (
              <span className="space-y-1">
                <span className="block">
                  {projecao.mesRotulo}
                  {projecao.encerrado ? " (encerrado)" : ", no ritmo atual"}
                  {projecao.teto !== null ? ` · teto ${dinheiro(projecao.teto)}` : ""}
                </span>
                <ChipStatus status={projecao.status} />
              </span>
            ) : (
              "Sem dados suficientes"
            )
          }
        />
        <Cartao
          titulo="Contas recorrentes"
          valor={recorrentes.itens.length ? `${dinheiro(recorrentes.totalMensal)}/mês` : "—"}
          sub={
            recorrentes.itens.length
              ? `${recorrentes.itens.length} ${recorrentes.itens.length === 1 ? "conta" : "contas"} recorrentes${
                  recorrentes.percentualDoGasto !== null
                    ? ` · ${pct(recorrentes.percentualDoGasto)} do gasto médio`
                    : ""
                }`
              : "Nenhuma detectada ainda"
          }
        />
        <Cartao
          titulo="Vs. período anterior"
          valor={
            comparacao.percentual !== null ? (
              <span className={corGasto(comparacao.delta)}>
                {comparacao.delta > 0 ? "▲" : comparacao.delta < 0 ? "▼" : ""}{" "}
                {pct(Math.abs(comparacao.percentual))}
              </span>
            ) : (
              "—"
            )
          }
          sub={
            comparacao.percentual !== null
              ? `${dinheiro(comparacao.totalAtual)} vs ${dinheiro(comparacao.totalAnterior)} em ${comparacao.anteriorRotulo}`
              : `Sem gastos em ${comparacao.anteriorRotulo}`
          }
        />
      </div>

      <SituacaoMetas insights={insights} onVerMetas={() => setAba("metas")} />

      <Surface>
        <div className="mb-3 flex flex-wrap gap-1 border-b pb-2">
          {abas.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setAba(a.id)}
              className={
                "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-base " +
                (aba === a.id
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground")
              }
            >
              {a.rotulo}
              {a.badge ? (
                <span
                  className={
                    "rounded-full px-1.5 text-xs " +
                    (aba === a.id ? "bg-white/25" : "bg-amber-200 text-amber-900")
                  }
                >
                  {a.badge}
                </span>
              ) : null}
            </button>
          ))}
        </div>

        {aba === "visao" ? <VisaoGeral analise={analise} insights={insights} /> : null}
        {aba === "comparacao" ? <AbaComparacao insights={insights} /> : null}
        {aba === "fora" ? <AbaForaDoPadrao insights={insights} /> : null}
        {aba === "recorrentes" ? <AbaRecorrentes insights={insights} /> : null}
        {aba === "metas" ? (
          <AbaMetas insights={insights} opcoes={opcoesMetas} onAlterou={onMetasAlteradas} />
        ) : null}
        {aba === "categoria" ? <AnaliseDetalhada analise={analise} semMoldura /> : null}
      </Surface>
    </div>
  );
}

// ---------- Visão geral ----------

function VisaoGeral({ analise, insights }: { analise: Analise; insights: Insights }) {
  const { poupanca, projecao } = insights;
  return (
    <div className="space-y-3">
      {analise.vazio ? (
        <p className="text-base text-muted-foreground">Sem gastos confirmados no período.</p>
      ) : (
        analise.introducao.map((p, i) => (
          <p key={i} className="text-base leading-relaxed text-muted-foreground">
            {p}
          </p>
        ))
      )}

      {projecao ? (
        <div className="space-y-2">
          <p className="text-base leading-relaxed text-muted-foreground">
            <strong className="text-foreground">Projeção de gastos de {projecao.mesRotulo}:</strong>{" "}
            {esconderValores(projecao.mensagem)}
            {projecao.mediaAnteriores !== null
              ? ` Média dos ${projecao.mesesBase === 1 ? "mês anterior" : `${projecao.mesesBase} meses anteriores`}: ${dinheiro(projecao.mediaAnteriores)}.`
              : ""}
          </p>
          {projecao.teto !== null && projecao.teto > 0 ? <BarraCaminho projecao={projecao} /> : null}
        </div>
      ) : null}

      <div>
        <p className="mb-1.5 text-sm font-medium">Poupança nos últimos 6 meses</p>
        <div className="grid grid-cols-6 gap-2">
          {poupanca.serie.map((p) => {
            const t = p.taxa;
            const altura = t === null ? 0 : Math.max(Math.min(t, 100), 0);
            return (
              <div key={p.rotulo} className="text-center text-sm">
                <div className="flex h-16 items-end justify-center rounded bg-muted/50">
                  <div
                    className={"w-full rounded " + (t !== null && t < 0 ? "bg-red-400" : "bg-green-600")}
                    style={{ height: `${altura}%` }}
                  />
                </div>
                <div className="mt-1 text-muted-foreground">{p.rotulo}</div>
                <div>{t !== null ? pct(t) : "—"}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ---------- Comparação ----------

function AbaComparacao({ insights }: { insights: Insights }) {
  const c = insights.comparacao;
  const linhas = c.linhas.filter((l) => l.atual > 0 || l.anterior > 0);
  return (
    <div className="space-y-3">
      <p className="text-base leading-relaxed text-muted-foreground">{c.resumo}</p>
      {linhas.length > 0 ? (
        <div className="divide-y rounded-lg border">
          <div className="grid grid-cols-[1fr_auto_auto_auto] gap-3 px-3 py-2 text-sm text-muted-foreground">
            <span>Categoria</span>
            <span className="w-24 text-right">{c.anteriorRotulo}</span>
            <span className="w-24 text-right">{c.atualRotulo}</span>
            <span className="w-36 text-right">Variação</span>
          </div>
          {linhas.map((l) => (
            <div key={l.categoriaId} className="px-3 py-2 text-base">
              <div className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-3">
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: l.cor }} />
                  {l.nome}
                </span>
                <span className="w-24 text-right text-muted-foreground">{dinheiro(l.anterior)}</span>
                <span className="w-24 text-right">{dinheiro(l.atual)}</span>
                <span className="w-36 text-right">
                  <Variacao delta={l.delta} percentual={l.percentual} />
                </span>
              </div>
              {l.motivo ? (
                <p className="pl-[18px] text-sm text-muted-foreground">{l.motivo}</p>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

// ---------- Fora do padrão ----------

function AbaForaDoPadrao({ insights }: { insights: Insights }) {
  const { itens, novos } = insights.foraDoPadrao;
  if (itens.length === 0 && novos.length === 0) {
    return (
      <p className="text-base text-muted-foreground">
        Nada fora do padrão em {insights.periodo.atual}. Os gastos ficaram dentro do que é
        normal pra cada fornecedor e categoria.
      </p>
    );
  }
  return (
    <div className="space-y-4">
      <div>
        <p className="mb-1.5 text-sm font-medium">Gastos muito acima do normal</p>
        {itens.length === 0 ? (
          <p className="text-base text-muted-foreground">Nenhum.</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {itens.map((i) => (
              <li key={i.id} className="px-3 py-2 text-base">
                <div className="flex items-baseline gap-2">
                  <span className="flex-1">
                    {i.fornecedor} <span className="text-muted-foreground">· {i.categoria}</span>
                  </span>
                  <span className="font-medium text-red-700">{dinheiro(i.valor)}</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  {i.data.split("-").reverse().join("/")} · {i.vezes.toFixed(1).replace(".", ",")}x o
                  valor típico {i.base} ({dinheiro(i.tipico)})
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div>
        <p className="mb-1.5 text-sm font-medium">Fornecedores que apareceram pela primeira vez</p>
        {novos.length === 0 ? (
          <p className="text-base text-muted-foreground">Nenhum.</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {novos.map((n) => (
              <li key={n.fornecedor} className="flex items-baseline gap-2 px-3 py-2 text-base">
                <span className="flex-1">
                  {n.fornecedor} <span className="text-muted-foreground">· {n.categoria}</span>
                </span>
                <span className="text-muted-foreground">
                  {dinheiro(n.total)} · {n.quantidade} {n.quantidade === 1 ? "transação" : "transações"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

// ---------- Recorrentes ----------

function AbaRecorrentes({ insights }: { insights: Insights }) {
  const r = insights.recorrentes;
  if (r.itens.length === 0) {
    return (
      <p className="text-base text-muted-foreground">
        Ainda não detectei gastos fixos. Um fornecedor entra aqui quando aparece em pelo menos 3
        meses, com valor parecido e cerca de uma vez por mês.
      </p>
    );
  }
  const faltam = r.itens.filter((i) => !i.apareceuNoPeriodo);
  return (
    <div className="space-y-3">
      <p className="text-base leading-relaxed text-muted-foreground">
        Seus gastos fixos somam cerca de <strong className="text-foreground">{dinheiro(r.totalMensal)}</strong>{" "}
        por mês
        {r.percentualDoGasto !== null ? `, ${pct(r.percentualDoGasto)} do seu gasto mensal médio` : ""}.
        {faltam.length > 0
          ? ` Em ${insights.periodo.atual} ainda não apareceu: ${faltam.map((f) => f.nome).join(", ")}.`
          : ""}
      </p>
      <ul className="divide-y rounded-lg border">
        {r.itens.map((i) => (
          <li key={i.fornecedorId} className="flex items-baseline gap-2 px-3 py-2 text-base">
            <span className="flex-1">
              {i.nome} <span className="text-muted-foreground">· {i.categoria}</span>
            </span>
            <span className="text-muted-foreground">{i.meses} meses</span>
            <span className="w-28 text-right">{dinheiro(i.valorTipico)}</span>
            <span
              className={
                "w-24 text-right text-sm " + (i.apareceuNoPeriodo ? "text-green-700" : "text-amber-700")
              }
            >
              {i.apareceuNoPeriodo ? "já veio" : "ainda não veio"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}


// ---------- Situação / caminho do mês ----------

function SituacaoMetas({ insights, onVerMetas }: { insights: Insights; onVerMetas: () => void }) {
  const { situacao, metas } = insights;
  const emAndamento = metas.itens.filter((i) => i.fase === "andamento");
  const cor =
    situacao.nivel === "fora"
      ? "border-red-300 bg-red-50"
      : situacao.nivel === "atencao"
        ? "border-amber-300 bg-amber-50"
        : situacao.nivel === "ok"
          ? "border-green-300 bg-green-50"
          : "border-border-strong bg-surface-2";

  return (
    <div className={"rounded-xl border p-3 " + cor}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-base font-medium">{esconderValores(situacao.titulo)}</p>
        <button
          type="button"
          onClick={onVerMetas}
          className="text-sm text-muted-foreground underline-offset-2 hover:underline"
        >
          {situacao.nivel === "sem_metas" ? "Criar metas" : "Ver / editar metas"}
        </button>
      </div>
      {emAndamento.length > 0 ? (
        <ul className="mt-2 space-y-1.5">
          {emAndamento.slice(0, 5).map((m) => (
            <li key={m.id} className="flex flex-wrap items-baseline gap-x-2 text-base">
              <ChipStatus status={m.status} />
              <strong>{m.nome}</strong>
              <span className="text-muted-foreground">{esconderValores(m.mensagem)}</span>
            </li>
          ))}
          {emAndamento.length > 5 ? (
            <li className="text-sm text-muted-foreground">
              + {emAndamento.length - 5} metas na aba Metas
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  );
}

/** Barra do mês: quanto já gastou, onde deveria estar hoje (traço) e onde vai terminar (ponto). */
function BarraCaminho({ projecao }: { projecao: NonNullable<Insights["projecao"]> }) {
  const teto = projecao.teto ?? 0;
  const escala = Math.max(teto, projecao.projetado, projecao.gastoAteAgora) * 1.05;
  const x = (v: number) => `${Math.min((v / escala) * 100, 100)}%`;
  const corBarra =
    projecao.status === "ok" || projecao.status === "concluida"
      ? "bg-green-600"
      : projecao.status === "atencao"
        ? "bg-amber-500"
        : "bg-red-600";
  return (
    <div>
      <div className="relative h-3 rounded-full bg-muted">
        <div
          className={"absolute inset-y-0 left-0 rounded-full " + corBarra}
          style={{ width: x(projecao.gastoAteAgora) }}
        />
        {projecao.esperadoAteAgora !== null ? (
          <div
            className="absolute -inset-y-1 w-0.5 bg-foreground"
            style={{ left: x(projecao.esperadoAteAgora) }}
            title="Onde você deveria estar hoje"
          />
        ) : null}
        <div
          className="absolute -top-0.5 h-4 w-0.5 bg-red-700/70"
          style={{ left: x(teto) }}
          title="Teto"
        />
      </div>
      <div className="mt-1 flex flex-wrap gap-x-4 text-sm text-muted-foreground">
        <span>Gasto: {dinheiro(projecao.gastoAteAgora)}</span>
        {projecao.esperadoAteAgora !== null ? (
          <span>Esperado até hoje (traço preto): {dinheiro(projecao.esperadoAteAgora)}</span>
        ) : null}
        <span>Teto (traço vermelho): {dinheiro(teto)}</span>
        {projecao.limiteDiarioRestante !== null ? (
          <span>Pode gastar {dinheiro(projecao.limiteDiarioRestante)} por dia daqui pra frente</span>
        ) : null}
      </div>
    </div>
  );
}

// ---------- Metas ----------

const iso = (d: Date) => format(d, "yyyy-MM-dd");

function AbaMetas({
  insights,
  opcoes,
  onAlterou,
}: {
  insights: Insights;
  opcoes: OpcaoMeta[];
  onAlterou: () => void;
}) {
  const [tipo, setTipo] = useState<"gasto" | "poupanca">("gasto");
  const [categoriaId, setCategoriaId] = useState("");
  const [subcategoriaId, setSubcategoriaId] = useState("");
  const [periodo, setPeriodo] = useState<"mensal" | "pontual">("mensal");
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");
  const [nome, setNome] = useState("");
  const [valor, setValor] = useState("");
  const subs = opcoes.find((o) => o.id === categoriaId)?.subcategorias ?? [];

  function lerValor(texto: string): number | null {
    const n = Number(texto.replace(/\./g, "").replace(",", "."));
    return Number.isFinite(n) && n > 0 ? n : null;
  }

  function atalho(qual: "semana" | "proxSemana" | "mes" | "proxMes") {
    const hoje = new Date();
    const opcoesSemana = { weekStartsOn: 1 as const };
    let ini: Date;
    let fim: Date;
    if (qual === "semana" || qual === "proxSemana") {
      const base = qual === "proxSemana" ? addWeeks(hoje, 1) : hoje;
      ini = startOfWeek(base, opcoesSemana);
      fim = endOfWeek(base, opcoesSemana);
    } else {
      const base = qual === "proxMes" ? addMonths(hoje, 1) : hoje;
      ini = startOfMonth(base);
      fim = endOfMonth(base);
    }
    setPeriodo("pontual");
    setDe(iso(ini));
    setAte(iso(fim));
  }

  async function salvar() {
    const v = lerValor(valor);
    if (v === null) {
      toast.error("Informe um valor maior que zero.");
      return;
    }
    if (periodo === "pontual" && (!de || !ate)) {
      toast.error("Escolha as datas de início e fim (ou um atalho).");
      return;
    }
    const res = await fetch("/api/metas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tipo,
        categoriaId: tipo === "gasto" ? categoriaId || null : null,
        subcategoriaId: tipo === "gasto" ? subcategoriaId || null : null,
        valor: v,
        periodo,
        dataInicio: periodo === "pontual" ? de : null,
        dataFim: periodo === "pontual" ? ate : null,
        nome: nome.trim() || null,
      }),
    });
    if (!res.ok) {
      toast.error((await lerErro(res)) || "Não consegui salvar a meta.");
      return;
    }
    setValor("");
    setNome("");
    toast.success("Meta salva.");
    onAlterou();
  }

  async function editar(m: MetaProgresso, texto: string) {
    const v = lerValor(texto);
    if (v === null || v === m.valor) return;
    const res = await fetch(`/api/metas/${m.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ valor: v }),
    });
    if (!res.ok) {
      toast.error((await lerErro(res)) || "Não consegui editar a meta.");
      return;
    }
    onAlterou();
  }

  async function remover(id: string) {
    const res = await fetch(`/api/metas/${id}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("Não consegui remover a meta.");
      return;
    }
    onAlterou();
  }

  const grupos: { titulo: string; itens: MetaProgresso[] }[] = [
    { titulo: "Em andamento", itens: insights.metas.itens.filter((i) => i.fase === "andamento") },
    { titulo: "Próximas", itens: insights.metas.itens.filter((i) => i.fase === "futura") },
    { titulo: "Encerradas", itens: insights.metas.itens.filter((i) => i.fase === "encerrada") },
  ].filter((g) => g.itens.length > 0);

  const rotuloCampo = "text-sm";
  return (
    <div className="space-y-4">
      <p className="text-base text-muted-foreground">
        Tudo opcional. Crie um limite de gasto (geral ou de uma categoria/subcategoria) ou uma meta de
        quanto guardar, valendo todo mês ou só num período (ex.: a próxima semana). A projeção e os
        avisos de “estou no caminho?” usam essas metas.
      </p>

      <div className="space-y-3 rounded-lg border p-3">
        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <label className={rotuloCampo}>Tipo</label>
            <select
              className={classeSelect + " !w-auto"}
              value={tipo}
              onChange={(e) => setTipo(e.target.value as "gasto" | "poupanca")}
            >
              <option value="gasto">Limite de gasto</option>
              <option value="poupanca">Quanto quero guardar</option>
            </select>
          </div>

          {tipo === "gasto" ? (
            <>
              <div className="space-y-1">
                <label className={rotuloCampo}>Vale para</label>
                <select
                  className={classeSelect + " !w-auto min-w-44"}
                  value={categoriaId}
                  onChange={(e) => {
                    setCategoriaId(e.target.value);
                    setSubcategoriaId("");
                  }}
                >
                  <option value="">Gasto geral (tudo)</option>
                  {opcoes.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.nome}
                    </option>
                  ))}
                </select>
              </div>
              {categoriaId ? (
                <div className="space-y-1">
                  <label className={rotuloCampo}>Subcategoria (opcional)</label>
                  <select
                    className={classeSelect + " !w-auto min-w-44"}
                    value={subcategoriaId}
                    onChange={(e) => setSubcategoriaId(e.target.value)}
                  >
                    <option value="">Toda a categoria</option>
                    {subs.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nome}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
            </>
          ) : null}

          <div className="space-y-1">
            <label className={rotuloCampo}>Período</label>
            <select
              className={classeSelect + " !w-auto"}
              value={periodo}
              onChange={(e) => setPeriodo(e.target.value as "mensal" | "pontual")}
            >
              <option value="mensal">Todo mês</option>
              <option value="pontual">Datas específicas</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className={rotuloCampo}>
              {tipo === "gasto" ? "Limite (R$)" : "Guardar (R$)"}
            </label>
            <Input
              className="w-32"
              inputMode="decimal"
              placeholder="300,00"
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") salvar();
              }}
            />
          </div>
        </div>

        {periodo === "pontual" ? (
          <div className="flex flex-wrap items-end gap-2">
            <div className="space-y-1">
              <label className={rotuloCampo}>De</label>
              <Input className="w-40" type="date" value={de} onChange={(e) => setDe(e.target.value)} />
            </div>
            <div className="space-y-1">
              <label className={rotuloCampo}>Até</label>
              <Input className="w-40" type="date" value={ate} onChange={(e) => setAte(e.target.value)} />
            </div>
            {(
              [
                ["semana", "Esta semana"],
                ["proxSemana", "Próxima semana"],
                ["mes", "Este mês"],
                ["proxMes", "Próximo mês"],
              ] as const
            ).map(([k, r]) => (
              <Button key={k} type="button" variant="outline" size="sm" onClick={() => atalho(k)}>
                {r}
              </Button>
            ))}
          </div>
        ) : null}

        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <label className={rotuloCampo}>Nome (opcional)</label>
            <Input
              className="w-56"
              placeholder="Ex.: Semana da viagem"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
            />
          </div>
          <Button type="button" onClick={salvar}>
            Salvar meta
          </Button>
        </div>
      </div>

      {grupos.length === 0 ? (
        <p className="text-base text-muted-foreground">Nenhuma meta definida.</p>
      ) : (
        grupos.map((g) => (
          <div key={g.titulo} className="space-y-1.5">
            <p className="text-sm font-medium">{g.titulo}</p>
            <ul className="divide-y rounded-lg border">
              {g.itens.map((i) => (
                <li key={i.id} className="space-y-1.5 px-3 py-2.5 text-base">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: i.cor }} />
                    <span className="font-medium">{i.nome}</span>
                    <span className="text-sm text-muted-foreground">
                      {i.tipo === "poupanca" ? "guardar" : "limite"} · {i.quando}
                    </span>
                    <ChipStatus status={i.status} />
                    <span className="flex-1" />
                    <Input
                      key={`${i.id}-${i.valor}`}
                      className="h-8 w-28"
                      inputMode="decimal"
                      defaultValue={i.valor.toFixed(2).replace(".", ",")}
                      onBlur={(e) => editar(i, e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                      }}
                    />
                    <BotaoLixeira onClick={() => remover(i.id)} rotulo="Remover meta" />
                  </div>
                  {i.fase !== "futura" ? (
                    <div className="relative h-2 overflow-hidden rounded-full bg-muted">
                      <div
                        className={
                          "h-full rounded-full " +
                          (i.status === "ok" || i.status === "concluida"
                            ? "bg-green-600"
                            : i.status === "atencao"
                              ? "bg-amber-500"
                              : "bg-red-600")
                        }
                        style={{ width: `${Math.min(i.percentual, 100)}%` }}
                      />
                    </div>
                  ) : null}
                  <p className="text-sm text-muted-foreground">
                    {i.fase !== "futura"
                      ? `${i.tipo === "poupanca" ? "Guardado" : "Gasto"}: ${dinheiro(i.realizado)} (${pct(i.percentual)}). `
                      : ""}
                    {esconderValores(i.mensagem)}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </div>
  );
}
