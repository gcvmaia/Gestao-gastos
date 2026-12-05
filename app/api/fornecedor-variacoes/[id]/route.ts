import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { comDesfazer } from "@/lib/db/desfazer";
import { rota } from "@/lib/rota";

async function deleteHandler(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await db.delete(schema.fornecedorVariacoes)
    .where(eq(schema.fornecedorVariacoes.id, id))
    .run();
  return NextResponse.json({ ok: true });
}

export const DELETE = rota(comDesfazer("Remover variação de texto", deleteHandler));
