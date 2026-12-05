import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db/client";
import { comDesfazer } from "@/lib/db/desfazer";
import * as schema from "@/lib/db/schema";
import { rota } from "@/lib/rota";

const editarSchema = z.object({
  valor: z.number().positive().optional(),
  nome: z.string().trim().max(60).nullable().optional(),
});

async function patchHandler(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const parsed = editarSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ erro: "Informe um valor maior que zero." }, { status: 400 });
  }
  if (Object.keys(parsed.data).length === 0) return NextResponse.json({ ok: true });
  const resultado = await db
    .update(schema.metas)
    .set({
      ...(parsed.data.valor !== undefined ? { valor: parsed.data.valor } : {}),
      ...(parsed.data.nome !== undefined ? { nome: parsed.data.nome || null } : {}),
    })
    .where(eq(schema.metas.id, id))
    .run();
  if (resultado.rowsAffected === 0) {
    return NextResponse.json({ erro: "Meta não encontrada." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}

async function deleteHandler(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await db.delete(schema.metas).where(eq(schema.metas.id, id)).run();
  return NextResponse.json({ ok: true });
}

export const PATCH = rota(comDesfazer("Editar meta", patchHandler));
export const DELETE = rota(comDesfazer("Remover meta", deleteHandler));
