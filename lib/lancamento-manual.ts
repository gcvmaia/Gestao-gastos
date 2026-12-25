import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { chaveNome } from "@/lib/nome";

/** Corpo aceito para lançar um gasto à mão (tela do app hoje; atalho do iPhone depois). */
export const lancamentoSchema = z
  .object({
    data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    /** Valor gasto, positivo (é guardado como negativo, igual ao extrato). */
    valor: z.number().positive(),
    fornecedorId: z.string().trim().min(1).optional(),
    fornecedorNome: z.string().trim().min(1).optional(),
    categoriaId: z.string().trim().min(1).optional(),
    subcategoriaId: z.string().trim().min(1).optional(),
  })
  .refine((b) => b.fornecedorId || b.fornecedorNome, {
    message: "Informe o fornecedor.",
  });

export type Lancamento = z.infer<typeof lancamentoSchema>;

/**
 * Cria o lançamento manual. Resolve o fornecedor pelo id ou pelo nome (cria
 * se não existir) e, sem categoria informada, usa a principal do fornecedor.
 * Com categoria + subcategoria o lançamento já nasce confirmado.
 */
export async function criarLancamentoManual(dados: Lancamento) {
  return await db.transaction(async (tx) => {
    const todos = await tx.select().from(schema.fornecedores).all();
    let fornecedor = dados.fornecedorId
      ? todos.find((f) => f.id === dados.fornecedorId)
      : todos.find((f) => chaveNome(f.nome) === chaveNome(dados.fornecedorNome!));
    if (!fornecedor && dados.fornecedorId) {
      throw new Error("Fornecedor não encontrado.");
    }

    let categoriaId = dados.categoriaId ?? fornecedor?.categoriaId ?? null;
    // A subcategoria de sempre só vale se a categoria escolhida for a mesma.
    let subcategoriaId =
      dados.subcategoriaId ??
      (categoriaId === fornecedor?.categoriaId ? fornecedor?.subcategoriaId : null) ??
      null;
    if (categoriaId && subcategoriaId) {
      const sub = await tx
        .select()
        .from(schema.subcategorias)
        .where(eq(schema.subcategorias.id, subcategoriaId))
        .get();
      if (!sub || sub.categoriaId !== categoriaId) {
        categoriaId = null;
        subcategoriaId = null;
      }
    } else {
      subcategoriaId = null;
    }

    if (!fornecedor) {
      fornecedor = {
        id: randomUUID(),
        nome: dados.fornecedorNome!.trim(),
        categoriaId,
        subcategoriaId,
      };
      await tx.insert(schema.fornecedores).values(fornecedor).run();
    } else if (!fornecedor.subcategoriaId && categoriaId && subcategoriaId) {
      // Fornecedor que ainda não tinha classificação passa a ter esta.
      await tx.update(schema.fornecedores)
        .set({ categoriaId, subcategoriaId })
        .where(eq(schema.fornecedores.id, fornecedor.id))
        .run();
    }
    if (categoriaId && subcategoriaId) {
      await tx.insert(schema.fornecedorCategorias)
        .values({ id: randomUUID(), fornecedorId: fornecedor.id, categoriaId, subcategoriaId })
        .onConflictDoNothing()
        .run();
    }

    const transacao = {
      id: randomUUID(),
      importacaoId: null,
      data: dados.data,
      descricaoBruta: "",
      valor: -Math.round(dados.valor * 100) / 100,
      fornecedorId: fornecedor.id,
      categoriaId,
      subcategoriaId,
      status: categoriaId && subcategoriaId ? ("confirmada" as const) : ("pendente" as const),
      origem: "manual" as const,
      lancadoEm: new Date().toISOString(),
    };
    await tx.insert(schema.extratoTransacoes).values(transacao).run();
    return { ...transacao, fornecedorNome: fornecedor.nome };
  });
}
