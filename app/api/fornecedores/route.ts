import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { chaveNome } from "@/lib/nome";
import { fornecedoresDoCartao, ligarAoCartao } from "@/lib/cartoes";
import { comDesfazer } from "@/lib/db/desfazer";
import { rota } from "@/lib/rota";

function ordenarPrincipalPrimeiro<T extends { subcategoriaId: string }>(
  pares: T[],
  subcategoriaPrincipalId: string | null
): T[] {
  return [...pares].sort(
    (a, b) =>
      Number(b.subcategoriaId === subcategoriaPrincipalId) -
      Number(a.subcategoriaId === subcategoriaPrincipalId)
  );
}

async function _GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim();

  const fornecedores = q
    ? await db
        .select()
        .from(schema.fornecedores)
        .where(
          sql`lower(${schema.fornecedores.nome}) like ${`%${q.toLowerCase()}%`}`
        )
        .all()
    : await db.select().from(schema.fornecedores).all();

  const variacoes = await db.select().from(schema.fornecedorVariacoes).all();
  const pares = await db.select().from(schema.fornecedorCategorias).all();
  const contagens = await db
    .select({
      fornecedorId: schema.extratoTransacoes.fornecedorId,
      total: sql<number>`count(*)`,
    })
    .from(schema.extratoTransacoes)
    .groupBy(schema.extratoTransacoes.fornecedorId)
    .all();

  const ligacoes = await db.select().from(schema.fornecedorCartoes).all();
  const visiveis = await fornecedoresDoCartao(fornecedores, request.nextUrl.searchParams.get("cartaoId"));

  const resultado = visiveis.map((f) => ({
    cartaoIds: ligacoes.filter((l) => l.fornecedorId === f.id).map((l) => l.cartaoId),
    ...f,
    categorias: ordenarPrincipalPrimeiro(
      pares.filter((p) => p.fornecedorId === f.id),
      f.subcategoriaId
    ),
    variacoes: variacoes.filter((v) => v.fornecedorId === f.id),
    transacoesVinculadas:
      contagens.find((c) => c.fornecedorId === f.id)?.total ?? 0,
  }));

  return NextResponse.json(resultado);
}

const criarSchema = z.object({
  nome: z.string().trim().min(1),
  categoriaId: z.string().trim().min(1).nullable().optional(),
  subcategoriaId: z.string().trim().min(1).nullable().optional(),
  categorias: z
    .array(
      z.object({
        categoriaId: z.string().trim().min(1),
        subcategoriaId: z.string().trim().min(1),
      })
    )
    .optional(),
  variacoes: z.array(z.string().trim().min(1)).optional(),
  cartaoId: z.string().min(1).optional(),
});

async function postHandler(request: Request) {
  const parsed = criarSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ erro: parsed.error.message }, { status: 400 });
  }

  const duplicado = (await db
    .select()
    .from(schema.fornecedores)
    .all())
    .find((f) => chaveNome(f.nome) === chaveNome(parsed.data.nome));
  if (duplicado) {
    return NextResponse.json(
      {
        erro: `Já existe o fornecedor "${duplicado.nome}".`,
        existenteId: duplicado.id,
      },
      { status: 409 }
    );
  }

  const principal =
    parsed.data.categoriaId && parsed.data.subcategoriaId
      ? {
          categoriaId: parsed.data.categoriaId,
          subcategoriaId: parsed.data.subcategoriaId,
        }
      : (parsed.data.categorias?.[0] ?? null);

  const fornecedor = {
    id: randomUUID(),
    nome: parsed.data.nome,
    categoriaId: principal?.categoriaId ?? null,
    subcategoriaId: principal?.subcategoriaId ?? null,
  };

  const pares = [...(principal ? [principal] : []), ...(parsed.data.categorias ?? [])];

  await db.transaction(async (tx) => {
    await tx.insert(schema.fornecedores).values(fornecedor).run();
    for (const par of pares) {
      await tx.insert(schema.fornecedorCategorias)
        .values({ id: randomUUID(), fornecedorId: fornecedor.id, ...par })
        .onConflictDoNothing()
        .run();
    }
    if (parsed.data.cartaoId) await ligarAoCartao(fornecedor.id, parsed.data.cartaoId, tx);
    for (const textoBruto of parsed.data.variacoes ?? []) {
      await tx.insert(schema.fornecedorVariacoes)
        .values({ id: randomUUID(), fornecedorId: fornecedor.id, textoBruto })
        .run();
    }
  });

  return NextResponse.json(fornecedor, { status: 201 });
}

export const POST = rota(comDesfazer("Criar fornecedor", postHandler));

export const GET = rota(_GET);
