import { NextRequest, NextResponse } from "next/server";
import { buscarCotacao } from "@/lib/cambio";
import { rota } from "@/lib/rota";

async function _GET(request: NextRequest) {
  const moeda = request.nextUrl.searchParams.get("moeda");
  if (!moeda) {
    return NextResponse.json(
      { erro: "Parâmetro 'moeda' obrigatório" },
      { status: 400 }
    );
  }

  const cotacao = await buscarCotacao(moeda);
  return NextResponse.json({ cotacao });
}

export const GET = rota(_GET);
