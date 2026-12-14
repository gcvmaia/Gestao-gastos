import { NextResponse } from "next/server";
import { opcoesCategoria } from "@/lib/atalho";
import { rotaAtalho } from "@/lib/rota";

// ?fornecedor=Nome → só as combinações ligadas ao fornecedor:
//   { opcoes: ["Alimentação · Padaria", ..., "+ Outra categoria"] }
// ?fornecedor=Nome&todas=1 (ou fornecedor sem histórico) → lista completa:
//   { opcoes: ["Alimentação", ..., "+ Nova categoria"] }
async function _GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const fornecedor = params.get("fornecedor");
  const todas = params.get("todas") === "1";
  return NextResponse.json({ opcoes: await opcoesCategoria(fornecedor, todas) });
}

export const GET = rotaAtalho(_GET);
