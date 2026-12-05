import { getDay } from "date-fns";
import { blocosDoMes, MESES_CURTOS, MESES_NOMES } from "@/lib/resumo/serie";
import type {
  Categoria,
  ExtratoTransacao,
  Fornecedor,
  Subcategoria,
} from "@/lib/types";

/**
 * Análise do Resumo, 100% local (sem IA externa), organizada em tópicos:
 *   introdução (visão geral, semana/mês/ano de maior e menor gasto, com o quê)
 *   └ categoria
 *       └ subcategoria
 *           └ fornecedor (de onde o dinheiro realmente saiu)
 * Só entram transações confirmadas (o chamador filtra), como no resto do Resumo.
 */

export type FornecedorAnalise = {
  nome: string;
  total: number;
  quantidade: number;
  percentualDaSubcategoria: number;
};

export type SubcategoriaAnalise = {
  subcategoriaId: string | null;
  nome: string;
  total: number;
  percentualDaCategoria: number;
  quantidade: number;
  texto: string;
  fornecedores: FornecedorAnalise[];
};

export type CategoriaAnalise = {
  categoriaId: string;
  nome: string;
  cor: string;
  total: number;
  percentual: number;
  quantidade: number;
  texto: string;
  subcategorias: SubcategoriaAnalise[];
};

export type AnaliseDetalhada = {
  vazio: boolean;
  introducao: string[];
  categorias: CategoriaAnalise[];
};

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const dinheiro = (v: number) => brl.format(v);
const pct = (n: number) => `${n.toFixed(n >= 10 ? 0 : 1).replace(".", ",")}%`;
const plural = (n: number, singular: string, plural_: string) =>
  `${n} ${n === 1 ? singular : plural_}`;

const DIAS_SEMANA = [
  "domingo",
  "segunda-feira",
  "terça-feira",
  "quarta-feira",
  "quinta-feira",
  "sexta-feira",
  "sábado",
];

function listar(itens: string[]): string {
  if (itens.length <= 1) return itens.join("");
  return `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`;
}

type Gasto = {
  t: ExtratoTransacao;
  valor: number; // positivo
  ano: number;
  mes: number;
  dia: number;
  fornecedorNome: string;
};

type Bloco = {
  chave: string;
  /** "Sem 2 (8–14)", "Out", "2026" */
  curto: string;
  /** "a semana de 8 a 14 de outubro", "outubro de 2026", "2026" */
  longo: string;
  gastos: Gasto[];
  total: number;
};

function somar(g: Gasto[]) {
  return g.reduce((acc, x) => acc + x.valor, 0);
}

function topPor(gastos: Gasto[], chave: (g: Gasto) => string, limite: number) {
  const mapa = new Map<string, number>();
  for (const g of gastos) mapa.set(chave(g), (mapa.get(chave(g)) ?? 0) + g.valor);
  return [...mapa.entries()].sort((a, b) => b[1] - a[1]).slice(0, limite);
}

