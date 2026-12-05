/**
 * Conciliação entre lançamentos feitos à mão (app/atalho do celular) e um
 * extrato importado. Função pura, sem banco: recebe as linhas do extrato e os
 * lançamentos manuais ainda não casados e diz o que casa com o quê.
 *
 * Regras:
 * - casa quando o valor é igual (diferença < 1 centavo) e as datas ficam a no
 *   máximo JANELA_DIAS dias uma da outra (compra no cartão costuma aparecer
 *   um ou dois dias depois);
 * - entre vários candidatos, prefere o mesmo fornecedor e depois a data mais
 *   próxima; cada lançamento casa com no máximo uma linha do extrato;
 * - só há o que revisar se existe algum lançamento manual no período do
 *   extrato. Quem nunca lança à mão importa extratos como sempre, sem destaques;
 * - linha do extrato sem par vira "novo"; lançamento manual dentro do período
 *   do extrato que ficou sem par vira "sem_extrato".
 */

export const JANELA_DIAS = 3;

export type LinhaExtrato = {
  data: string; // yyyy-mm-dd
  valor: number;
  fornecedorId: string | null;
};

export type LancamentoManual = {
  id: string;
  data: string; // yyyy-mm-dd
  valor: number;
  fornecedorId: string | null;
};

export type ResultadoConciliacao = {
  /** índice da linha do extrato → id do lançamento manual com que casou */
  pares: Map<number, string>;
  /** índices das linhas do extrato que ficaram sem par e devem ser revisadas */
  novos: Set<number>;
  /** ids dos lançamentos manuais do período que não apareceram no extrato */
  semExtrato: string[];
};

const DIA_MS = 24 * 60 * 60 * 1000;

function paraDia(iso: string): number {
  const [a, m, d] = iso.slice(0, 10).split("-").map(Number);
  return Math.round(Date.UTC(a, (m || 1) - 1, d || 1) / DIA_MS);
}

export function diasEntre(a: string, b: string): number {
  return Math.abs(paraDia(a) - paraDia(b));
}

export function conciliar(
  extrato: LinhaExtrato[],
  manuais: LancamentoManual[]
): ResultadoConciliacao {
  const pares = new Map<number, string>();
  const novos = new Set<number>();
  if (extrato.length === 0) return { pares, novos, semExtrato: [] };

  const dias = extrato.map((l) => paraDia(l.data));
  const inicio = Math.min(...dias);
  const fim = Math.max(...dias);

  const candidatos: { i: number; id: string; custo: number }[] = [];
  extrato.forEach((linha, i) => {
    for (const m of manuais) {
      if (Math.abs(linha.valor - m.valor) >= 0.005) continue;
      const distancia = diasEntre(linha.data, m.data);
      if (distancia > JANELA_DIAS) continue;
      const mesmoFornecedor =
        linha.fornecedorId !== null && linha.fornecedorId === m.fornecedorId;
      candidatos.push({ i, id: m.id, custo: (mesmoFornecedor ? 0 : 100) + distancia });
    }
  });
  candidatos.sort((a, b) => a.custo - b.custo || a.i - b.i);

  const usados = new Set<string>();
  for (const c of candidatos) {
    if (pares.has(c.i) || usados.has(c.id)) continue;
    pares.set(c.i, c.id);
    usados.add(c.id);
  }

  const manuaisNoPeriodo = manuais.filter((m) => {
    const d = paraDia(m.data);
    return d >= inicio && d <= fim;
  });
  const ativo = pares.size > 0 || manuaisNoPeriodo.length > 0;
  if (!ativo) return { pares, novos, semExtrato: [] };

  extrato.forEach((_, i) => {
    if (!pares.has(i)) novos.add(i);
  });
  const semExtrato = manuaisNoPeriodo
    .filter((m) => !usados.has(m.id))
    .map((m) => m.id);

  return { pares, novos, semExtrato };
}
