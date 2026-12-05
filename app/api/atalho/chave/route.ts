import { NextResponse } from "next/server";
import { apagarChave, gerarChave, infoChave } from "@/lib/atalho";
import { usuarioLogado } from "@/lib/rota";

// Gerenciar a chave do atalho do iPhone (precisa estar logado no app).
async function comUsuario(fn: (userId: string) => Promise<Response>) {
  const userId = await usuarioLogado();
  if (!userId) return NextResponse.json({ erro: "Faça login para continuar." }, { status: 401 });
  return fn(userId);
}

export const GET = () =>
  comUsuario(async (userId) => NextResponse.json({ chave: await infoChave(userId) }));

// Gera uma chave nova (a anterior para de funcionar). Ela só aparece agora.
export const POST = () =>
  comUsuario(async (userId) => NextResponse.json({ chave: await gerarChave(userId) }, { status: 201 }));

export const DELETE = () =>
  comUsuario(async (userId) => {
    await apagarChave(userId);
    return NextResponse.json({ ok: true });
  });
