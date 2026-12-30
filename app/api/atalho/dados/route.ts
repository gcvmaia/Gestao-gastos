import { NextResponse } from "next/server";
import { dadosParaAtalho } from "@/lib/atalho";
import { rotaAtalho } from "@/lib/rota";

// Listas para o atalho: fornecedores (mais usados primeiro), a categoria de
// sempre de cada um, categorias e subcategorias.
async function _GET(request: Request) {
  const cartao = new URL(request.url).searchParams.get("cartao");
  return NextResponse.json(await dadosParaAtalho(cartao));
}

export const GET = rotaAtalho(_GET);
