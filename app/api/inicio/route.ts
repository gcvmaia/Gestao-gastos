import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { hojeISO } from "@/lib/data";
import { resumoDoMes } from "@/lib/resumo/inicio";
import { rota } from "@/lib/rota";

async function _GET(request: NextRequest) {
  const cartaoId = request.nextUrl.searchParams.get("cartaoId");
  const doCartao = <T extends { cartaoId: string | null }>(l: T[]) =>
    cartaoId ? l.filter((x) => x.cartaoId === cartaoId) : l;
  const transacoes = doCartao(await db.select().from(schema.extratoTransacoes).all());
  const planos = doCartao(await db.select().from(schema.recorrencias).all());
  const categorias = await db.select().from(schema.categorias).all();
  return NextResponse.json(
    resumoDoMes(transacoes, planos, new Map(categorias.map((c) => [c.id, c.nome])), hojeISO())
  );
}

export const GET = rota(_GET);
