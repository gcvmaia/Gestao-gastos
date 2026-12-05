import { getDocumentProxy } from "unpdf";
import type { LinhaConvertida } from "./converter";

/**
 * Leitor de extrato em PDF da XP.
 *
 * Layout esperado (uma tabela com 4 colunas):
 *
 *   Data                  | Descrição                         | Valor      | Saldo
 *   09/10/26 às 09:59:56  | Pix enviado para Fulano ... Em    | -R$ 10,00  | R$ 1.367,22
 *                         | Estacionamento                    |            |
 *
 * Particularidades que o leitor trata:
 * - A descrição pode quebrar em várias linhas dentro da célula.
 * - As células são centralizadas na vertical: data/valor/saldo ficam no
 *   meio das linhas da descrição, não alinhados à primeira. Por isso o
 *   texto é associado à transação pela posição vertical (não por "linha").
 * - O ano pode vir com 2 dígitos (26 -> 2026).
 * - Valor negativo = saída (gasto); positivo = entrada.
 */

export type ItemPdf = {
  texto: string;
  x: number;
  /** Cresce de cima para baixo na página. */
  y: number;
  largura: number;
  altura: number;
};

const RE_DATA = /(\d{2})\/(\d{2})\/(\d{4}|\d{2})/;
const RE_DINHEIRO = /([-+−–]?)\s*R\$\s*([-+−–]?)\s*(\d{1,3}(?:\.\d{3})*|\d+),(\d{2})/;
const RE_RUIDO = /^(p[aá]gina|page)\s+\d+/i;

function semAcento(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

function mediana(valores: number[]): number {
  if (valores.length === 0) return 0;
  const ordenados = [...valores].sort((a, b) => a - b);
  return ordenados[Math.floor(ordenados.length / 2)];
}

export function parseDinheiro(texto: string): number | null {
  const m = RE_DINHEIRO.exec(texto);
  if (!m) return null;
  const sinal = m[1] || m[2];
  const negativo = sinal === "-" || sinal === "−" || sinal === "–";
  const numero = Number.parseFloat(`${m[3].replace(/\./g, "")}.${m[4]}`);
  if (!Number.isFinite(numero)) return null;
  return negativo ? -numero : numero;
}

export function parseDataXp(texto: string): string | null {
  const m = RE_DATA.exec(texto);
  if (!m) return null;
  const [, dia, mes, anoBruto] = m;
  const ano = anoBruto.length === 2 ? `20${anoBruto}` : anoBruto;
  const d = Number(dia);
  const mm = Number(mes);
  if (d < 1 || d > 31 || mm < 1 || mm > 12) return null;
  return `${ano}-${mes}-${dia}`;
}

type Colunas = { descricao: number; valor: number; saldo: number; yCabecalho: number };

function acharCabecalho(itens: ItemPdf[]): Colunas | null {
  const por = (nome: string) =>
    itens.find((i) => semAcento(i.texto) === nome);
  const data = por("data");
  const descricao = por("descricao");
  const valor = por("valor");
  const saldo = por("saldo");
  if (!data || !descricao || !valor || !saldo) return null;
  return {
    descricao: descricao.x,
    valor: valor.x,
    saldo: saldo.x,
    yCabecalho: Math.max(data.y, descricao.y, valor.y, saldo.y),
  };
}

/** Junta itens da mesma linha visual (mesmo y), da esquerda pra direita. */
function montarLinhas(itens: ItemPdf[], alturaTexto: number): { y: number; texto: string }[] {
  const ordenados = [...itens].sort((a, b) => a.y - b.y || a.x - b.x);
  const grupos: ItemPdf[][] = [];
  for (const item of ordenados) {
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && Math.abs(item.y - ultimo[0].y) <= alturaTexto * 0.5) {
      ultimo.push(item);
    } else {
      grupos.push([item]);
    }
  }
  return grupos.map((grupo) => {
    grupo.sort((a, b) => a.x - b.x);
    let texto = "";
    let fimAnterior: number | null = null;
    for (const item of grupo) {
      const precisaEspaco =
        fimAnterior === null ? false : item.x - fimAnterior > alturaTexto * 0.15;
      texto += (precisaEspaco ? " " : "") + item.texto.trim();
      fimAnterior = item.x + item.largura;
    }
    return {
      y: grupo.reduce((s, i) => s + i.y, 0) / grupo.length,
      texto: texto.replace(/\s+/g, " ").trim(),
    };
  });
}

/**
 * Distribui as linhas de descrição (ordenadas) entre as âncoras (uma por
 * transação, na posição da data), mantendo a ordem e minimizando a distância
 * vertical de cada linha à sua âncora. Resolve o caso de descrição com 2+
 * linhas centralizada em relação à data.
 */
