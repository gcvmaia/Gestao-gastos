import { NextResponse } from "next/server";
import { desfazerUltima, statusDesfazer } from "@/lib/db/desfazer";

// Estado do botão "Voltar": existe algo pra desfazer? o quê?
export async function GET() {
  return NextResponse.json(statusDesfazer());
}

// Desfaz a última ação (restaura o banco ao estado de antes dela).
export async function POST() {
  const desfeito = desfazerUltima();
  if (!desfeito) {
    return NextResponse.json({ erro: "Nada para desfazer." }, { status: 404 });
  }
  return NextResponse.json({ desfeito: desfeito.rotulo, ...statusDesfazer() });
}
