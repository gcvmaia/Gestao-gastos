import { randomUUID } from "node:crypto";
import { and, desc, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { comDesfazer } from "@/lib/db/desfazer";
import { conciliar } from "@/lib/conciliacao";
import { normalizarTexto } from "@/lib/fornecedores/matching";

export async function GET() {
  const importacoes = db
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
});

// Grava a importação confirmada (payload já ajustado pelo usuário no
// preview — cotações editadas) em uma única transação SQL.
async function postHandler(request: Request) {
  const parsed = confirmarSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ erro: parsed.error.message }, { status: 400 });
  }

  const importacaoId = randomUUID();
  const resumo = { casados: 0, novos: 0, semExtrato: 0 };

  db.transaction((tx) => {
    tx.insert(schema.extratoImportacoes)
      .values({
        id: importacaoId,
        nomeArquivo: parsed.data.nomeArquivo,
        identificadorArquivo: parsed.data.identificadorArquivo,
        quantidadeTransacoes: parsed.data.transacoes.length,
      })
      .run();

    // Lançamentos feitos à mão (app/atalho) que ainda não casaram com nenhum extrato.
    const manuais = tx
      .select()
      .from(schema.extratoTransacoes)
      .where(
        and(
          eq(schema.extratoTransacoes.origem, "manual"),
          isNull(schema.extratoTransacoes.importacaoId)
        )
      )
      .all();

    const resultado = conciliar(parsed.data.transacoes, manuais);

    parsed.data.transacoes.forEach((t, i) => {
      const manualId = resultado.pares.get(i);
      if (manualId) {
        // Casou: o lançamento manual passa a ser esta linha do extrato (data e
        // descrição reais do banco), mantendo fornecedor/categoria que você deu.
        const manual = manuais.find((m) => m.id === manualId)!;
        tx.update(schema.extratoTransacoes)
          .set({
            importacaoId,
            data: t.data,
            descricaoBruta: t.descricaoBruta,
            valor: t.valor,
            moedaOriginal: t.moedaOriginal,
            valorOriginal: t.valorOriginal,
            cotacaoUsada: t.cotacaoUsada,
            revisao: manual.revisao === "revisado" ? "revisado" : null,
          })
          .where(eq(schema.extratoTransacoes.id, manualId))
          .run();

        // Aprende o texto do banco pra esse fornecedor (próximos extratos já vêm sugeridos).
        if (manual.fornecedorId && normalizarTexto(t.descricaoBruta)) {
          const variacoes = tx
            .select()
            .from(schema.fornecedorVariacoes)
            .where(eq(schema.fornecedorVariacoes.fornecedorId, manual.fornecedorId))
            .all();
          const jaExiste = variacoes.some(
            (v) => normalizarTexto(v.textoBruto) === normalizarTexto(t.descricaoBruta)
          );
          if (!jaExiste) {
            tx.insert(schema.fornecedorVariacoes)
              .values({
                id: randomUUID(),
                fornecedorId: manual.fornecedorId,
                textoBruto: t.descricaoBruta,
              })
              .run();
          }
        }
        resumo.casados++;
        return;
      }

      const novo = resultado.novos.has(i);
      if (novo) resumo.novos++;
      tx.insert(schema.extratoTransacoes)
        .values({
          id: randomUUID(),
          importacaoId,
          ...t,
          origem: "extrato",
          revisao: novo ? "novo" : null,
        })
        .run();
    });

    for (const id of resultado.semExtrato) {
      const manual = manuais.find((m) => m.id === id);
      if (!manual || manual.revisao !== null) continue;
      tx.update(schema.extratoTransacoes)
        .set({ revisao: "sem_extrato" })
        .where(eq(schema.extratoTransacoes.id, id))
        .run();
      resumo.semExtrato++;
    }
  });

  const importacao = db
    .select()
    .from(schema.extratoImportacoes)
    .where(eq(schema.extratoImportacoes.id, importacaoId))
    .get();
  return NextResponse.json({ ...importacao, conciliacao: resumo }, { status: 201 });
}

export const POST = comDesfazer("Importar extrato", postHandler);
