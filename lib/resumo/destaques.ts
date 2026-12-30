import { somarMeses } from "@/lib/data";
import type * as schema from "@/lib/db/schema";

type Transacao = typeof schema.extratoTransacoes.$inferSelect;
type Destaque = { nome: string; valor: number; percentual: number } | null;

export type Destaques = {
  total: number;
  /** Categoria que mais pesou; filtrando uma categoria, a subcategoria. */
  maior: Destaque;
  maiorRotulo: "categoria" | "subcategoria";
  fornecedor: Destaque;
  /** Gasto no período anterior do mesmo tamanho (null se não dá pra comparar). */
  anterior: number | null;
};

const DIA = 86_400_000;
const emDias = (d: string) => Date.parse(`${d}T00:00:00Z`) / DIA;
const deDias = (n: number) => new Date(n * DIA).toISOString().slice(0, 10);

/** Mês(es) cheio(s) compara com os meses anteriores; o resto, com os dias anteriores. */
export function periodoAnterior(de: string, ate: string): { de: string; ate: string } | null {
  if (!de || !ate) return null;
  const fimDoMes = deDias(emDias(ate) + 1).endsWith("-01");
  if (de.endsWith("-01") && fimDoMes) {
    const meses =
      (Number(ate.slice(0, 4)) - Number(de.slice(0, 4))) * 12 +
      Number(ate.slice(5, 7)) - Number(de.slice(5, 7)) + 1;
    return { de: somarMeses(de, -meses), ate: deDias(emDias(de) - 1) };
  }
  const dias = emDias(ate) - emDias(de) + 1;
  return { de: deDias(emDias(de) - dias), ate: deDias(emDias(de) - 1) };
}

export function calcularDestaques(
  transacoes: Transacao[],
  o: {
    de: string;
    ate: string;
    categoriaId: string | null;
    categorias: Map<string, string>;
    subcategorias: Map<string, string>;
    fornecedores: Map<string, string>;
  }
): Destaques {
  const gastos = transacoes.filter(
    (t) =>
      t.status === "confirmada" &&
      t.valor < 0 &&
      (!o.categoriaId || t.categoriaId === o.categoriaId)
  );
  const entre = (de: string, ate: string) =>
    gastos.filter((t) => (!de || t.data >= de) && (!ate || t.data <= ate));
  const soma = (l: Transacao[]) => l.reduce((s, t) => s + Math.abs(t.valor), 0);

  const atual = entre(o.de, o.ate);
  const total = soma(atual);

  function maiorPor(chave: (t: Transacao) => string | null, nomes: Map<string, string>): Destaque {
    const grupos = new Map<string, number>();
    for (const t of atual) {
      const id = chave(t);
      if (id) grupos.set(id, (grupos.get(id) ?? 0) + Math.abs(t.valor));
    }
    const m = [...grupos.entries()].sort((a, b) => b[1] - a[1])[0];
    return m
      ? { nome: nomes.get(m[0]) ?? "Sem nome", valor: m[1], percentual: (m[1] / total) * 100 }
      : null;
  }

  const antes = periodoAnterior(o.de, o.ate);
  const listaAntes = antes ? entre(antes.de, antes.ate) : [];

  return {
    total,
    maior: o.categoriaId
      ? maiorPor((t) => t.subcategoriaId, o.subcategorias)
      : maiorPor((t) => t.categoriaId, o.categorias),
    maiorRotulo: o.categoriaId ? "subcategoria" : "categoria",
    fornecedor: maiorPor((t) => t.fornecedorId, o.fornecedores),
    anterior: listaAntes.length ? soma(listaAntes) : null,
  };
}
