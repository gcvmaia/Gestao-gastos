import { NextResponse } from "next/server";
import { opcoesCategoria } from "@/lib/atalho";
import { rotaAtalho } from "@/lib/rota";

// ?fornecedor=Nome → { opcoes: ["✓ Alimentação · Padaria", "Alimentação", ..., "+ Nova categoria"] }
async function _GET(request: Request) {
  const fornecedor = new URL(request.url).searchParams.get("fornecedor");
  return NextResponse.json({ opcoes: await opcoesCategoria(fornecedor) });
}

export const GET = rotaAtalho(_GET);