function montarBlocos(gastos: Gasto[]): { unidade: "semana" | "mês" | "ano"; blocos: Bloco[] } | null {
  if (gastos.length === 0) return null;
  const meses = new Set(gastos.map((g) => `${g.ano}-${g.mes}`));
  const anos = new Set(gastos.map((g) => g.ano));

  if (meses.size === 1) {
    const { ano, mes } = gastos[0];
    return {
      unidade: "semana",
      blocos: blocosDoMes(ano, mes).map((b) => {
        const doBloco = gastos.filter((g) => g.dia >= b.inicio && g.dia <= b.fim);
        const faixa = b.inicio === b.fim ? `${b.inicio}` : `${b.inicio}–${b.fim}`;
        return {
          chave: String(b.indice),
          curto: `Sem ${b.indice} (${faixa})`,
          longo:
            b.inicio === b.fim
              ? `a semana do dia ${b.inicio} de ${MESES_NOMES[mes - 1]}`
              : `a semana de ${b.inicio} a ${b.fim} de ${MESES_NOMES[mes - 1]}`,
          gastos: doBloco,
          total: somar(doBloco),
        };
      }),
    };
  }

  if (anos.size === 1) {
    const ano = gastos[0].ano;
    const blocos: Bloco[] = [];
    for (let m = 1; m <= 12; m++) {
      const doMes = gastos.filter((g) => g.mes === m);
      blocos.push({
        chave: String(m),
        curto: MESES_CURTOS[m - 1],
        longo: `${MESES_NOMES[m - 1]} de ${ano}`,
        gastos: doMes,
        total: somar(doMes),
      });
    }
    return { unidade: "mês", blocos };
  }

  const primeiro = Math.min(...anos);
  const ultimo = Math.max(...anos);
  const blocos: Bloco[] = [];
  for (let a = primeiro; a <= ultimo; a++) {
    const doAno = gastos.filter((g) => g.ano === a);
    blocos.push({ chave: String(a), curto: String(a), longo: String(a), gastos: doAno, total: somar(doAno) });
  }
  return { unidade: "ano", blocos };
}

