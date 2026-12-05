import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { encontrarFornecedorParaTexto, normalizarTexto } from "./matching";

type CategorizacaoAplicada = {
  transacaoIds: string[];
  fornecedorId: string;
  categoriaId: string;
  subcategoriaId: string;
};

/**
 * Aplica fornecedor/categoria/subcategoria a um conjunto de transações
 * (bulk ou individual — mesma lógica pros dois, ver telas/interface-extrato.md).
 * Registra variação de texto inédita, atualiza a categoria "padrão" do
 * fornecedor, marca as transações como confirmadas, e propaga sugestão pra
 * outras transações pendentes/sugeridas compatíveis.
 */
export async function categorizarTransacoes({
  transacaoIds,
  fornecedorId,
  categoriaId,
  subcategoriaId,
}: CategorizacaoAplicada) {
  await db.transaction(async (tx) => {
    const transacoes = await tx
      .select()
      .from(schema.extratoTransacoes)
      .where(inArray(schema.extratoTransacoes.id, transacaoIds))
      .all();

    const variacoesExistentes = await tx
      .select()
      .from(schema.fornecedorVariacoes)
      .where(eq(schema.fornecedorVariacoes.fornecedorId, fornecedorId))
      .all();
    const normalizadasExistentes = new Set(
      variacoesExistentes.map((v) => normalizarTexto(v.textoBruto))
    );

    for (const transacao of transacoes) {
      const normalizada = normalizarTexto(transacao.descricaoBruta);
      if (normalizada && !normalizadasExistentes.has(normalizada)) {
        await tx.insert(schema.fornecedorVariacoes)
          .values({
            id: randomUUID(),
            fornecedorId,
            textoBruto: transacao.descricaoBruta,
          })
          .run();
        normalizadasExistentes.add(normalizada);
      }

      await tx.update(schema.extratoTransacoes)
        .set({
          fornecedorId,
          categoriaId,
          subcategoriaId,
          status: "confirmada",
          origemSugestao: null,
        })
        .where(eq(schema.extratoTransacoes.id, transacao.id))
        .run();
    }

    // A combinação usada passa a ser a "principal" (base das sugestões) e é
    // acrescentada às combinações do fornecedor — sem apagar as outras.
    await tx.update(schema.fornecedores)
      .set({ categoriaId, subcategoriaId })
      .where(eq(schema.fornecedores.id, fornecedorId))
      .run();
    await tx.insert(schema.fornecedorCategorias)
      .values({ id: randomUUID(), fornecedorId, categoriaId, subcategoriaId })
      .onConflictDoNothing()
      .run();
  });

  await propagarSugestoes(fornecedorId, transacaoIds);
}

/**
 * Propaga a sugestão pra outras transações pendentes sem fornecedor/categoria (fora das
 * recém-categorizadas) cujo texto bruto combine com o fornecedor recém
 * atualizado — "aprendizado é imediato, inclusive dentro do mesmo import".
 * Nunca toca transações já confirmadas.
 */
export async function propagarSugestoes(
  fornecedorId: string,
  excluirIds: string[] = []
) {
  const fornecedor = await db
    .select()
    .from(schema.fornecedores)
    .where(eq(schema.fornecedores.id, fornecedorId))
    .get();
  if (!fornecedor) return;

  const variacoes = await db
    .select()
    .from(schema.fornecedorVariacoes)
    .where(eq(schema.fornecedorVariacoes.fornecedorId, fornecedorId))
    .all();

  const catalogo = [
    {
      id: fornecedor.id,
      nome: fornecedor.nome,
      categoriaId: fornecedor.categoriaId,
      subcategoriaId: fornecedor.subcategoriaId,
      variacoes: variacoes.map((v) => normalizarTexto(v.textoBruto)),
    },
  ];

  const candidatas = (
    await db
      .select()
      .from(schema.extratoTransacoes)
      .where(inArray(schema.extratoTransacoes.status, ["pendente"]))
      .all()
  )
    // Só sugere pra linhas sem fornecedor e sem categoria: nunca sobrescreve
    // uma sugestão anterior (inclusive uma que o usuário já viu) nem dados existentes.
    .filter(
      (t) => !excluirIds.includes(t.id) && !t.fornecedorId && !t.categoriaId
    );

  for (const transacao of candidatas) {
    const sugestao = encontrarFornecedorParaTexto(
      transacao.descricaoBruta,
      catalogo
    );
    if (!sugestao) continue;

    await db.update(schema.extratoTransacoes)
      .set({
        fornecedorId: sugestao.fornecedorId,
        categoriaId: sugestao.categoriaId,
        subcategoriaId: sugestao.subcategoriaId,
        status: "sugerida",
        origemSugestao: sugestao.origemSugestao,
      })
      .where(eq(schema.extratoTransacoes.id, transacao.id))
      .run();
  }
}
