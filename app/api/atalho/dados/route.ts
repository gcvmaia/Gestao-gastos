import { NextResponse } from "next/server";
import { dadosParaAtalho } from "@/lib/atalho";
import { rotaAtalho } from "@/lib/rota";

// Listas para o atalho: fornecedores (mais usados primeiro), a categoria de
// sempre de cada um, categorias e subcategorias.
async function _GET() {
  return NextResponse.json(await dadosParaAtalho());
}

export const GET = rotaAtalho(_GET);
