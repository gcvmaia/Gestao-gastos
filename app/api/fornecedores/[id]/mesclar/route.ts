import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { comDesfazer } from "@/lib/db/desfazer";
import { rota } from "@/lib/rota";
import { ligarAoCartao } from "@/lib/cartoes";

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
    await db.select().from(schema.fornecedores).where(eq(schema.fornecedores.id, principalId)).get(),
    await db.select().from(schema.fornecedores).where(eq(schema.fornecedores.id, secundarioId)).get(),
  ];
  if (!principal || !secundario) {
    return NextResponse.json({ erro: "Fornecedor não encontrado" }, { status: 404 });
  }

  await db.transaction(async (tx) => {
    const paresSecundario = await tx
      .select()
      .from(schema.fornecedorCategorias)
      .where(eq(schema.fornecedorCategorias.fornecedorId, secundarioId))
      .all();
    for (const par of paresSecundario) {
      await tx.insert(schema.fornecedorCategorias)
        .values({
          id: randomUUID(),
          fornecedorId: principalId,
          categoriaId: par.categoriaId,
          subcategoriaId: par.subcategoriaId,
        })
        .onConflictDoNothing()
        .run();
    }
    const ligacoes = await tx.select().from(schema.fornecedorCartoes).all();
    const doPrincipal = ligacoes.filter((l) => l.fornecedorId === principalId);
    const doSecundario = ligacoes.filter((l) => l.fornecedorId === secundarioId);
    // Sem cartão = aparece em todos; só soma ligações se os dois tiverem.
    if (doPrincipal.length > 0 && doSecundario.length > 0) {
      for (const l of doSecundario) await ligarAoCartao(principalId, l.cartaoId, tx);
    } else if (doPrincipal.length > 0) {
      await tx.delete(schema.fornecedorCartoes).where(eq(schema.fornecedorCartoes.fornecedorId, principalId)).run();
    }
    await tx.delete(schema.fornecedorCartoes).where(eq(schema.fornecedorCartoes.fornecedorId, secundarioId)).run();
    await tx.update(schema.recorrencias)
      .set({ fornecedorId: principalId, fornecedorNome: principal.nome })
      .where(eq(schema.recorrencias.fornecedorId, secundarioId))
      .run();

    if (!principal.categoriaId && secundario.categoriaId) {
      await tx.update(schema.fornecedores)
        .set({
          categoriaId: secundario.categoriaId,
          subcategoriaId: secundario.subcategoriaId,
        })
        .where(eq(schema.fornecedores.id, principalId))
        .run();
    }

    await tx.update(schema.fornecedorVariacoes)
      .set({ fornecedorId: principalId })
      .where(eq(schema.fornecedorVariacoes.fornecedorId, secundarioId))
      .run();

    await tx.update(schema.extratoTransacoes)
      .set({ fornecedorId: principalId })
      .where(eq(schema.extratoTransacoes.fornecedorId, secundarioId))
      .run();

    // Na nuvem (Turso) as chaves estrangeiras não apagam em cascata: apaga os filhos à mão.
    await tx.delete(schema.fornecedorCategorias)
      .where(eq(schema.fornecedorCategorias.fornecedorId, secundarioId))
      .run();
    await tx.delete(schema.fornecedorVariacoes)
      .where(eq(schema.fornecedorVariacoes.fornecedorId, secundarioId))
      .run();
    await tx.delete(schema.fornecedores)
      .where(eq(schema.fornecedores.id, secundarioId))
      .run();
  });

  return NextResponse.json({ ok: true });
}

export const POST = rota(comDesfazer("Mesclar fornecedores", postHandler));
