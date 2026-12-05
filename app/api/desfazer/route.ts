import { NextResponse } from "next/server";
import { desfazerUltima, statusDesfazer } from "@/lib/db/desfazer";
import { rota } from "@/lib/rota";

// Estado do botão "Voltar": existe algo pra desfazer? o quê?
async function _GET() {
  return NextResponse.json(await statusDesfazer());
}

// Desfaz a última ação (restaura o banco ao estado de antes dela).
async function _POST() {
  const desfeito = await desfazerUltima();
  if (!desfeito) {
    return NextResponse.json({ erro: "Nada para desfazer." }, { status: 404 });
  }
  return NextResponse.json({ desfeito: desfeito.rotulo, ...(await statusDesfazer()) });
}

export const GET = rota(_GET);

export const POST = rota(_POST);