export function gerarAnaliseDetalhada(
  confirmadas: ExtratoTransacao[],
  categorias: Categoria[],
  subcategorias: Subcategoria[],
  fornecedores: Fornecedor[]
): AnaliseDetalhada {
  const nomeFornecedor = new Map(fornecedores.map((f) => [f.id, f.nome]));
  const nomeCategoria = new Map(categorias.map((c) => [c.id, c.nome]));

  const gastos: Gasto[] = confirmadas
    .filter((t) => t.valor < 0)
    .map((t) => {
      const [ano, mes, dia] = t.data.split("-").map(Number);
      const nome =
        (t.fornecedorId ? nomeFornecedor.get(t.fornecedorId) : undefined) ??
        (t.descricaoBruta.trim() || "Sem descrição");
      return { t, valor: Math.abs(t.valor), ano, mes, dia, fornecedorNome: nome };
    });

  if (gastos.length === 0) {
    return {
      vazio: true,
      introducao: [
        "Ainda não há gastos confirmados no período para analisar. Categorize e confirme transações no Extrato para ver a análise aqui.",
      ],
      categorias: [],
    };
  }

  const totalGasto = somar(gastos);
  const receita = confirmadas.filter((t) => t.valor > 0).reduce((a, t) => a + t.valor, 0);
  const catDe = (g: Gasto) => nomeCategoria.get(g.t.categoriaId ?? "") ?? "Sem categoria";

  // ---------- introdução ----------
  const introducao: string[] = [];
  const topCategorias = topPor(gastos, catDe, 3);

  let visaoGeral = `No período, você gastou ${dinheiro(totalGasto)} em ${plural(gastos.length, "transação", "transações")}. ${topCategorias[0][0]} lidera, com ${dinheiro(topCategorias[0][1])} (${pct((topCategorias[0][1] / totalGasto) * 100)} do total)`;
  if (topCategorias.length > 1) {
    visaoGeral += `, seguida de ${listar(
      topCategorias.slice(1).map(([n, v]) => `${n} (${dinheiro(v)})`)
    )}`;
  }
  visaoGeral += ".";
  if (receita > 0) {
    const sobra = receita - totalGasto;
    visaoGeral +=
      sobra >= 0
        ? ` Entraram ${dinheiro(receita)} e sobraram ${dinheiro(sobra)} (${pct((sobra / receita) * 100)} da receita).`
        : ` Entraram ${dinheiro(receita)}, ou seja, você gastou ${dinheiro(-sobra)} a mais do que recebeu no período.`;
  }
  introducao.push(visaoGeral);

  const montado = montarBlocos(gastos);
  if (montado && montado.blocos.length > 1) {
    const { unidade, blocos } = montado;
    const comGasto = blocos.filter((b) => b.total > 0);
    const plur = unidade === "semana" ? "semanas" : unidade === "mês" ? "meses" : "anos";

    introducao.push(
      `Gasto por ${unidade}: ${comGasto.map((b) => `${b.curto}: ${dinheiro(b.total)}`).join(" · ")}.`
    );

    const maior = comGasto.reduce((a, b) => (b.total > a.total ? b : a));
    const detalheMaior = (b: Bloco) => {
      const cats = topPor(b.gastos, catDe, 2).map(([n, v]) => `${n} (${dinheiro(v)})`);
      const forn = topPor(b.gastos, (g) => g.fornecedorNome, 2).map(
        ([n, v]) => `${n} (${dinheiro(v)})`
      );
      return `, principalmente com ${listar(cats)}. Os maiores destinos do dinheiro foram ${listar(forn)}`;
    };
    introducao.push(
      `${unidade === "semana" ? "A semana" : unidade === "mês" ? "O mês" : "O ano"} em que você mais gastou foi ${maior.longo}: ${dinheiro(maior.total)} (${pct((maior.total / totalGasto) * 100)} do total do período)${detalheMaior(maior)}.`
    );

    if (comGasto.length > 1) {
      const menor = comGasto.reduce((a, b) => (b.total < a.total ? b : a));
      introducao.push(
        `${unidade === "semana" ? "A mais tranquila" : unidade === "mês" ? "O mais tranquilo" : "O mais tranquilo"} foi ${menor.longo}, com ${dinheiro(menor.total)}${menor.total > 0 ? `, principalmente com ${listar(topPor(menor.gastos, catDe, 2).map(([n, v]) => `${n} (${dinheiro(v)})`))}` : ""}.`
      );
    }
    const semGasto = blocos.length - comGasto.length;
    if (semGasto > 0 && unidade !== "ano") {
      introducao.push(
        `Em ${plural(semGasto, unidade === "semana" ? "semana" : "mês", plur)} do intervalo não há gasto confirmado.`
      );
    }

    if (comGasto.length >= 2) {
      const atual = comGasto[comGasto.length - 1];
      const anterior = comGasto[comGasto.length - 2];
      const variacao = ((atual.total - anterior.total) / anterior.total) * 100;
      introducao.push(
        `Em relação a ${anterior.longo}, ${atual.longo} teve ${pct(Math.abs(variacao))} ${variacao >= 0 ? "a mais" : "a menos"} de gasto (${dinheiro(anterior.total)} → ${dinheiro(atual.total)}).`
      );
    }
  }

  // Dia de maior gasto + dia da semana mais pesado
  const porDia = new Map<string, Gasto[]>();
  for (const g of gastos) {
    const chave = g.t.data;
    porDia.set(chave, [...(porDia.get(chave) ?? []), g]);
  }
  const [dataPico, gastosPico] = [...porDia.entries()].sort(
    (a, b) => somar(b[1]) - somar(a[1])
  )[0];
  const [pa, pm, pd] = dataPico.split("-").map(Number);
  const nomePico = DIAS_SEMANA[getDay(new Date(pa, pm - 1, pd))];
  const mainForn = topPor(gastosPico, (g) => g.fornecedorNome, 1)[0];
  const somaDiaSemana = new Array(7).fill(0) as number[];
  for (const g of gastos) somaDiaSemana[getDay(new Date(g.ano, g.mes - 1, g.dia))] += g.valor;
  const diaSemanaTop = DIAS_SEMANA[somaDiaSemana.indexOf(Math.max(...somaDiaSemana))];
  introducao.push(
    `O dia de maior gasto foi ${String(pd).padStart(2, "0")}/${String(pm).padStart(2, "0")}/${pa} (${nomePico}), com ${dinheiro(somar(gastosPico))}, sobretudo ${mainForn[0]} (${dinheiro(mainForn[1])}). Somando o período, o dia da semana com mais gasto é ${diaSemanaTop}.`
  );

  // ---------- categorias > subcategorias > fornecedores ----------
  const catAnalises: CategoriaAnalise[] = [];
  const idsCategorias = [...new Set(gastos.map((g) => g.t.categoriaId ?? ""))];

  for (const catId of idsCategorias) {
    const daCat = gastos.filter((g) => (g.t.categoriaId ?? "") === catId);
    const cat = categorias.find((c) => c.id === catId);
    const totalCat = somar(daCat);

    const idsSubs = [...new Set(daCat.map((g) => g.t.subcategoriaId ?? ""))];
    const subs: SubcategoriaAnalise[] = idsSubs
      .map((subId) => {
        const daSub = daCat.filter((g) => (g.t.subcategoriaId ?? "") === subId);
        const sub = subcategorias.find((s) => s.id === subId);
        const totalSub = somar(daSub);

        const mapa = new Map<string, { total: number; quantidade: number }>();
        for (const g of daSub) {
          const atual = mapa.get(g.fornecedorNome) ?? { total: 0, quantidade: 0 };
          mapa.set(g.fornecedorNome, { total: atual.total + g.valor, quantidade: atual.quantidade + 1 });
        }
        const fornecedoresSub: FornecedorAnalise[] = [...mapa.entries()]
          .map(([nome, v]) => ({
            nome,
            total: v.total,
            quantidade: v.quantidade,
            percentualDaSubcategoria: (v.total / totalSub) * 100,
          }))
          .sort((a, b) => b.total - a.total);

        const nomeSub = sub?.nome ?? "Sem subcategoria";
        let texto = `Em ${nomeSub} você gastou ${dinheiro(totalSub)} (${pct((totalSub / totalCat) * 100)} de ${cat?.nome ?? "Sem categoria"}), em ${plural(daSub.length, "transação", "transações")}.`;
        const destaque = fornecedoresSub.slice(0, 3);
        texto += ` Desse valor, ${listar(
          destaque.map((f) => `${dinheiro(f.total)} foi para ${f.nome}`)
        )}`;
        texto +=
          fornecedoresSub.length > 3
            ? ` e o restante se divide entre outros ${fornecedoresSub.length - 3} destinos.`
            : ".";

        return {
          subcategoriaId: subId || null,
          nome: nomeSub,
          total: totalSub,
          percentualDaCategoria: (totalSub / totalCat) * 100,
          quantidade: daSub.length,
          texto,
          fornecedores: fornecedoresSub,
        };
      })
      .sort((a, b) => b.total - a.total);

    let texto = `Você gastou ${dinheiro(totalCat)} com ${cat?.nome ?? "Sem categoria"}, ${pct((totalCat / totalGasto) * 100)} do total do período, em ${plural(daCat.length, "transação", "transações")}.`;
    if (subs.length > 1) {
      texto += ` A maior parte foi em ${subs[0].nome} (${pct(subs[0].percentualDaCategoria)} da categoria).`;
    } else if (subs.length === 1) {
      texto += ` Tudo em ${subs[0].nome}.`;
    }
    const blocosCat = montarBlocos(daCat);
    if (montado && montado.blocos.length > 1 && blocosCat) {
      // Pico da categoria na mesma unidade da introdução (semana/mês/ano)
      const mesmos = montarBlocos(gastos)!.blocos.map((b) => ({
        ...b,
        total: somar(daCat.filter((g) => b.gastos.includes(g))),
      }));
      const pico = mesmos.reduce((a, b) => (b.total > a.total ? b : a));
      if (pico.total > 0) {
        texto += ` O pico dessa categoria foi ${pico.longo}, com ${dinheiro(pico.total)}.`;
      }
    }

    catAnalises.push({
      categoriaId: catId,
      nome: cat?.nome ?? "Sem categoria",
      cor: cat?.cor ?? "#64748B",
      total: totalCat,
      percentual: (totalCat / totalGasto) * 100,
      quantidade: daCat.length,
      texto,
      subcategorias: subs,
    });
  }

  catAnalises.sort((a, b) => b.total - a.total);
  return { vazio: false, introducao, categorias: catAnalises };
}
