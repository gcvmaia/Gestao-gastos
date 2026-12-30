import { and, eq, inArray, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { categorizarTransacoes } from "@/lib/fornecedores/aprendizado";
import { comDesfazer } from "@/lib/db/desfazer";
import { rota } from "@/lib/rota";

const edicaoSchema = z.object({
  fornecedorId: z.string().trim().min(1),
  categoriaId: z.string().trim().min(1),
  subcategoriaId: z.string().trim().min(1),
});

const toggleSchema = z.object({
  status: z.enum(["sugerida", "confirmada"]),
});

const aprovarSchema = z.object({ aprovarRevisao: z.literal(true) });

// Destaques da conciliação ("Novo do extrato" / "Não achei no extrato"):
// qualquer edição/confirmação conta como revisão feita.
async function marcarRevisado(id: string) {
  await db.update(schema.extratoTransacoes)
    .set({ revisao: "revisado" })
    .where(
      and(
        eq(schema.extratoTransacoes.id, id),
        inArray(schema.extratoTransacoes.revisao, ["novo", "sem_extrato"])
      )
    )
    .run();
}

// Dois usos no mesmo endpoint (ver telas/interface-extrato.md): edição
// completa (fornecedor/categoria/subcategoria) ou toggle da flag de
// sugestão, distinguidos pelo formato do body.
// Remove uma transação individual (e desconta da contagem da importação de origem).
async function deleteHandler(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const transacao = await db
    .select()
    .from(schema.extratoTransacoes)
    .where(eq(schema.extratoTransacoes.id, id))
    .get();
  if (!transacao) {
    return NextResponse.json({ erro: "Transação não encontrada" }, { status: 404 });
  }

  const importacaoId = transacao.importacaoId;
  await db.transaction(async (tx) => {
    await tx.delete(schema.extratoTransacoes)
      .where(eq(schema.extratoTransacoes.id, id))
      .run();
    if (!importacaoId) return;
    await tx.update(schema.extratoImportacoes)
      .set({
        quantidadeTransacoes: sql`max(${schema.extratoImportacoes.quantidadeTransacoes} - 1, 0)`,
      })
      .where(eq(schema.extratoImportacoes.id, importacaoId))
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

  const transacao = await db
    .select()
    .from(schema.extratoTransacoes)
    .where(eq(schema.extratoTransacoes.id, id))
    .get();
  if (!transacao) {
    return NextResponse.json({ erro: "Transação não encontrada" }, { status: 404 });
  }

  if (body && typeof body === "object" && "cartaoId" in body) {
    const parsed = z.object({ cartaoId: z.string().min(1).nullable() }).safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ erro: "Corpo inválido" }, { status: 400 });
    }
    await db.update(schema.extratoTransacoes)
      .set({ cartaoId: parsed.data.cartaoId })
      .where(eq(schema.extratoTransacoes.id, id))
      .run();
  } else if (body && typeof body === "object" && "aprovarRevisao" in body) {
    // ✓ na linha destacada: aceita como está. Com categoria, já confirma.
    if (!aprovarSchema.safeParse(body).success) {
      return NextResponse.json({ erro: "Corpo inválido" }, { status: 400 });
    }
    await db.update(schema.extratoTransacoes)
      .set({
        revisao: "revisado",
        ...(transacao.categoriaId && transacao.subcategoriaId
          ? { status: "confirmada" as const }
          : {}),
      })
      .where(eq(schema.extratoTransacoes.id, id))
      .run();
  } else if (body && typeof body === "object" && "fornecedorId" in body) {
    const parsed = edicaoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ erro: parsed.error.message }, { status: 400 });
    }
    await categorizarTransacoes({
      transacaoIds: [id],
      fornecedorId: parsed.data.fornecedorId,
      categoriaId: parsed.data.categoriaId,
      subcategoriaId: parsed.data.subcategoriaId,
    });
    await marcarRevisado(id);
  } else if (body && typeof body === "object" && body.recusarSugestao === true) {
    // "✕" na etiqueta Sugerida: a sugestão sai da linha, que volta a Pendente.
    if (transacao.status !== "sugerida") {
      return NextResponse.json(
        { erro: "Só é possível recusar uma sugestão." },
        { status: 400 }
      );
    }
    await db.update(schema.extratoTransacoes)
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
    await db.update(schema.extratoTransacoes)
      .set({ status: parsed.data.status })
      .where(eq(schema.extratoTransacoes.id, id))
      .run();
    if (parsed.data.status === "confirmada") await marcarRevisado(id);
  }

  const atualizada = await db
    .select()
    .from(schema.extratoTransacoes)
    .where(eq(schema.extratoTransacoes.id, id))
    .get();
  return NextResponse.json(atualizada);
}

export const PATCH = rota(comDesfazer("Editar transação", patchHandler));

export const DELETE = rota(comDesfazer("Remover transação", deleteHandler));
