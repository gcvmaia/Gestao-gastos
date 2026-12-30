import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { chaveNome } from "@/lib/nome";
import { ligarAoCartao, resolverCartao } from "@/lib/cartoes";
import { lancarVencidas } from "@/lib/recorrencias";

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
    cartaoId: z.string().trim().min(1).optional(),
    /** Dinheiro que entrou: `fornecedorNome` é de onde veio. */
    receita: z.boolean().optional(),
    /** Compra parcelada: `valor` é o total. */
    parcelas: z.number().int().min(2).max(120).optional(),
    /** Gasto fixo mensal: `valor` é o de cada mês; `meses` null = para sempre. */
    fixo: z.object({ meses: z.number().int().min(1).max(600).nullable() }).optional(),
  })
  .refine((b) => (b.receita ? Boolean(b.fornecedorNome) : b.fornecedorId || b.fornecedorNome), {
    message: "Informe o fornecedor.",
  });

export type Lancamento = z.infer<typeof lancamentoSchema>;

/**
 * Cria o lançamento manual. Resolve o fornecedor pelo id ou pelo nome (cria
 * se não existir) e, sem categoria informada, usa a principal do fornecedor.
 * Com categoria + subcategoria o lançamento já nasce confirmado.
 */
export async function criarLancamentoManual(dados: Lancamento) {
  // Receita não cria fornecedor nem categoria, pra não aparecer na lista de gastos.
  if (dados.receita) {
    const receita = {
      id: randomUUID(),
      importacaoId: null,
      data: dados.data,
      descricaoBruta: dados.fornecedorNome!.trim(),
      valor: Math.round(dados.valor * 100) / 100,
      fornecedorId: null,
      categoriaId: null,
      subcategoriaId: null,
      status: "confirmada" as const,
      origem: "manual" as const,
      lancadoEm: new Date().toISOString(),
      cartaoId: null,
    };
    await db.insert(schema.extratoTransacoes).values(receita).run();
    return { ...receita, fornecedorNome: receita.descricaoBruta };
  }
  const cartaoId = await resolverCartao(dados.cartaoId);
  const criada = await db.transaction(async (tx) => {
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

    if (cartaoId) await ligarAoCartao(fornecedor.id, cartaoId, tx);

    if (dados.parcelas || dados.fixo) {
      const plano = {
        id: randomUUID(),
        tipo: dados.parcelas ? ("parcela" as const) : ("fixo" as const),
        fornecedorId: fornecedor.id,
        fornecedorNome: fornecedor.nome,
        categoriaId,
        subcategoriaId,
        cartaoId,
        valor: Math.round(dados.valor * 100) / 100,
        meses: dados.parcelas ?? dados.fixo!.meses,
        primeiraData: dados.data,
        geradas: 0,
        criadoEm: new Date().toISOString(),
      };
      await tx.insert(schema.recorrencias).values(plano).run();
      return {
        id: plano.id,
        categoriaId,
        subcategoriaId,
        cartaoId,
        valor: -plano.valor,
        fornecedorId: fornecedor.id,
        fornecedorNome: fornecedor.nome,
      };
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
      cartaoId,
    };
    await tx.insert(schema.extratoTransacoes).values(transacao).run();
    return { ...transacao, fornecedorNome: fornecedor.nome };
  });
  // Se a primeira parcela (ou o fixo) já venceu, entra no Extrato agora.
  if (dados.parcelas || dados.fixo) await lancarVencidas();
  return criada;
}
