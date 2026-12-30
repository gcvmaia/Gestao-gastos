import { diasNoMes } from "@/lib/resumo/serie";
import { mesesEntre, somarMeses } from "@/lib/data";
import { valorDaParcela } from "@/lib/parcelas";
import type * as schema from "@/lib/db/schema";

type Transacao = typeof schema.extratoTransacoes.$inferSelect;
type Plano = typeof schema.recorrencias.$inferSelect;

export type ResumoDoMes = {
  mes: string;
  gasto: number;
  projecao: number;
  /** Projeção menos o gasto do mês passado (null sem mês passado). */
  diferenca: number | null;
  media: number | null;
  mesesNaMedia: number;
  fixos: number;
  parcelas: number;
  maiorCategoria: { nome: string; valor: number } | null;
};

const soma = (lista: Transacao[]) => lista.reduce((s, t) => s + Math.abs(t.valor), 0);

/**
 * Card do Início. Na projeção, gastos fixos e parcelas entram pelo valor exato;
 * só o resto é estimado, misturando o ritmo deste mês com o dos anteriores
 * (quanto mais avançado o mês, mais vale o ritmo atual).
 */
export function resumoDoMes(
  transacoes: Transacao[],
  planos: Plano[],
  nomeCategoria: Map<string, string>,
  hoje: string
): ResumoDoMes {
  const gastos = transacoes.filter((t) => t.valor < 0);
  const mes = hoje.slice(0, 7);
  const dia = Number(hoje.slice(8, 10));
  const total = diasNoMes(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)));

  const doMes = gastos.filter((t) => t.data.startsWith(mes));
  const gasto = soma(doMes);

  const anteriores = new Map<string, Transacao[]>();
  for (const t of gastos) {
    const distancia = mesesEntre(t.data, hoje);
    if (distancia < 1 || distancia > 6) continue;
    const chave = t.data.slice(0, 7);
    anteriores.set(chave, [...(anteriores.get(chave) ?? []), t]);
  }
  const media = anteriores.size
    ? soma([...anteriores.values()].flat()) / anteriores.size
    : null;
  const mesPassado = somarMeses(`${mes}-01`, -1).slice(0, 7);
  const gastoMesPassado = anteriores.has(mesPassado) ? soma(anteriores.get(mesPassado)!) : null;

  // Fixos e parcelas do mês: o que já entrou + o que ainda vai vencer até o fim do mês.
  const tipoDoPlano = new Map(planos.map((p) => [p.id, p.tipo]));
  const lancado = { fixo: 0, parcela: 0 };
  for (const t of doMes) {
    if (t.recorrenciaId) lancado[tipoDoPlano.get(t.recorrenciaId) ?? "fixo"] += Math.abs(t.valor);
  }
  const aVencer = { fixo: 0, parcela: 0 };
  for (const p of planos) {
    for (let n = p.geradas; p.meses === null || n < p.meses; n++) {
      const data = somarMeses(p.primeiraData, n);
      if (data.slice(0, 7) > mes) break;
      if (data.slice(0, 7) < mes) continue;
      aVencer[p.tipo] += p.tipo === "parcela" ? valorDaParcela(p.valor, p.meses!, n + 1) : p.valor;
    }
  }
  const fixos = lancado.fixo + aVencer.fixo;
  const parcelas = lancado.parcela + aVencer.parcela;

  const variavel = soma(doMes.filter((t) => !t.recorrenciaId));
  const ritmoAtual = variavel / dia;
  const variavelAnterior = [...anteriores.values()].flat().filter((t) => !t.recorrenciaId);
  const ritmoHistorico = anteriores.size ? soma(variavelAnterior) / anteriores.size / 30.4 : null;
  const peso = dia / total;
  const ritmo =
    ritmoHistorico === null ? ritmoAtual : peso * ritmoAtual + (1 - peso) * ritmoHistorico;
  const projecao = fixos + parcelas + variavel + ritmo * (total - dia);

  const porCategoria = new Map<string, number>();
  for (const t of doMes) {
    if (t.categoriaId) {
      porCategoria.set(t.categoriaId, (porCategoria.get(t.categoriaId) ?? 0) + Math.abs(t.valor));
    }
  }
  const maior = [...porCategoria.entries()].sort((a, b) => b[1] - a[1])[0];

  return {
    mes,
    gasto,
    projecao,
    diferenca: gastoMesPassado === null ? null : projecao - gastoMesPassado,
    media,
    mesesNaMedia: anteriores.size,
    fixos,
    parcelas,
    maiorCategoria: maior
      ? { nome: nomeCategoria.get(maior[0]) ?? "Sem nome", valor: maior[1] }
      : null,
  };
}
