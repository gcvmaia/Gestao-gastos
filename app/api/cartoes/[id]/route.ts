import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db/client";
import { comDesfazer } from "@/lib/db/desfazer";
import * as schema from "@/lib/db/schema";
import { rota } from "@/lib/rota";

const editarSchema = z.object({
  nome: z.string().trim().min(1).max(40).optional(),
  tipo: z.enum(["credito", "debito"]).optional(),
});

type Contexto = { params: Promise<{ id: string }> };

async function patchHandler(request: Request, { params }: Contexto) {
  const { id } = await params;
  const parsed = editarSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ erro: "Corpo inválido" }, { status: 400 });
  await db.update(schema.cartoes).set(parsed.data).where(eq(schema.cartoes.id, id)).run();
  return NextResponse.json({ ok: true });
}

/** Apaga o cartão; os gastos continuam, só ficam sem cartão. */
async function deleteHandler(_request: Request, { params }: Contexto) {
  const { id } = await params;
  await db.transaction(async (tx) => {
    await tx.update(schema.extratoTransacoes).set({ cartaoId: null }).where(eq(schema.extratoTransacoes.cartaoId, id)).run();
    await tx.update(schema.recorrencias).set({ cartaoId: null }).where(eq(schema.recorrencias.cartaoId, id)).run();
    await tx.delete(schema.fornecedorCartoes).where(eq(schema.fornecedorCartoes.cartaoId, id)).run();
    await tx.delete(schema.cartoes).where(eq(schema.cartoes.id, id)).run();
  });
  return NextResponse.json({ ok: true });
}

export const PATCH = rota(comDesfazer("Editar cartão", patchHandler));
export const DELETE = rota(comDesfazer("Excluir cartão", deleteHandler));
