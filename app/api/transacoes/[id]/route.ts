import { eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { categorizarTransacoes } from "@/lib/fornecedores/aprendizado";
import { comDesfazer } from "@/lib/db/desfazer";

const edicaoSchema = z.object({
  fornecedorId: z.string().trim().min(1),
  categoriaId: z.string().trim().min(1),
  subcategoriaId: z.string().trim().min(1),
});

const toggleSchema = z.object({
  status: z.enum(["sugerida", "confirmada"]),
});

// Dois usos no mesmo endpoint (ver telas/interface-extrato.md): edição
// completa (fornecedor/categoria/subcategoria) ou toggle da flag de
// sugestão, distinguidos pelo formato do body.
// Remove uma transação individual (e desconta da contagem da importação de origem).
async function deleteHandler(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const transacao = db
    .select()
    .from(schema.extratoTransacoes)
    .where(eq(schema.extratoTransacoes.id, id))
    .get();
  if (!transacao) {
    return NextResponse.json({ erro: "Transação não encontrada" }, { status: 404 });
  }

  db.transaction((tx) => {
    tx.delete(schema.extratoTransacoes)
      .where(eq(schema.extratoTransacoes.id, id))
      .run();
    tx.update(schema.extratoImportacoes)
      .set({
        quantidadeTransacoes: sql`max(${schema.extratoImportacoes.quantidadeTransacoes} - 1, 0)`,
      })
      .where(eq(schema.extratoImportacoes.id, transacao.importacaoId))
      .run();
  });

  return NextResponse.json({ ok: true });
}

async function patchHandler(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();

  const transacao = db
    .select()
    .from(schema.extratoTransacoes)
    .where(eq(schema.extratoTransacoes.id, id))
    .get();
  if (!transacao) {
    return NextResponse.json({ erro: "Transação não encontrada" }, { status: 404 });
  }

  if (body && typeof body === "object" && "fornecedorId" in body) {
    const parsed = edicaoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ erro: parsed.error.message }, { status: 400 });
    }
    categorizarTransacoes({
      transacaoIds: [id],
      fornecedorId: parsed.data.fornecedorId,
      categoriaId: parsed.data.categoriaId,
      subcategoriaId: parsed.data.subcategoriaId,
    });
  } else if (body && typeof body === "object" && body.recusarSugestao === true) {
    // "✕" na etiqueta Sugerida: a sugestão sai da linha, que volta a Pendente.
    if (transacao.status !== "sugerida") {
      return NextResponse.json(
        { erro: "Só é possível recusar uma sugestão." },
        { status: 400 }
      );
    }
    db.update(schema.extratoTransacoes)
      .set({
        fornecedorId: null,
        categoriaId: null,
        subcategoriaId: null,
        status: "pendente",
        origemSugestao: null,
      })
      .where(eq(schema.extratoTransacoes.id, id))
      .run();
  } else {
    const parsed = toggleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ erro: parsed.error.message }, { status: 400 });
    }
    db.update(schema.extratoTransacoes)
      .set({ status: parsed.data.status })
      .where(eq(schema.extratoTransacoes.id, id))
      .run();
  }

  const atualizada = db
    .select()
    .from(schema.extratoTransacoes)
    .where(eq(schema.extratoTransacoes.id, id))
    .get();
  return NextResponse.json(atualizada);
}

export const PATCH = comDesfazer("Editar transação", patchHandler);

export const DELETE = comDesfazer("Remover transação", deleteHandler);
