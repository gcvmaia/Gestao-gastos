import { diasNoMes, MESES_CURTOS, MESES_NOMES } from "@/lib/resumo/serie";
import type {
  Categoria,
  ExtratoTransacao,
  Fornecedor,
  Meta,
  Subcategoria,
} from "@/lib/types";

/**
 * Números por trás da aba "Análise" do Resumo: comparação com o período
 * anterior, gastos fora do padrão, recorrentes, projeção de gastos, taxa de
 * poupança e metas. 100% local. Só transações confirmadas.
 *
 * "Período analisado" segue o filtro geral:
 *   ano + mês  -> aquele mês (anterior = mês anterior)
 *   só ano     -> aquele ano (anterior = ano anterior)
 *   nada       -> mês da transação mais recente
 *   dia / intervalo -> as datas filtradas (anterior = mesma duração, logo antes)
 */

export type FiltroPeriodo = {
  ano?: string;
  mes?: string;
  dia?: string;
  periodoDe?: string;
  periodoAte?: string;
};

type Faixa = { ini: string; fim: string; rotulo: string };

export type LinhaComparacao = {
  categoriaId: string;
  nome: string;
  cor: string;
  atual: number;
  anterior: number;
  delta: number;
  percentual: number | null;
  motivo: string | null;
};

export type Comparacao = {
  atualRotulo: string;
  anteriorRotulo: string;
  totalAtual: number;
  totalAnterior: number;
  delta: number;
  percentual: number | null;
  linhas: LinhaComparacao[];
  resumo: string;
};

export type GastoForaPadrao = {
  id: string;
  data: string;
  descricao: string;
  fornecedor: string;
  categoria: string;
  valor: number;
  tipico: number;
  vezes: number;
  base: string;
};

export type FornecedorNovo = {
  fornecedor: string;
  categoria: string;
  primeiraData: string;
  total: number;
  quantidade: number;
};

export type Recorrente = {
  fornecedorId: string;
  nome: string;
  categoria: string;
  valorTipico: number;
  meses: number;
  ultimoMes: string;
  apareceuNoPeriodo: boolean;
};

export type StatusMeta =
  | "ok"
  | "atencao"
  | "fora"
  | "estourou"
  | "concluida"
  | "falhou"
  | "futura";

export type Projecao = {
  mesRotulo: string;
  encerrado: boolean;
  gastoAteAgora: number;
  diaCorte: number;
  diasNoMes: number;
  diasRestantes: number;
  /** Ritmo do dia a dia (sem pagamentos grandes pontuais). */
  ritmoDiario: number;
  /** Ritmo bruto: tudo que foi gasto dividido pelos dias decorridos. */
  ritmoBruto: number;
  /** Soma dos pagamentos grandes pontuais ignorados no ritmo (ex.: fatura do cartão). */
  pagamentosGrandes: number;
  /** Receitas − gastos do mês até agora. */
  saldoMes: number;
  /** Quanto o mês deve fechar de gasto, no ritmo do dia a dia. */
  projetado: number;
  mediaAnteriores: number | null;
  mesesBase: number;
  /** Limite de gasto do mês vindo das metas (gasto geral e/ou poupança). */
  teto: number | null;
  tetoOrigem: string | null;
  /** Quanto já era pra ter gasto até hoje se seguisse o teto de forma uniforme. */
  esperadoAteAgora: number | null;
  /** Quanto pode gastar por dia daqui pra frente pra fechar dentro do teto. */
  limiteDiarioRestante: number | null;
  status: StatusMeta | "sem_meta";
  mensagem: string;
};

export type PontoPoupanca = {
  rotulo: string;
  receita: number;
  gasto: number;
  sobra: number;
  taxa: number | null;
};

export type MetaProgresso = {
  id: string;
  tipo: "gasto" | "poupanca";
  periodo: "mensal" | "pontual";
  /** Ex.: "Alimentação", "Gasto geral", "Guardar". */
  nome: string;
  /** Ex.: "todo mês" ou "12/10 a 18/10". */
  quando: string;
  cor: string;
  categoriaId: string | null;
  subcategoriaId: string | null;
  valor: number;
  janela: { ini: string; fim: string; rotulo: string };
  fase: "futura" | "andamento" | "encerrada";
  /** Gasto (meta de gasto) ou quanto sobrou (poupança) na janela, até agora. */
  realizado: number;
  percentual: number;
  esperadoAteAgora: number | null;
  /** Onde a janela deve terminar no ritmo atual (gasto total ou valor guardado). */
  projetado: number | null;
  status: StatusMeta;
  mensagem: string;
};

export type Insights = {
  vazio: boolean;
  periodo: { atual: string; anterior: string; emAndamento: boolean };
  comparacao: Comparacao;
  foraDoPadrao: { itens: GastoForaPadrao[]; novos: FornecedorNovo[] };
  recorrentes: {
    itens: Recorrente[];
    totalMensal: number;
    percentualDoGasto: number | null;
  };
  projecao: Projecao | null;
  poupanca: {
    atual: PontoPoupanca;
    anterior: PontoPoupanca;
    serie: PontoPoupanca[];
  };
  metas: { mesRotulo: string; itens: MetaProgresso[]; alertas: number };
  /** Resumo geral de "estou no caminho?" considerando as metas em andamento. */
  situacao: { nivel: "sem_metas" | "ok" | "atencao" | "fora"; titulo: string };
};

