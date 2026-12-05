import type { ExtratoTransacao } from "@/lib/types";

/**
 * Série de gasto por período para o gráfico "Gasto por período" do Resumo.
 * Considera só gastos (valor < 0) de transações confirmadas, sem depender do
 * filtro geral do Resumo — o gráfico tem navegação própria:
 *   ano    -> uma barra por ano (de o primeiro ao último com dados)
 *   mes    -> 12 barras (jan–dez) de um ano
 *   semana -> blocos de 7 dias de um mês (1–7, 8–14, 15–21, 22–28, 29–fim)
 *   dia    -> um dia por barra (do mês inteiro ou de uma semana)
 */

export type Nivel = "ano" | "mes" | "semana" | "dia";

export type ParamsSerie = {
  nivel: Nivel;
  ano?: number;
  mes?: number;
  semana?: number;
};

export type Destino = { nivel: Nivel; ano: number; mes?: number; semana?: number };

export type ItemSerie = {
  chave: string;
  label: string;
  /** Texto auxiliar abaixo do rótulo (ex.: intervalo de dias da semana). */
  detalhe?: string;
  valor: number;
  /** Pra onde vai ao clicar na barra (null = último nível). */
  proximo: Destino | null;
};

export type RespostaSerie = {
  nivel: Nivel;
  ano: number | null;
  mes: number | null;
  semana: number | null;
  itens: ItemSerie[];
  anosDisponiveis: number[];
  maior: ItemSerie | null;
  menor: ItemSerie | null;
};

export const MESES_CURTOS = [
  "Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez",
];
export const MESES_NOMES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];
const DIAS_CURTOS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

export function diasNoMes(ano: number, mes: number): number {
  return new Date(ano, mes, 0).getDate();
}

/** Blocos de 7 dias do mês: 1–7, 8–14, 15–21, 22–28 e 29–fim (se houver). */
export function blocosDoMes(ano: number, mes: number) {
  const total = diasNoMes(ano, mes);
  const blocos: { indice: number; inicio: number; fim: number }[] = [];
  for (let inicio = 1, i = 1; inicio <= total; inicio += 7, i++) {
    blocos.push({ indice: i, inicio, fim: Math.min(inicio + 6, total) });
  }
  return blocos;
}

type Gasto = { ano: number; mes: number; dia: number; valor: number };

function extrairGastos(transacoes: ExtratoTransacao[]): Gasto[] {
  return transacoes
    .filter((t) => t.status === "confirmada" && t.valor < 0)
    .map((t) => {
      const [a, m, d] = t.data.split("-").map(Number);
      return { ano: a, mes: m, dia: d, valor: Math.abs(t.valor) };
    });
}

export function calcularSerie(
  transacoes: ExtratoTransacao[],
  params: ParamsSerie
): RespostaSerie {
  const gastos = extrairGastos(transacoes);
  const anosDisponiveis = [...new Set(gastos.map((g) => g.ano))].sort((a, b) => b - a);

  // Contexto padrão: o mês da transação mais recente.
  const maisRecente = gastos.reduce<Gasto | null>(
    (acc, g) =>
      !acc || g.ano * 10000 + g.mes * 100 + g.dia > acc.ano * 10000 + acc.mes * 100 + acc.dia
        ? g
        : acc,
    null
  );
  const ano = params.ano ?? maisRecente?.ano ?? new Date().getFullYear();
  const mes = params.mes ?? (params.ano ? 1 : maisRecente?.mes) ?? 1;
  const mesEfetivo = Math.min(Math.max(mes, 1), 12);

  let itens: ItemSerie[] = [];

  if (params.nivel === "ano") {
    if (gastos.length > 0) {
      const primeiro = Math.min(...gastos.map((g) => g.ano));
      const ultimo = Math.max(...gastos.map((g) => g.ano));
      for (let a = primeiro; a <= ultimo; a++) {
        itens.push({
          chave: String(a),
          label: String(a),
          valor: soma(gastos.filter((g) => g.ano === a)),
          proximo: { nivel: "mes", ano: a },
        });
      }
    }
  } else if (params.nivel === "mes") {
    for (let m = 1; m <= 12; m++) {
      itens.push({
        chave: String(m),
        label: MESES_CURTOS[m - 1],
        valor: soma(gastos.filter((g) => g.ano === ano && g.mes === m)),
        proximo: { nivel: "semana", ano, mes: m },
      });
    }
  } else if (params.nivel === "semana") {
    const doMes = gastos.filter((g) => g.ano === ano && g.mes === mesEfetivo);
    itens = blocosDoMes(ano, mesEfetivo).map((b) => ({
      chave: String(b.indice),
      label: `Sem ${b.indice}`,
      detalhe: b.inicio === b.fim ? `${b.inicio}` : `${b.inicio}–${b.fim}`,
      valor: soma(doMes.filter((g) => g.dia >= b.inicio && g.dia <= b.fim)),
      proximo: { nivel: "dia", ano, mes: mesEfetivo, semana: b.indice },
    }));
  } else {
    const doMes = gastos.filter((g) => g.ano === ano && g.mes === mesEfetivo);
    const bloco = params.semana
      ? blocosDoMes(ano, mesEfetivo).find((b) => b.indice === params.semana)
      : null;
    const inicio = bloco?.inicio ?? 1;
    const fim = bloco?.fim ?? diasNoMes(ano, mesEfetivo);
    for (let d = inicio; d <= fim; d++) {
      itens.push({
        chave: String(d),
        label: String(d),
        detalhe: DIAS_CURTOS[new Date(ano, mesEfetivo - 1, d).getDay()],
        valor: soma(doMes.filter((g) => g.dia === d)),
        proximo: null,
      });
    }
  }

  const comGasto = itens.filter((i) => i.valor > 0);
  const maior = comGasto.length
    ? comGasto.reduce((a, b) => (b.valor > a.valor ? b : a))
    : null;
  const menor = comGasto.length > 1
    ? comGasto.reduce((a, b) => (b.valor < a.valor ? b : a))
    : null;

  return {
    nivel: params.nivel,
    ano: params.nivel === "ano" ? null : ano,
    mes: params.nivel === "semana" || params.nivel === "dia" ? mesEfetivo : null,
    semana: params.nivel === "dia" ? (params.semana ?? null) : null,
    itens,
    anosDisponiveis,
    maior,
    menor,
  };
}

function soma(gastos: Gasto[]): number {
  return gastos.reduce((acc, g) => acc + g.valor, 0);
}
