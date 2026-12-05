import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { comDesfazer } from "@/lib/db/desfazer";
import { rota } from "@/lib/rota";

// FK cascade no schema (extrato_transacoes.importacao_id) já remove as
// transações vinculadas junto — foreign_keys=ON está habilitado no client.
async function deleteHandler(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const importacao = await db
    .select()
    .from(schema.extratoImportacoes)
    .where(eq(schema.extratoImportacoes.id, id))
    .get();
  if (!importacao) {
    return NextResponse.json({ erro: "Importação não encontrada" }, { status: 404 });
  }

  await db.transaction(async (tx) => {
    // Lançamentos feitos à mão que tinham casado com este extrato não somem:
    // voltam a ser só lançamentos manuais.
    await tx.update(schema.extratoTransacoes)
      .set({ importacaoId: null, revisao: null })
      .where(
        and(
          eq(schema.extratoTransacoes.importacaoId, id),
          eq(schema.extratoTransacoes.origem, "manual")
        )
      )
      .run();
    // Na nuvem (Turso) as chaves estrangeiras não apagam em cascata: apaga os filhos à mão.
    await tx.delete(schema.extratoTransacoes)
      .where(eq(schema.extratoTransacoes.importacaoId, id))
      .run();
    await tx.delete(schema.extratoImportacoes)
      .where(eq(schema.extratoImportacoes.id, id))
      .run();
  });

  return NextResponse.json({ ok: true });
}

export const DELETE = rota(comDesfazer("Remover importação", deleteHandler));