// ---------- utilidades ----------

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const dinheiro = (v: number) => brl.format(v);
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (a: number, m: number, d: number) => `${a}-${pad(m)}-${pad(d)}`;
const partes = (data: string) => data.split("-").map(Number) as [number, number, number];

function addDias(data: string, n: number): string {
  const [a, m, d] = partes(data);
  const dt = new Date(Date.UTC(a, m - 1, d + n));
  return iso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

function diasEntre(ini: string, fim: string): number {
  const [a1, m1, d1] = partes(ini);
  const [a2, m2, d2] = partes(fim);
  return Math.round((Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / 86400000);
}

const dataBR = (data: string) => {
  const [a, m, d] = partes(data);
  return `${pad(d)}/${pad(m)}/${a}`;
};

function nomeMes(ano: number, mes: number) {
  return `${MESES_NOMES[mes - 1]} de ${ano}`;
}

function mesAnterior(ano: number, mes: number): [number, number] {
  return mes === 1 ? [ano - 1, 12] : [ano, mes - 1];
}

function mediana(valores: number[]): number {
  if (valores.length === 0) return 0;
  const o = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(o.length / 2);
  return o.length % 2 ? o[meio] : (o[meio - 1] + o[meio]) / 2;
}

const gasto = (t: ExtratoTransacao) => Math.abs(t.valor);
const ehGasto = (t: ExtratoTransacao) => t.valor < 0;
const ym = (data: string) => data.slice(0, 7);
const dentro = (t: ExtratoTransacao, f: Faixa) => t.data >= f.ini && t.data <= f.fim;
const soma = (ts: ExtratoTransacao[]) => ts.reduce((s, t) => s + gasto(t), 0);

// ---------- faixas de tempo ----------

function faixaMes(ano: number, mes: number, fimDia?: number): Faixa {
  const total = diasNoMes(ano, mes);
  const fim = Math.min(fimDia ?? total, total);
  return {
    ini: iso(ano, mes, 1),
    fim: iso(ano, mes, fim),
    rotulo: nomeMes(ano, mes) + (fim < total ? ` (até dia ${fim})` : ""),
  };
}

function definirFaixas(
  filtro: FiltroPeriodo,
  datasTodas: string[],
  datasFiltradas: string[]
): { atual: Faixa; anterior: Faixa; emAndamento: boolean } {
  const ultima = [...datasTodas].sort().at(-1)!;
  const [aU, mU, dU] = partes(ultima);
  const mesDoUltimoEmAndamento = dU < diasNoMes(aU, mU);

  const semDiaOuIntervalo = !filtro.dia && !filtro.periodoDe && !filtro.periodoAte;

  let atualAno: number | null = null;
  let atualMes: number | null = null;
  if (semDiaOuIntervalo && filtro.ano && filtro.mes) {
    atualAno = Number(filtro.ano);
    atualMes = Number(filtro.mes);
  } else if (semDiaOuIntervalo && !filtro.ano && !filtro.mes) {
    atualAno = aU;
    atualMes = mU;
  }

  if (atualAno !== null && atualMes !== null) {
    const emAndamento = atualAno === aU && atualMes === mU && mesDoUltimoEmAndamento;
    const atual = faixaMes(atualAno, atualMes, emAndamento ? dU : undefined);
    const [aP, mP] = mesAnterior(atualAno, atualMes);
    const anterior = faixaMes(aP, mP, emAndamento ? dU : undefined);
    return { atual, anterior, emAndamento };
  }

  if (semDiaOuIntervalo && filtro.ano && !filtro.mes) {
    const a = Number(filtro.ano);
    return {
      atual: { ini: iso(a, 1, 1), fim: iso(a, 12, 31), rotulo: String(a) },
      anterior: { ini: iso(a - 1, 1, 1), fim: iso(a - 1, 12, 31), rotulo: String(a - 1) },
      emAndamento: false,
    };
  }

  // Dia, intervalo ou mês sem ano: usa as datas realmente filtradas.
  const ordenadas = [...datasFiltradas].sort();
  const ini = filtro.periodoDe || ordenadas[0] || ultima;
  const fim = filtro.periodoAte || ordenadas.at(-1) || ultima;
  const dias = Math.max(diasEntre(ini, fim) + 1, 1);
  const rot = (i: string, f: string) => (i === f ? dataBR(i) : `${dataBR(i)} a ${dataBR(f)}`);
  const fimAnt = addDias(ini, -1);
  const iniAnt = addDias(ini, -dias);
  return {
    atual: { ini, fim, rotulo: rot(ini, fim) },
    anterior: { ini: iniAnt, fim: fimAnt, rotulo: rot(iniAnt, fimAnt) },
    emAndamento: false,
  };
}

// ---------- avaliação de metas ----------

type Avaliacao = { esperado: number; projetado: number; status: StatusMeta };

/**
 * Ritmo diário "do dia a dia": ignora pagamentos grandes e pontuais (ex.: fatura do
 * cartão paga no começo do mês), que distorcem a média por dia. Só ignora quando há
 * pelo menos 5 transações; "grande" = pelo menos 5x a mediana e no mínimo R$ 200.
 */
function ritmoDoDia(gastosJanela: ExtratoTransacao[], decorridos: number) {
  const valores = gastosJanela.map(gasto);
  const total = valores.reduce((s, v) => s + v, 0);
  let excluido = 0;
  if (valores.length >= 5) {
    const corte = Math.max(mediana(valores) * 5, 200);
    excluido = valores.filter((v) => v >= corte).reduce((s, v) => s + v, 0);
  }
  const dias = Math.max(decorridos, 1);
  return { bruto: total / dias, tipico: (total - excluido) / dias, excluido };
}

type RitmoInfo = ReturnType<typeof ritmoDoDia>;

/** Limite de gasto: o que já foi gasto + o ritmo do dia a dia nos dias que faltam, contra o teto. */
function avaliarLimite(
  realizado: number,
  limite: number,
  decorridos: number,
  total: number,
  encerrada: boolean,
  ritmo: number
): Avaliacao {
  const esperado = (limite * Math.min(decorridos, total)) / total;
  const restantes = Math.max(total - decorridos, 0);
  const projetado = encerrada ? realizado : realizado + ritmo * restantes;
  let status: StatusMeta;
  if (encerrada) status = realizado <= limite ? "concluida" : "falhou";
  else if (realizado > limite) status = "estourou";
  else if (decorridos < 3 && total >= 7) status = "ok"; // cedo demais pra projetar
  else {
    const r = projetado / limite;
    status = r <= 0.95 ? "ok" : r <= 1.05 ? "atencao" : "fora";
  }
  return { esperado, projetado, status };
}

function notaPagamentosGrandes(r: RitmoInfo): string {
  return r.excluido > 0
    ? ` Obs.: o ritmo bruto (${dinheiro(r.bruto)}/dia) inclui pagamentos grandes pontuais (${dinheiro(r.excluido)}); sem eles são ${dinheiro(r.tipico)}/dia.`
    : "";
}

function mensagemLimite(args: {
  status: StatusMeta;
  realizado: number;
  limite: number;
  projetado: number;
  decorridos: number;
  total: number;
  rotulo: string; // ex.: "o limite", "a meta de Lazer"
  ritmo: RitmoInfo;
}): string {
  const { status, realizado, limite, projetado, decorridos, total, rotulo, ritmo } = args;
  const restantes = Math.max(total - decorridos, 0);
  const porDia = restantes > 0 ? Math.max(limite - realizado, 0) / restantes : 0;
  const dias = `${restantes} ${restantes === 1 ? "dia" : "dias"}`;
  const semArtigo = rotulo.replace(/^(o|a) /, "");
  const de = rotulo.startsWith("a ") ? "da" : "do";
  switch (status) {
    case "concluida":
      return `Meta cumprida: você gastou ${dinheiro(realizado)} de ${dinheiro(limite)}.`;
    case "falhou":
      return `Você passou ${dinheiro(realizado - limite)} do limite de ${dinheiro(limite)} (gastou ${dinheiro(realizado)}).`;
    case "estourou":
      return `Você já passou ${rotulo}: gastou ${dinheiro(realizado)}, ${dinheiro(realizado - limite)} acima.${
        restantes > 0 ? ` Faltam ${dias}.` : ""
      }${notaPagamentosGrandes(ritmo)}`;
    case "ok":
      return `Você está no caminho: gastou ${dinheiro(realizado)} (${Math.round((realizado / limite) * 100)}% ${de} ${semArtigo}) e, no ritmo do dia a dia (${dinheiro(ritmo.tipico)} por dia), fecha em ${dinheiro(projetado)}. Ainda pode gastar até ${dinheiro(porDia)} por dia.${notaPagamentosGrandes(ritmo)}`;
    default:
      return `Você já gastou ${dinheiro(realizado)} e, no ritmo do dia a dia (${dinheiro(ritmo.tipico)} por dia), fecha em ${dinheiro(projetado)}, ${dinheiro(projetado - limite)} acima ${de} ${semArtigo}. Pra ficar dentro, gaste no máximo ${dinheiro(porDia)} por dia nos próximos ${dias}.${notaPagamentosGrandes(ritmo)}`;
  }
}

/**
 * Meta de poupança, baseada no saldo do período (receitas − gastos) e no que ainda dá
 * pra gastar por dia sem perder a meta. Não extrapola pagamentos grandes pontuais.
 */
function avaliarPoupanca(args: {
  sobra: number;
  /** Receita que ainda se espera receber no período (além do que já entrou). */
  receitaFaltante: number;
  meta: number;
  decorridos: number;
  total: number;
  encerrada: boolean;
  ritmo: RitmoInfo;
}): { projetado: number; status: StatusMeta; mensagem: string } {
  const { sobra, receitaFaltante, meta, decorridos, total, encerrada, ritmo } = args;
  const restantes = Math.max(total - decorridos, 0);
  const dias = `${restantes} ${restantes === 1 ? "dia" : "dias"}`;
  const projetado = encerrada ? sobra : sobra + receitaFaltante - ritmo.tipico * restantes;
  const folga = sobra + receitaFaltante - meta; // quanto ainda pode gastar até o fim
  const tolerancia = Math.max(meta * 0.1, 50);

  let status: StatusMeta;
  if (encerrada) status = sobra >= meta ? "concluida" : "falhou";
  else if (decorridos < 3 && total >= 7) status = "ok";
  else status = projetado >= meta ? "ok" : projetado >= meta - tolerancia ? "atencao" : "fora";

  if (status === "concluida")
    return { projetado, status, mensagem: `Meta cumprida: você guardou ${dinheiro(sobra)} (meta ${dinheiro(meta)}).` };
  if (status === "falhou")
    return {
      projetado,
      status,
      mensagem: `Você guardou ${dinheiro(sobra)}, ${dinheiro(meta - sobra)} abaixo da meta de ${dinheiro(meta)}.`,
    };

  let m = `Seu saldo no período (receitas − gastos) é ${dinheiro(sobra)}, ${
    sobra >= meta
      ? `${dinheiro(sobra - meta)} acima da meta de ${dinheiro(meta)}.`
      : `${dinheiro(meta - sobra)} abaixo da meta de ${dinheiro(meta)}.`
  }`;
  m += ` Você está gastando cerca de ${dinheiro(ritmo.bruto)} por dia`;
  m += ritmo.excluido > 0
    ? `, mas isso inclui pagamentos grandes pontuais (${dinheiro(ritmo.excluido)}, como uma fatura); sem eles são cerca de ${dinheiro(ritmo.tipico)} por dia.`
    : ".";
  if (restantes > 0) {
    if (folga > 0) {
      m += ` Pra cumprir a meta, você pode gastar no máximo ${dinheiro(folga / restantes)} por dia nos próximos ${dias}.`;
      m +=
        status === "ok"
          ? ` No ritmo do dia a dia, você termina com cerca de ${dinheiro(projetado)} guardados.`
          : ` No ritmo do dia a dia, você terminaria com cerca de ${dinheiro(projetado)}, abaixo da meta.`;
    } else {
      m += ` Mesmo sem gastar mais nada, faltariam ${dinheiro(-folga)} pra chegar na meta.`;
    }
  }
  return { projetado, status, mensagem: m };
}

// ---------- cálculo principal ----------

export function calcularInsights(args: {
  /** Todas as transações do banco (qualquer status). */
  todas: ExtratoTransacao[];
  /** Transações já filtradas pelo filtro geral (qualquer status). */
  filtradas: ExtratoTransacao[];
  filtro: FiltroPeriodo;
  categorias: Categoria[];
  subcategorias: Subcategoria[];
  fornecedores: Fornecedor[];
  metas: Meta[];
  /** Projeção do mês atual igual à do Início (fixos e parcelas pelo valor exato). */
  projecaoDoMes?: { mes: string; valor: number };
}): Insights {
  const { todas, filtradas, filtro, categorias, subcategorias, fornecedores, metas } = args;

  const confirmadas = todas.filter((t) => t.status === "confirmada");
  const gastos = confirmadas.filter(ehGasto);
  const receitas = confirmadas.filter((t) => t.valor > 0);

  const vazioPoupanca: PontoPoupanca = { rotulo: "", receita: 0, gasto: 0, sobra: 0, taxa: null };
  if (todas.length === 0) {
    return {
      vazio: true,
      periodo: { atual: "", anterior: "", emAndamento: false },
      comparacao: {
        atualRotulo: "", anteriorRotulo: "", totalAtual: 0, totalAnterior: 0,
        delta: 0, percentual: null, linhas: [], resumo: "",
      },
      foraDoPadrao: { itens: [], novos: [] },
      recorrentes: { itens: [], totalMensal: 0, percentualDoGasto: null },
      projecao: null,
      poupanca: { atual: vazioPoupanca, anterior: vazioPoupanca, serie: [] },
      metas: { mesRotulo: "", itens: [], alertas: 0 },
      situacao: { nivel: "sem_metas", titulo: "" },
    };
  }

  const nomeCat = new Map(categorias.map((c) => [c.id, c]));
  const nomeSub = new Map(subcategorias.map((s) => [s.id, s]));
  const nomeForn = new Map(fornecedores.map((f) => [f.id, f.nome]));
  const catNome = (t: ExtratoTransacao) =>
    (t.categoriaId && nomeCat.get(t.categoriaId)?.nome) || "Sem categoria";
  const fornNome = (t: ExtratoTransacao) =>
    (t.fornecedorId && nomeForn.get(t.fornecedorId)) || t.descricaoBruta;
  // Chave de agrupamento por "quem recebeu o dinheiro".
  const fornChave = (t: ExtratoTransacao) => t.fornecedorId ?? `desc:${t.descricaoBruta}`;

  const { atual, anterior, emAndamento } = definirFaixas(
    filtro,
    todas.map((t) => t.data),
    filtradas.map((t) => t.data)
  );

  const gastosAtual = gastos.filter((t) => dentro(t, atual));
  const gastosAnterior = gastos.filter((t) => dentro(t, anterior));

  // ----- Comparação por categoria -----
  const idsCat = new Set<string>();
  [...gastosAtual, ...gastosAnterior].forEach((t) => idsCat.add(t.categoriaId ?? "_sem"));
  const linhas: LinhaComparacao[] = [...idsCat].map((id) => {
    const doAtual = gastosAtual.filter((t) => (t.categoriaId ?? "_sem") === id);
    const doAnterior = gastosAnterior.filter((t) => (t.categoriaId ?? "_sem") === id);
    const a = soma(doAtual);
    const p = soma(doAnterior);
    // Fornecedor que mais explica a variação.
    const porForn = new Map<string, { nome: string; delta: number }>();
    for (const t of doAtual) {
      const k = fornChave(t);
      const e = porForn.get(k) ?? { nome: fornNome(t), delta: 0 };
      e.delta += gasto(t);
      porForn.set(k, e);
    }
    for (const t of doAnterior) {
      const k = fornChave(t);
      const e = porForn.get(k) ?? { nome: fornNome(t), delta: 0 };
      e.delta -= gasto(t);
      porForn.set(k, e);
    }
    const principal = [...porForn.values()].sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta))[0];
    const delta = a - p;
    const cat = id === "_sem" ? null : nomeCat.get(id);
    return {
      categoriaId: id,
      nome: cat?.nome ?? "Sem categoria",
      cor: cat?.cor ?? "#9ca3af",
      atual: a,
      anterior: p,
      delta,
      percentual: p > 0 ? (delta / p) * 100 : null,
      motivo:
        principal && Math.abs(delta) > 0.005 && Math.abs(principal.delta) >= Math.abs(delta) * 0.3
          ? `principalmente ${principal.nome} (${principal.delta >= 0 ? "+" : "−"}${dinheiro(Math.abs(principal.delta))})`
          : null,
    };
  });
  linhas.sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta));

  const totalAtual = soma(gastosAtual);
  const totalAnterior = soma(gastosAnterior);
  const deltaTotal = totalAtual - totalAnterior;
  const pctTotal = totalAnterior > 0 ? (deltaTotal / totalAnterior) * 100 : null;

  const maiorAlta = linhas.filter((l) => l.delta > 0).sort((x, y) => y.delta - x.delta)[0];
  const maiorQueda = linhas.filter((l) => l.delta < 0).sort((x, y) => x.delta - y.delta)[0];
  const frases: string[] = [];
  if (totalAnterior === 0 && totalAtual === 0) {
    frases.push("Não há gastos confirmados nos dois períodos.");
  } else if (totalAnterior === 0) {
    frases.push(`Não há gastos confirmados em ${anterior.rotulo} pra comparar.`);
  } else {
    frases.push(
      `Em ${atual.rotulo} você gastou ${dinheiro(totalAtual)}, ${dinheiro(Math.abs(deltaTotal))} ${
        deltaTotal >= 0 ? "a mais" : "a menos"
      } que em ${anterior.rotulo} (${dinheiro(totalAnterior)}).`
    );
    if (maiorAlta)
      frases.push(
        `A maior alta foi em ${maiorAlta.nome}: ${dinheiro(maiorAlta.delta)} a mais${
          maiorAlta.motivo ? `, ${maiorAlta.motivo}` : ""
        }.`
      );
    if (maiorQueda)
      frases.push(
        `A maior queda foi em ${maiorQueda.nome}: ${dinheiro(Math.abs(maiorQueda.delta))} a menos${
          maiorQueda.motivo ? `, ${maiorQueda.motivo}` : ""
        }.`
      );
  }

  // ----- Fora do padrão -----
  const itensFora: GastoForaPadrao[] = [];
  for (const t of gastosAtual) {
    const v = gasto(t);
    let base: ExtratoTransacao[] = [];
    let rotuloBase = "";
    if (t.fornecedorId) {
      base = gastos.filter(
        (h) => h.fornecedorId === t.fornecedorId && h.data < atual.ini && h.id !== t.id
      );
      rotuloBase = `de ${fornNome(t)}`;
    }
    if (base.length < 3 && t.categoriaId) {
      base = gastos.filter(
        (h) => h.categoriaId === t.categoriaId && h.data < atual.ini && h.id !== t.id
      );
      rotuloBase = `da categoria ${catNome(t)}`;
      if (base.length < 5) continue;
    } else if (base.length < 3) continue;
    const tipico = mediana(base.map(gasto));
    if (tipico > 0 && v > tipico * 3 && v - tipico >= 30) {
      itensFora.push({
        id: t.id,
        data: t.data,
        descricao: t.descricaoBruta,
        fornecedor: fornNome(t),
        categoria: catNome(t),
        valor: v,
        tipico,
        vezes: v / tipico,
        base: rotuloBase,
      });
    }
  }
  itensFora.sort((x, y) => y.valor - y.tipico - (x.valor - x.tipico));

  const haHistoricoAntes = gastos.some((t) => t.data < atual.ini);
  const novos: FornecedorNovo[] = [];
  if (haHistoricoAntes) {
    const primeiros = new Map<string, string>();
    for (const t of gastos) {
      const k = fornChave(t);
      const p = primeiros.get(k);
      if (!p || t.data < p) primeiros.set(k, t.data);
    }
    const porForn = new Map<string, ExtratoTransacao[]>();
    for (const t of gastosAtual) {
      const k = fornChave(t);
      if (primeiros.get(k)! >= atual.ini) {
        porForn.set(k, [...(porForn.get(k) ?? []), t]);
      }
    }
    for (const ts of porForn.values()) {
      novos.push({
        fornecedor: fornNome(ts[0]),
        categoria: catNome(ts[0]),
        primeiraData: ts.map((t) => t.data).sort()[0],
        total: soma(ts),
        quantidade: ts.length,
      });
    }
    novos.sort((x, y) => y.total - x.total);
  }

  // ----- Recorrentes -----
  const mesesTodos = [...new Set(gastos.map((t) => ym(t.data)))].sort();
  const mesIdx = (s: string) => {
    const [a, m] = s.split("-").map(Number);
    return a * 12 + m;
  };
  const ultimoMesDados = mesesTodos.at(-1);
  const porFornecedor = new Map<string, ExtratoTransacao[]>();
  for (const t of gastos) {
    if (!t.fornecedorId) continue;
    porFornecedor.set(t.fornecedorId, [...(porFornecedor.get(t.fornecedorId) ?? []), t]);
  }
  const recorrentes: Recorrente[] = [];
  for (const [fid, ts] of porFornecedor) {
    const porMes = new Map<string, number>();
    ts.forEach((t) => porMes.set(ym(t.data), (porMes.get(ym(t.data)) ?? 0) + gasto(t)));
    const totais = [...porMes.values()];
    if (totais.length < 3) continue;
    if (ts.length / totais.length > 1.5) continue;
    const media = totais.reduce((s, v) => s + v, 0) / totais.length;
    const desvio = Math.sqrt(totais.reduce((s, v) => s + (v - media) ** 2, 0) / totais.length);
    if (media <= 0 || desvio / media > 0.25) continue;
    const meses = [...porMes.keys()].sort();
    const ultimoMes = meses.at(-1)!;
    if (ultimoMesDados && mesIdx(ultimoMesDados) - mesIdx(ultimoMes) > 1) continue; // parou de aparecer
    recorrentes.push({
      fornecedorId: fid,
      nome: nomeForn.get(fid) ?? ts[0].descricaoBruta,
      categoria: catNome(ts[0]),
      valorTipico: mediana(totais),
      meses: totais.length,
      ultimoMes,
      apareceuNoPeriodo: ts.some((t) => dentro(t, atual)),
    });
  }
  recorrentes.sort((x, y) => y.valorTipico - x.valorTipico);
  const totalFixo = recorrentes.reduce((s, r) => s + r.valorTipico, 0);
  const mediaMensalGasto = mesesTodos.length ? soma(gastos) / mesesTodos.length : 0;

  // ----- Mês de referência (projeção e metas mensais) -----
  const ultimaData = [...todas.map((t) => t.data)].sort().at(-1)!;
  const [aU, mU, dU] = partes(ultimaData);
  let refAno = aU;
  let refMes = mU;
  if (filtro.ano && filtro.mes && !filtro.dia && !filtro.periodoDe && !filtro.periodoAte) {
    refAno = Number(filtro.ano);
    refMes = Number(filtro.mes);
  }
  const totalDiasRef = diasNoMes(refAno, refMes);
  const refEhOUltimo = refAno === aU && refMes === mU;
  const encerrado = !(refEhOUltimo && dU < totalDiasRef);
  const diaCorte = encerrado ? totalDiasRef : dU;
  const iniRef = iso(refAno, refMes, 1);
  const corteRef = iso(refAno, refMes, diaCorte);
  const gastoRef = soma(gastos.filter((t) => t.data >= iniRef && t.data <= corteRef));
  const receitaRef = receitas
    .filter((t) => t.data >= iniRef && t.data <= corteRef)
    .reduce((s, t) => s + t.valor, 0);

  const mesesAntes: number[] = [];
  const receitasAntes: number[] = [];
  {
    let [a, m] = mesAnterior(refAno, refMes);
    for (let i = 0; i < 3; i++) {
      const chave = `${a}-${pad(m)}`;
      const totalG = soma(gastos.filter((t) => ym(t.data) === chave));
      const totalR = receitas.filter((t) => ym(t.data) === chave).reduce((s, t) => s + t.valor, 0);
      if (totalG > 0) mesesAntes.push(totalG);
      if (totalR > 0) receitasAntes.push(totalR);
      [a, m] = mesAnterior(a, m);
    }
  }
  const mediaGastoAntes = mesesAntes.length
    ? mesesAntes.reduce((s, v) => s + v, 0) / mesesAntes.length
    : null;
  const mediaReceitaAntes = receitasAntes.length
    ? receitasAntes.reduce((s, v) => s + v, 0) / receitasAntes.length
    : 0;
  // Receita que se espera no mês: o que já entrou ou a média dos meses anteriores (o maior).
  const receitaEsperadaRef = Math.max(receitaRef, mediaReceitaAntes);

  // ----- Metas -----
  const metaGeralGasto = metas.find(
    (m) => m.tipo === "gasto" && m.periodo === "mensal" && !m.categoriaId
  );
  const metaPoupancaMensal = metas.find((m) => m.tipo === "poupanca" && m.periodo === "mensal");

  const nomeMeta = (m: Meta) => {
    if (m.nome) return m.nome;
    if (m.tipo === "poupanca") return "Guardar";
    const cat = m.categoriaId ? nomeCat.get(m.categoriaId) : null;
    const sub = m.subcategoriaId ? nomeSub.get(m.subcategoriaId) : null;
    if (!cat) return "Gasto geral";
    return sub ? `${cat.nome} › ${sub.nome}` : cat.nome;
  };

  const itensMeta: MetaProgresso[] = metas.map((m) => {
    const janela =
      m.periodo === "pontual" && m.dataInicio && m.dataFim
        ? {
            ini: m.dataInicio,
            fim: m.dataFim,
            rotulo:
              m.dataInicio === m.dataFim
                ? dataBR(m.dataInicio)
                : `${dataBR(m.dataInicio)} a ${dataBR(m.dataFim)}`,
          }
        : { ini: iniRef, fim: iso(refAno, refMes, totalDiasRef), rotulo: nomeMes(refAno, refMes) };
    const fase: MetaProgresso["fase"] =
      janela.ini > ultimaData ? "futura" : ultimaData >= janela.fim ? "encerrada" : "andamento";
    const corte = fase === "encerrada" ? janela.fim : ultimaData;
    const total = diasEntre(janela.ini, janela.fim) + 1;
    const decorridos = fase === "futura" ? 0 : diasEntre(janela.ini, corte) + 1;
    const naJanela = (t: ExtratoTransacao) => t.data >= janela.ini && t.data <= corte;
    const cat = m.categoriaId ? nomeCat.get(m.categoriaId) : null;
    const base = {
      id: m.id,
      tipo: m.tipo,
      periodo: m.periodo,
      nome: nomeMeta(m),
      quando: m.periodo === "mensal" ? "todo mês" : janela.rotulo,
      cor: cat?.cor ?? (m.tipo === "poupanca" ? "#15803D" : "#2B3B34"),
      categoriaId: m.categoriaId,
      subcategoriaId: m.subcategoriaId,
      valor: m.valor,
      janela,
      fase,
    };

    if (fase === "futura") {
      return {
        ...base,
        realizado: 0,
        percentual: 0,
        esperadoAteAgora: null,
        projetado: null,
        status: "futura" as const,
        mensagem: `Começa em ${dataBR(janela.ini)}.`,
      };
    }

    if (m.tipo === "poupanca") {
      const gastosJ = gastos.filter(naJanela);
      const gastoJ = soma(gastosJ);
      const recJ = receitas.filter(naJanela).reduce((s, t) => s + t.valor, 0);
      const faltante = m.periodo === "mensal" ? Math.max(mediaReceitaAntes - recJ, 0) : 0;
      const av = avaliarPoupanca({
        sobra: recJ - gastoJ,
        receitaFaltante: faltante,
        meta: m.valor,
        decorridos,
        total,
        encerrada: fase === "encerrada",
        ritmo: ritmoDoDia(gastosJ, decorridos),
      });
      return {
        ...base,
        realizado: recJ - gastoJ,
        percentual: m.valor > 0 ? Math.max(((recJ - gastoJ) / m.valor) * 100, 0) : 0,
        esperadoAteAgora: null,
        projetado: av.projetado,
        status: av.status,
        mensagem: av.mensagem,
      };
    }

    const escopo = (t: ExtratoTransacao) =>
      m.subcategoriaId
        ? t.subcategoriaId === m.subcategoriaId
        : m.categoriaId
          ? t.categoriaId === m.categoriaId
          : true;
    const gastosJ = gastos.filter((t) => naJanela(t) && escopo(t));
    const realizado = soma(gastosJ);
    const ritmo = ritmoDoDia(gastosJ, decorridos);
    const av = avaliarLimite(realizado, m.valor, decorridos, total, fase === "encerrada", ritmo.tipico);
    return {
      ...base,
      realizado,
      percentual: m.valor > 0 ? (realizado / m.valor) * 100 : 0,
      esperadoAteAgora: av.esperado,
      projetado: av.projetado,
      status: av.status,
      mensagem: mensagemLimite({
        status: av.status,
        realizado,
        limite: m.valor,
        projetado: av.projetado,
        decorridos,
        total,
        rotulo: m.categoriaId ? `a meta de ${nomeMeta(m)}` : "o limite",
        ritmo,
      }),
    };
  });

  const ordemFase = { andamento: 0, futura: 1, encerrada: 2 } as const;
  const gravidade: Record<StatusMeta, number> = {
    estourou: 0, fora: 1, atencao: 2, falhou: 3, ok: 4, concluida: 5, futura: 6,
  };
  itensMeta.sort(
    (x, y) =>
      ordemFase[x.fase] - ordemFase[y.fase] ||
      gravidade[x.status] - gravidade[y.status] ||
      y.percentual - x.percentual
  );
  const emAlerta = (i: MetaProgresso) =>
    i.fase === "andamento" && ["atencao", "fora", "estourou"].includes(i.status);

  // ----- Projeção de gastos, sempre medida contra as metas e o saldo -----
  // Teto do mês: meta de gasto geral e/ou o que sobra da receita esperada depois de guardar a meta de poupança.
  const tetos: { valor: number; origem: string; metaId: string }[] = [];
  const itemGeral = itensMeta.find((i) => metaGeralGasto && i.id === metaGeralGasto.id);
  const itemPoup = itensMeta.find((i) => metaPoupancaMensal && i.id === metaPoupancaMensal.id);
  if (metaGeralGasto)
    tetos.push({
      valor: metaGeralGasto.valor,
      origem: "sua meta de gasto mensal",
      metaId: metaGeralGasto.id,
    });
  if (metaPoupancaMensal && receitaEsperadaRef > 0)
    tetos.push({
      valor: Math.max(receitaEsperadaRef - metaPoupancaMensal.valor, 0),
      origem: `sua meta de guardar ${dinheiro(metaPoupancaMensal.valor)} por mês`,
      metaId: metaPoupancaMensal.id,
    });
  const teto = tetos.length ? tetos.reduce((a, b) => (b.valor < a.valor ? b : a)) : null;

  let projecao: Projecao | null = null;
  if (gastoRef > 0 || mesesAntes.length > 0) {
    const gastosRef = gastos.filter((t) => t.data >= iniRef && t.data <= corteRef);
    const ritmoRef = ritmoDoDia(gastosRef, diaCorte);
    const diasRestantes = totalDiasRef - diaCorte;
    // Gasto até agora + ritmo do dia a dia nos dias que faltam (sem repetir pagamentos grandes pontuais).
    const exata = args.projecaoDoMes?.mes === `${refAno}-${pad(refMes)}` ? args.projecaoDoMes.valor : null;
    const projetadoMes = encerrado ? gastoRef : (exata ?? gastoRef + ritmoRef.tipico * diasRestantes);
    let status: Projecao["status"] = "sem_meta";
    let mensagem = encerrado
      ? `Em ${nomeMes(refAno, refMes)} você gastou ${dinheiro(gastoRef)}.`
      : exata !== null
        ? `Você já gastou ${dinheiro(gastoRef)} e o mês deve fechar em ${dinheiro(projetadoMes)}.`
        : `Você já gastou ${dinheiro(gastoRef)} e, no ritmo do dia a dia (${dinheiro(ritmoRef.tipico)} por dia), o mês deve fechar em ${dinheiro(projetadoMes)}.${notaPagamentosGrandes(ritmoRef)}`;
    let esperado: number | null = null;
    let limiteDiario: number | null = null;
    if (teto) {
      if (teto.valor > 0) {
        esperado = (teto.valor * diaCorte) / totalDiasRef;
        limiteDiario =
          diasRestantes > 0 ? Math.max(teto.valor - gastoRef, 0) / diasRestantes : null;
      }
      // Status e mensagem são os da própria meta (mesma conta, mesma redação).
      const origem = teto.metaId === metaPoupancaMensal?.id ? itemPoup : itemGeral;
      if (origem) {
        status = origem.status;
        mensagem = origem.mensagem;
      }
      if (teto.valor <= 0) status = "fora";
    } else if (!encerrado) {
      mensagem += " Defina uma meta de gasto ou de poupança pra eu dizer se você está no caminho.";
    }
    projecao = {
      mesRotulo: nomeMes(refAno, refMes),
      encerrado,
      gastoAteAgora: gastoRef,
      diaCorte,
      diasNoMes: totalDiasRef,
      diasRestantes,
      ritmoDiario: ritmoRef.tipico,
      ritmoBruto: ritmoRef.bruto,
      pagamentosGrandes: ritmoRef.excluido,
      saldoMes: receitaRef - gastoRef,
      projetado: projetadoMes,
      mediaAnteriores: mediaGastoAntes,
      mesesBase: mesesAntes.length,
      teto: teto?.valor ?? null,
      tetoOrigem: teto?.origem ?? null,
      esperadoAteAgora: esperado,
      limiteDiarioRestante: limiteDiario,
      status,
      mensagem,
    };
  }

  // ----- Taxa de poupança -----
  const ponto = (rotulo: string, f: Faixa): PontoPoupanca => {
    const r = receitas.filter((t) => dentro(t, f)).reduce((s, t) => s + t.valor, 0);
    const g = soma(gastos.filter((t) => dentro(t, f)));
    return { rotulo, receita: r, gasto: g, sobra: r - g, taxa: r > 0 ? ((r - g) / r) * 100 : null };
  };
  const [aFim, mFim] = partes(atual.fim);
  const serie: PontoPoupanca[] = [];
  {
    let a = aFim;
    let m = mFim;
    const lista: [number, number][] = [];
    for (let i = 0; i < 6; i++) {
      lista.unshift([a, m]);
      [a, m] = mesAnterior(a, m);
    }
    for (const [aa, mm] of lista) {
      serie.push(ponto(`${MESES_CURTOS[mm - 1]}/${String(aa).slice(2)}`, faixaMes(aa, mm)));
    }
  }

  // ----- Situação geral -----
  const emAndamento_ = itensMeta.filter((i) => i.fase === "andamento");
  const piores = emAndamento_.filter(emAlerta);
  let situacao: Insights["situacao"];
  if (metas.length === 0) {
    situacao = { nivel: "sem_metas", titulo: "Defina metas pra eu acompanhar seu caminho." };
  } else if (emAndamento_.length === 0) {
    situacao = { nivel: "ok", titulo: "Nenhuma meta em andamento agora." };
  } else if (piores.some((i) => i.status === "fora" || i.status === "estourou")) {
    situacao = { nivel: "fora", titulo: "Você está fora do caminho em alguma meta." };
  } else if (piores.length > 0) {
    situacao = { nivel: "atencao", titulo: "Atenção: o ritmo está apertado em alguma meta." };
  } else {
    situacao = { nivel: "ok", titulo: "Você está no caminho das suas metas." };
  }

  return {
    vazio: false,
    periodo: { atual: atual.rotulo, anterior: anterior.rotulo, emAndamento },
    comparacao: {
      atualRotulo: atual.rotulo,
      anteriorRotulo: anterior.rotulo,
      totalAtual,
      totalAnterior,
      delta: deltaTotal,
      percentual: pctTotal,
      linhas,
      resumo: frases.join(" "),
    },
    foraDoPadrao: { itens: itensFora.slice(0, 10), novos: novos.slice(0, 10) },
    recorrentes: {
      itens: recorrentes,
      totalMensal: totalFixo,
      percentualDoGasto: mediaMensalGasto > 0 ? (totalFixo / mediaMensalGasto) * 100 : null,
    },
    projecao,
    poupanca: {
      atual: ponto(atual.rotulo, atual),
      anterior: ponto(anterior.rotulo, anterior),
      serie,
    },
    metas: {
      mesRotulo: nomeMes(refAno, refMes),
      itens: itensMeta,
      alertas: itensMeta.filter(emAlerta).length,
    },
    situacao,
  };
}