function distribuirLinhas(ys: number[], ancoras: number[], altura: number): number[] {
  const n = ys.length;
  const m = ancoras.length;
  const penalidadeVazio = (3 * altura) ** 2;
  const INF = Number.POSITIVE_INFINITY;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(INF));
  const volta: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  dp[0][0] = 0;
  for (let j = 1; j <= m; j++) {
    for (let i = 0; i <= n; i++) {
      let custoGrupo = 0;
      for (let k = i; k >= 0; k--) {
        if (k < i) custoGrupo += (ys[k] - ancoras[j - 1]) ** 2;
        if (dp[j - 1][k] === INF) continue;
        const custo = dp[j - 1][k] + custoGrupo + (k === i ? penalidadeVazio : 0);
        if (custo < dp[j][i]) {
          dp[j][i] = custo;
          volta[j][i] = k;
        }
      }
    }
  }
  const dono = Array(n).fill(-1);
  let i = n;
  for (let j = m; j >= 1; j--) {
    const k = volta[j][i];
    for (let l = k; l < i; l++) dono[l] = j - 1;
    i = k;
  }
  return dono;
}

/** Interpreta os itens de texto de UMA página. `colunasAnteriores` vale para páginas sem cabeçalho repetido. */
export function interpretarPagina(
  itensBrutos: ItemPdf[],
  larguraPagina: number,
  colunasAnteriores: Colunas | null
): { linhas: LinhaConvertida[]; colunas: Colunas | null } {
  const itens = itensBrutos.filter((i) => i.texto.trim() !== "");
  const colunas = acharCabecalho(itens) ?? colunasAnteriores;

  const xDescricao = colunas?.descricao ?? larguraPagina * 0.19;
  const xValor = colunas?.valor ?? larguraPagina * 0.72;
  const xSaldo = colunas?.saldo ?? larguraPagina * 0.9;
  const tolerancia = larguraPagina * 0.01;

  const corpo = colunas
    ? itens.filter((i) => i.y > colunas.yCabecalho + 1)
    : itens.filter((i) => !["data", "descricao", "valor", "saldo"].includes(semAcento(i.texto)));

  const alturaTexto = mediana(corpo.map((i) => i.altura)) || 10;

  const colData = corpo.filter((i) => i.x < xDescricao - tolerancia);
  const colDescricao = corpo.filter(
    (i) => i.x >= xDescricao - tolerancia && i.x < xValor - tolerancia
  );
  const colValor = corpo.filter((i) => i.x >= xValor - tolerancia && i.x < xSaldo - tolerancia);

  // Âncoras: uma por data encontrada na coluna Data (data + hora podem vir em itens separados).
  const linhasData = montarLinhas(colData, alturaTexto);
  const ancoras = linhasData.filter((l) => RE_DATA.test(l.texto));
  if (ancoras.length === 0) return { linhas: [], colunas };

  const linhasDescricao = montarLinhas(colDescricao, alturaTexto).filter(
    (l) => l.texto !== "" && !RE_RUIDO.test(l.texto)
  );
  // Descarta ruído (título, rodapé...) longe de qualquer transação.
  const limite = alturaTexto * 5;
  const uteis = linhasDescricao.filter((l) =>
    ancoras.some((a) => Math.abs(a.y - l.y) <= limite)
  );

  const dono = distribuirLinhas(
    uteis.map((l) => l.y),
    ancoras.map((a) => a.y),
    alturaTexto
  );

  const linhasValor = montarLinhas(colValor, alturaTexto);
  const resultado: LinhaConvertida[] = [];

  ancoras.forEach((ancora, idx) => {
    const data = parseDataXp(ancora.texto);
    const descricaoBruta = uteis
      .filter((_, k) => dono[k] === idx)
      .map((l) => l.texto)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();

    // Valor: linha da coluna Valor mais próxima da âncora.
    const candidatos = linhasValor
      .filter((l) => parseDinheiro(l.texto) !== null)
      .sort((a, b) => Math.abs(a.y - ancora.y) - Math.abs(b.y - ancora.y));
    const valor = candidatos[0] ? parseDinheiro(candidatos[0].texto) : null;

    if (!data || !descricaoBruta || valor === null) return;
    resultado.push({ data, descricaoBruta, valor, moedaOriginal: null });
  });

  return { linhas: resultado, colunas };
}

export async function parsePdfXp(conteudo: ArrayBuffer): Promise<LinhaConvertida[]> {
  const pdf = await getDocumentProxy(new Uint8Array(conteudo));
  const resultado: LinhaConvertida[] = [];
  let colunas: Colunas | null = null;

  for (let numero = 1; numero <= pdf.numPages; numero++) {
    const pagina = await pdf.getPage(numero);
    const { width } = pagina.getViewport({ scale: 1 });
    const conteudoTexto = await pagina.getTextContent();

    const itens: ItemPdf[] = [];
    for (const item of conteudoTexto.items) {
      if (!("str" in item)) continue;
      itens.push({
        texto: item.str,
        x: item.transform[4],
        y: -item.transform[5],
        largura: item.width,
        altura: item.height || Math.abs(item.transform[3]),
      });
    }

    const pagina_ = interpretarPagina(itens, width, colunas);
    colunas = pagina_.colunas;
    resultado.push(...pagina_.linhas);
  }

  return resultado;
}
