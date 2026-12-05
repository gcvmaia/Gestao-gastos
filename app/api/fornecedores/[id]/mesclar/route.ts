import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { comDesfazer } from "@/lib/db/desfazer";

const mesclarSchema = z.object({
  secundarioId: z.string().trim().min(1),
});

async function postHandler(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: principalId } = await params;
  const parsed = mesclarSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ erro: parsed.error.message }, { status: 400 });
  }
  const { secundarioId } = parsed.data;

  if (secundarioId === principalId) {
    return NextResponse.json(
      { erro: "Não é possível mesclar um fornecedor com ele mesmo" },
      { status: 400 }
    );
  }

  const [principal, secundario] = [
    db.select().from(schema.fornecedores).where(eq(schema.fornecedores.id, principalId)).get(),
    db.select().from(schema.fornecedores).where(eq(schema.fornecedores.id, secundarioId)).get(),
  ];
  if (!principal || !secundario) {
    return NextResponse.json({ erro: "Fornecedor não encontrado" }, { status: 404 });
  }

  db.transaction((tx) => {
    const paresSecundario = tx
      .select()
      .from(schema.fornecedorCategorias)
      .where(eq(schema.fornecedorCategorias.fornecedorId, secundarioId))
      .all();
    for (const par of paresSecundario) {
      tx.insert(schema.fornecedorCategorias)
        .values({
          id: randomUUID(),
          fornecedorId: principalId,
          categoriaId: par.categoriaId,
          subcategoriaId: par.subcategoriaId,
        })
        .onConflictDoNothing()
        .run();
    }
    if (!principal.categoriaId && secundario.categoriaId) {
      tx.update(schema.fornecedores)
        .set({
          categoriaId: secundario.categoriaId,
          subcategoriaId: secundario.subcategoriaId,
        })
        .where(eq(schema.fornecedores.id, principalId))
        .run();
    }

    tx.update(schema.fornecedorVariacoes)
      .set({ fornecedorId: principalId })
      .where(eq(schema.fornecedorVariacoes.fornecedorId, secundarioId))
      .run();

    tx.update(schema.extratoTransacoes)
      .set({ fornecedorId: principalId })
      .where(eq(schema.extratoTransacoes.fornecedorId, secundarioId))
      .run();

    tx.delete(schema.fornecedores)
      .where(eq(schema.fornecedores.id, secundarioId))
      .run();
  });

  return NextResponse.json({ ok: true });
}

export const POST = comDesfazer("Mesclar fornecedores", postHandler);
