import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, type Banco } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { hojeISO, somarMeses } from "@/lib/data";
import { valorDaParcela } from "@/lib/parcelas";

type Recorrencia = typeof schema.recorrencias.$inferSelect;

/**
 * Transforma em lançamento tudo o que já venceu das parcelas e gastos fixos.
 * Pode ser chamada quantas vezes for: `geradas` e o índice único evitam repetir,
 * e um lançamento apagado à mão não volta.
 */
export async function lancarVencidas(banco: Banco = db) {
  const planos = await banco.select().from(schema.recorrencias).all();
  const hoje = hojeISO();
  const vencidos = planos.filter(
    (p) => (p.meses === null || p.geradas < p.meses) && somarMeses(p.primeiraData, p.geradas) <= hoje
  );
  if (vencidos.length === 0) return;

  const fornecedores = await banco.select().from(schema.fornecedores).all();
  const subcategorias = await banco.select().from(schema.subcategorias).all();
  for (const plano of vencidos) await lancarUm(banco, plano, fornecedores, subcategorias, hoje);
}

async function lancarUm(
  banco: Banco,
  plano: Recorrencia,
  fornecedores: (typeof schema.fornecedores.$inferSelect)[],
  subcategorias: (typeof schema.subcategorias.$inferSelect)[],
  hoje: string
) {
  // Categoria ou fornecedor podem ter sido apagados depois do cadastro.
  const fornecedor =
    fornecedores.find((f) => f.id === plano.fornecedorId) ??
    fornecedores.find((f) => f.nome === plano.fornecedorNome);
  const sub = subcategorias.find((s) => s.id === plano.subcategoriaId);
  const categoriaId = sub && sub.categoriaId === plano.categoriaId ? sub.categoriaId : null;

  let numero = plano.geradas;
  while (plano.meses === null || numero < plano.meses) {
    const data = somarMeses(plano.primeiraData, numero);
    if (data > hoje) break;
    numero++;
    const valor =
      plano.tipo === "parcela" ? valorDaParcela(plano.valor, plano.meses!, numero) : plano.valor;
    await banco
      .insert(schema.extratoTransacoes)
      .values({
        id: randomUUID(),
        importacaoId: null,
        data,
        descricaoBruta: "",
        valor: -valor,
        fornecedorId: fornecedor?.id ?? null,
        categoriaId,
        subcategoriaId: categoriaId ? sub!.id : null,
        status: categoriaId ? "confirmada" : "pendente",
        origem: "manual",
        lancadoEm: new Date().toISOString(),
        cartaoId: plano.cartaoId,
        recorrenciaId: plano.id,
        parcelaNumero: numero,
      })
      .onConflictDoNothing()
      .run();
  }
  await banco
    .update(schema.recorrencias)
    .set({ geradas: numero })
    .where(eq(schema.recorrencias.id, plano.id))
    .run();
}
