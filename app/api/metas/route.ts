import { randomUUID } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db/client";
import { comDesfazer } from "@/lib/db/desfazer";
import * as schema from "@/lib/db/schema";
import { rota } from "@/lib/rota";

async function _GET() {
  return NextResponse.json(await db.select().from(schema.metas).all());
}

const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const criarSchema = z.object({
  tipo: z.enum(["gasto", "poupanca"]),
  categoriaId: z.string().min(1).nullable().optional(),
  subcategoriaId: z.string().min(1).nullable().optional(),
  valor: z.number().positive(),
  periodo: z.enum(["mensal", "pontual"]),
  dataInicio: data.nullable().optional(),
  dataFim: data.nullable().optional(),
  nome: z.string().trim().max(60).nullable().optional(),
});

function erro(mensagem: string, status = 400) {
  return NextResponse.json({ erro: mensagem }, { status });
}

// Cria a meta. Metas mensais iguais (mesmo tipo/categoria/subcategoria) só atualizam o valor.
async function postHandler(request: Request) {
  const parsed = criarSchema.safeParse(await request.json());
  if (!parsed.success) return erro("Informe o tipo, o período e um valor maior que zero.");
  const d = parsed.data;

  // Poupança é sempre geral (sem categoria).
  const categoriaId = d.tipo === "poupanca" ? null : (d.categoriaId ?? null);
  const subcategoriaId = d.tipo === "poupanca" ? null : (d.subcategoriaId ?? null);

  if (subcategoriaId && !categoriaId) return erro("Escolha a categoria da subcategoria.");
  if (categoriaId) {
    const cat = await db
      .select()
      .from(schema.categorias)
      .where(eq(schema.categorias.id, categoriaId))
      .get();
    if (!cat) return erro("Categoria não encontrada.", 404);
  }
  if (subcategoriaId) {
    const sub = await db
      .select()
      .from(schema.subcategorias)
      .where(eq(schema.subcategorias.id, subcategoriaId))
      .get();
    if (!sub || sub.categoriaId !== categoriaId) return erro("Subcategoria não pertence à categoria.");
  }

  let dataInicio: string | null = null;
  let dataFim: string | null = null;
  if (d.periodo === "pontual") {
    if (!d.dataInicio || !d.dataFim) return erro("Informe a data de início e a de fim.");
    if (d.dataInicio > d.dataFim) return erro("A data de início deve vir antes da de fim.");
    dataInicio = d.dataInicio;
    dataFim = d.dataFim;
  }

  if (d.periodo === "mensal") {
    const existente = await db
      .select()
      .from(schema.metas)
      .where(
        and(
          eq(schema.metas.tipo, d.tipo),
          eq(schema.metas.periodo, "mensal"),
          categoriaId ? eq(schema.metas.categoriaId, categoriaId) : isNull(schema.metas.categoriaId),
          subcategoriaId
            ? eq(schema.metas.subcategoriaId, subcategoriaId)
            : isNull(schema.metas.subcategoriaId)
        )
      )
      .get();
    if (existente) {
      await db.update(schema.metas)
        .set({ valor: d.valor, nome: d.nome || existente.nome })
        .where(eq(schema.metas.id, existente.id))
        .run();
      return NextResponse.json({ ...existente, valor: d.valor });
    }
  }

  const meta = {
    id: randomUUID(),
    tipo: d.tipo,
    categoriaId,
    subcategoriaId,
    valor: d.valor,
    periodo: d.periodo,
    dataInicio,
    dataFim,
    nome: d.nome || null,
  };
  await db.insert(schema.metas).values(meta).run();
  return NextResponse.json(meta, { status: 201 });
}

export const POST = rota(comDesfazer("Definir meta", postHandler));

export const GET = rota(_GET);
