import { randomUUID } from "node:crypto";
import { and, desc, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { comDesfazer } from "@/lib/db/desfazer";
import { conciliar } from "@/lib/conciliacao";
import { normalizarTexto } from "@/lib/fornecedores/matching";
import { rota } from "@/lib/rota";
import { resolverCartao } from "@/lib/cartoes";

async function _GET() {
  const importacoes = await db
    .select()
    .from(schema.extratoImportacoes)
    .orderBy(desc(schema.extratoImportacoes.dataImportacao))
    .all();
  return NextResponse.json(importacoes);
}

const transacaoSchema = z.object({
  data: z.string().min(1),
  descricaoBruta: z.string().min(1),
  valor: z.number(),
  moedaOriginal: z.string().nullable(),
  valorOriginal: z.number().nullable(),
  cotacaoUsada: z.number().nullable(),
  possivelDuplicado: z.boolean(),
  fornecedorId: z.string().nullable(),
  categoriaId: z.string().nullable(),
  subcategoriaId: z.string().nullable(),
  status: z.enum(["pendente", "sugerida"]),
  origemSugestao: z.enum(["exata", "parcial"]).nullable(),
});

const confirmarSchema = z.object({
  nomeArquivo: z.string().min(1),
  identificadorArquivo: z.string().min(1),
  transacoes: z.array(transacaoSchema).min(1),
  cartaoId: z.string().min(1).optional(),
});

// Grava a importação confirmada (payload já ajustado pelo usuário no
// preview — cotações editadas) em uma única transação SQL.
async function postHandler(request: Request) {
  const parsed = confirmarSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ erro: parsed.error.message }, { status: 400 });
  }

  const importacaoId = randomUUID();
  const cartaoId = await resolverCartao(parsed.data.cartaoId);
  const resumo = { casados: 0, novos: 0, semExtrato: 0 };

  await db.transaction(async (tx) => {
    await tx.insert(schema.extratoImportacoes)
      .values({
        id: importacaoId,
        nomeArquivo: parsed.data.nomeArquivo,
        identificadorArquivo: parsed.data.identificadorArquivo,
        quantidadeTransacoes: parsed.data.transacoes.length,
      })
      .run();

    // Lançamentos feitos à mão (app/atalho) que ainda não casaram com nenhum extrato.
    const semExtratoAinda = await tx
      .select()
      .from(schema.extratoTransacoes)
      .where(
        and(
          eq(schema.extratoTransacoes.origem, "manual"),
          isNull(schema.extratoTransacoes.importacaoId)
        )
      )
      .all();

    // Lançamento de outro cartão não casa com o extrato deste.
    const manuais = semExtratoAinda.filter(
      (m) => !cartaoId || !m.cartaoId || m.cartaoId === cartaoId
    );
    const resultado = conciliar(parsed.data.transacoes, manuais);

    const novasLinhas: (typeof schema.extratoTransacoes.$inferInsert)[] = [];
    for (const [i, t] of parsed.data.transacoes.entries()) {
      const manualId = resultado.pares.get(i);
      if (manualId) {
        // Casou: o lançamento manual passa a ser esta linha do extrato (data e
        // descrição reais do banco), mantendo fornecedor/categoria que você deu.
        const manual = manuais.find((m) => m.id === manualId)!;
        await tx.update(schema.extratoTransacoes)
          .set({
            importacaoId,
            data: t.data,
            descricaoBruta: t.descricaoBruta,
            valor: t.valor,
            moedaOriginal: t.moedaOriginal,
            valorOriginal: t.valorOriginal,
            cotacaoUsada: t.cotacaoUsada,
            revisao: manual.revisao === "revisado" ? "revisado" : null,
            cartaoId: cartaoId ?? manual.cartaoId,
          })
          .where(eq(schema.extratoTransacoes.id, manualId))
          .run();

        // Aprende o texto do banco pra esse fornecedor (próximos extratos já vêm sugeridos).
        if (manual.fornecedorId && normalizarTexto(t.descricaoBruta)) {
          const variacoes = await tx
            .select()
            .from(schema.fornecedorVariacoes)
            .where(eq(schema.fornecedorVariacoes.fornecedorId, manual.fornecedorId))
            .all();
          const jaExiste = variacoes.some(
            (v) => normalizarTexto(v.textoBruto) === normalizarTexto(t.descricaoBruta)
          );
          if (!jaExiste) {
            await tx.insert(schema.fornecedorVariacoes)
              .values({
                id: randomUUID(),
                fornecedorId: manual.fornecedorId,
                textoBruto: t.descricaoBruta,
              })
              .run();
          }
        }
        resumo.casados++;
        continue;
      }

      const novo = resultado.novos.has(i);
      if (novo) resumo.novos++;
      novasLinhas.push({
        id: randomUUID(),
        importacaoId,
        ...t,
        origem: "extrato",
        cartaoId,
        revisao: novo ? "novo" : null,
      });
    }

    // Em lotes: na nuvem cada ida ao banco custa uma viagem pela rede.
    for (let i = 0; i < novasLinhas.length; i += 100) {
      await tx.insert(schema.extratoTransacoes).values(novasLinhas.slice(i, i + 100)).run();
    }

    for (const id of resultado.semExtrato) {
      const manual = manuais.find((m) => m.id === id);
      if (!manual || manual.revisao !== null) continue;
      await tx.update(schema.extratoTransacoes)
        .set({ revisao: "sem_extrato" })
        .where(eq(schema.extratoTransacoes.id, id))
        .run();
      resumo.semExtrato++;
    }
  });

  const importacao = await db
    .select()
    .from(schema.extratoImportacoes)
    .where(eq(schema.extratoImportacoes.id, importacaoId))
    .get();
  return NextResponse.json({ ...importacao, conciliacao: resumo }, { status: 201 });
}

export const POST = rota(comDesfazer("Importar extrato", postHandler));

export const GET = rota(_GET);
