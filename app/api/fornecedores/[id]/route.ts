import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { chaveNome } from "@/lib/nome";
import { comDesfazer } from "@/lib/db/desfazer";
import { rota } from "@/lib/rota";

const editarSchema = z.object({
  nome: z.string().trim().min(1).optional(),
  categoriaId: z.string().trim().min(1).nullable().optional(),
  subcategoriaId: z.string().trim().min(1).nullable().optional(),
  // Lista COMPLETA de combinações do fornecedor (substitui a atual). A "principal"
  // é categoriaId/subcategoriaId; se omitida, vale a primeira da lista.
  categorias: z
    .array(
      z.object({
        categoriaId: z.string().trim().min(1),
        subcategoriaId: z.string().trim().min(1),
      })
    )
    .optional(),
  variacoesAdicionar: z.array(z.string().trim().min(1)).optional(),
  atualizarConfirmadas: z.boolean().optional(),
});

async function patchHandler(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const fornecedor = await db
    .select()
    .from(schema.fornecedores)
    .where(eq(schema.fornecedores.id, id))
    .get();
  if (!fornecedor) {
    return NextResponse.json({ erro: "Fornecedor não encontrado" }, { status: 404 });
  }

  const parsed = editarSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ erro: parsed.error.message }, { status: 400 });
  }

  const novoNome = parsed.data.nome;
  if (novoNome) {
    const duplicado = (await db
      .select()
      .from(schema.fornecedores)
      .all())
      .find((f) => f.id !== id && chaveNome(f.nome) === chaveNome(novoNome));
    if (duplicado) {
      return NextResponse.json(
        { erro: `Já existe o fornecedor "${duplicado.nome}".` },
        { status: 409 }
      );
    }
  }

  const {
    variacoesAdicionar,
    atualizarConfirmadas,
    categorias: paresRecebidos,
    ...camposRecebidos
  } = parsed.data;

  await db.transaction(async (tx) => {
    let camposFornecedor = { ...camposRecebidos };
    let lista: { categoriaId: string; subcategoriaId: string }[] | null = null;

    if (paresRecebidos) {
      const vistos = new Set<string>();
      lista = paresRecebidos.filter((p) => {
        if (vistos.has(p.subcategoriaId)) return false;
        vistos.add(p.subcategoriaId);
        return true;
      });
      const explicita =
        camposFornecedor.categoriaId && camposFornecedor.subcategoriaId
          ? {
              categoriaId: camposFornecedor.categoriaId,
              subcategoriaId: camposFornecedor.subcategoriaId,
            }
          : null;
      const principal = explicita ?? lista[0] ?? null;
      if (principal && !lista.some((p) => p.subcategoriaId === principal.subcategoriaId)) {
        lista = [principal, ...lista];
      }
      camposFornecedor = {
        ...camposFornecedor,
        categoriaId: principal?.categoriaId ?? null,
        subcategoriaId: principal?.subcategoriaId ?? null,
      };
    }

    if (Object.keys(camposFornecedor).length > 0) {
      await tx.update(schema.fornecedores)
        .set(camposFornecedor)
        .where(eq(schema.fornecedores.id, id))
        .run();
    }

    for (const textoBruto of variacoesAdicionar ?? []) {
      await tx.insert(schema.fornecedorVariacoes)
        .values({ id: randomUUID(), fornecedorId: id, textoBruto })
        .run();
    }

    const categoriaId =
      "categoriaId" in camposFornecedor
        ? camposFornecedor.categoriaId
        : fornecedor.categoriaId;
    const subcategoriaId =
      "subcategoriaId" in camposFornecedor
        ? camposFornecedor.subcategoriaId
        : fornecedor.subcategoriaId;

    if (lista) {
      await tx.delete(schema.fornecedorCategorias)
        .where(eq(schema.fornecedorCategorias.fornecedorId, id))
        .run();
      for (const par of lista) {
        await tx.insert(schema.fornecedorCategorias)
          .values({ id: randomUUID(), fornecedorId: id, ...par })
          .run();
      }
    } else if (categoriaId && subcategoriaId) {
      await tx.insert(schema.fornecedorCategorias)
        .values({ id: randomUUID(), fornecedorId: id, categoriaId, subcategoriaId })
        .onConflictDoNothing()
        .run();
    }

    // "Atualizar confirmadas" só faz sentido quando há uma única combinação:
    // com várias, cada transação pode legitimamente estar numa delas.
    const umaSoCombinacao = !lista || lista.length <= 1;

    if (atualizarConfirmadas && umaSoCombinacao && categoriaId && subcategoriaId) {
      await tx.update(schema.extratoTransacoes)
        .set({ categoriaId, subcategoriaId })
        .where(
          and(
            eq(schema.extratoTransacoes.fornecedorId, id),
            eq(schema.extratoTransacoes.status, "confirmada")
          )
        )
        .run();
    }
  });

  const atualizado = await db
    .select()
    .from(schema.fornecedores)
    .where(eq(schema.fornecedores.id, id))
    .get();
  return NextResponse.json(atualizado);
}

async function deleteHandler(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const fornecedor = await db
    .select()
    .from(schema.fornecedores)
    .where(eq(schema.fornecedores.id, id))
    .get();
  if (!fornecedor) {
    return NextResponse.json({ erro: "Fornecedor não encontrado" }, { status: 404 });
  }

  await db.transaction(async (tx) => {
    await tx.update(schema.extratoTransacoes)
      .set({ fornecedorId: null })
      .where(eq(schema.extratoTransacoes.fornecedorId, id))
      .run();

    // Na nuvem (Turso) as chaves estrangeiras não apagam em cascata: apaga os filhos à mão.
    await tx.delete(schema.fornecedorCategorias).where(eq(schema.fornecedorCategorias.fornecedorId, id)).run();
    await tx.delete(schema.fornecedorCartoes).where(eq(schema.fornecedorCartoes.fornecedorId, id)).run();
    await tx.delete(schema.fornecedorVariacoes).where(eq(schema.fornecedorVariacoes.fornecedorId, id)).run();
    await tx.delete(schema.fornecedores).where(eq(schema.fornecedores.id, id)).run();
  });

  return NextResponse.json({ ok: true });
}

export const PATCH = rota(comDesfazer("Editar fornecedor", patchHandler));

export const DELETE = rota(comDesfazer("Excluir fornecedor", deleteHandler));
