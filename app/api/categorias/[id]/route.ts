import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { chaveNome } from "@/lib/nome";
import { comDesfazer } from "@/lib/db/desfazer";
import { rota } from "@/lib/rota";

const editarSchema = z.object({
  nome: z.string().trim().min(1).optional(),
  cor: z.string().trim().min(1).optional(),
});

async function patchHandler(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const categoria = await db
    .select()
    .from(schema.categorias)
    .where(eq(schema.categorias.id, id))
    .get();
  if (!categoria) {
    return NextResponse.json({ erro: "Categoria não encontrada" }, { status: 404 });
  }
  if (categoria.protegida) {
    return NextResponse.json(
      { erro: "A categoria 'Outros' não pode ser editada" },
      { status: 400 }
    );
  }

  const parsed = editarSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ erro: parsed.error.message }, { status: 400 });
  }

  const novoNome = parsed.data.nome;
  if (novoNome) {
    const duplicada = (await db
      .select()
      .from(schema.categorias)
      .all())
      .find((c) => c.id !== id && chaveNome(c.nome) === chaveNome(novoNome));
    if (duplicada) {
      return NextResponse.json(
        { erro: `Já existe a categoria "${duplicada.nome}".` },
        { status: 409 }
      );
    }
  }

  await db.update(schema.categorias)
    .set(parsed.data)
    .where(eq(schema.categorias.id, id))
    .run();

  const atualizada = await db
    .select()
    .from(schema.categorias)
    .where(eq(schema.categorias.id, id))
    .get();
  return NextResponse.json(atualizada);
}

async function deleteHandler(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const categoria = await db
    .select()
    .from(schema.categorias)
    .where(eq(schema.categorias.id, id))
    .get();
  if (!categoria) {
    return NextResponse.json({ erro: "Categoria não encontrada" }, { status: 404 });
  }
  if (categoria.protegida) {
    return NextResponse.json(
      { erro: "A categoria 'Outros' não pode ser excluída" },
      { status: 400 }
    );
  }

  let transacoesAfetadas = 0;

  await db.transaction(async (tx) => {
    const subIds = (
      await tx
        .select({ id: schema.subcategorias.id })
        .from(schema.subcategorias)
        .where(eq(schema.subcategorias.categoriaId, id))
        .all()
    ).map((s) => s.id);

    const afetadas = await tx
      .select({ id: schema.extratoTransacoes.id })
      .from(schema.extratoTransacoes)
      .where(eq(schema.extratoTransacoes.categoriaId, id))
      .all();
    transacoesAfetadas = afetadas.length;

    await tx.update(schema.extratoTransacoes)
      .set({ categoriaId: null, subcategoriaId: null, status: "pendente" })
      .where(eq(schema.extratoTransacoes.categoriaId, id))
      .run();

    await tx.update(schema.fornecedores)
      .set({ categoriaId: null, subcategoriaId: null })
      .where(eq(schema.fornecedores.categoriaId, id))
      .run();

    // Na nuvem (Turso) as chaves estrangeiras não apagam em cascata: apaga os filhos à mão.
    await tx.delete(schema.fornecedorCategorias).where(eq(schema.fornecedorCategorias.categoriaId, id)).run();
    await tx.delete(schema.metas).where(eq(schema.metas.categoriaId, id)).run();
    for (const subId of subIds) {
      await tx.delete(schema.metas).where(eq(schema.metas.subcategoriaId, subId)).run();
      await tx.delete(schema.subcategorias)
        .where(eq(schema.subcategorias.id, subId))
        .run();
    }

    await tx.delete(schema.categorias).where(eq(schema.categorias.id, id)).run();
  });

  return NextResponse.json({ transacoesAfetadas });
}

export const PATCH = rota(comDesfazer("Editar categoria", patchHandler));

export const DELETE = rota(comDesfazer("Excluir categoria", deleteHandler));
