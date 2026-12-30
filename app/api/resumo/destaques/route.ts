import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { calcularDestaques } from "@/lib/resumo/destaques";
import { rota } from "@/lib/rota";

async function _GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const cartaoId = q.get("cartaoId");
  let transacoes = await db.select().from(schema.extratoTransacoes).all();
  if (cartaoId) transacoes = transacoes.filter((t) => t.cartaoId === cartaoId);
  const nomes = async (tabela: typeof schema.categorias | typeof schema.subcategorias | typeof schema.fornecedores) =>
    new Map((await db.select({ id: tabela.id, nome: tabela.nome }).from(tabela).all()).map((x) => [x.id, x.nome]));

  return NextResponse.json(
    calcularDestaques(transacoes, {
      de: q.get("de") ?? "",
      ate: q.get("ate") ?? "",
      categoriaId: q.get("categoriaId"),
      categorias: await nomes(schema.categorias),
      subcategorias: await nomes(schema.subcategorias),
      fornecedores: await nomes(schema.fornecedores),
    })
  );
}

export const GET = rota(_GET);
