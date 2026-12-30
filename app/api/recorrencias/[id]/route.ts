import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db/client";
import { comDesfazer } from "@/lib/db/desfazer";
import * as schema from "@/lib/db/schema";
import { rota } from "@/lib/rota";

const editarSchema = z.object({
  valor: z.number().positive().optional(),
  meses: z.number().int().min(1).max(600).nullable().optional(),
});

type Contexto = { params: Promise<{ id: string }> };

/** Muda o valor/duração de um gasto fixo. Vale das próximas cobranças em diante. */
async function patchHandler(request: Request, { params }: Contexto) {
  const { id } = await params;
  const parsed = editarSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ erro: "Corpo inválido" }, { status: 400 });
  await db.update(schema.recorrencias).set(parsed.data).where(eq(schema.recorrencias.id, id)).run();
  return NextResponse.json({ ok: true });
}

/**
 * `?historico=1` apaga também o que já foi lançado (cadastro errado). Sem isso,
 * o que já foi pago continua no Extrato e só param as próximas cobranças.
 */
async function deleteHandler(request: Request, { params }: Contexto) {
  const { id } = await params;
  const tudo = new URL(request.url).searchParams.get("historico") === "1";
  await db.transaction(async (tx) => {
    if (tudo) {
      await tx.delete(schema.extratoTransacoes).where(eq(schema.extratoTransacoes.recorrenciaId, id)).run();
    }
    await tx.delete(schema.recorrencias).where(eq(schema.recorrencias.id, id)).run();
  });
  return NextResponse.json({ ok: true });
}

export const PATCH = rota(comDesfazer("Editar gasto fixo", patchHandler));
export const DELETE = rota(comDesfazer("Remover parcela/fixo", deleteHandler));
