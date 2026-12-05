import { NextResponse } from "next/server";
import { opcoesSubcategoria } from "@/lib/atalho";
import { rotaAtalho } from "@/lib/rota";

// ?categoria=Nome → { opcoes: ["Mercado", "Padaria", ..., "+ Nova subcategoria"] }
async function _GET(request: Request) {
  const categoria = new URL(request.url).searchParams.get("categoria");
  return NextResponse.json({ opcoes: await opcoesSubcategoria(categoria) });
}

export const GET = rotaAtalho(_GET);
