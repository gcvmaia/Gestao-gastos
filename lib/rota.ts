import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth, emailPermitido, loginAtivo } from "@/lib/auth/config";
import { abrirBanco, caminhoLocal, comBanco, type Banco } from "@/lib/db/client";
import { bancoDoUsuario } from "@/lib/db/provisionar";

/**
 * Descobre o banco de quem está fazendo a requisição.
 * - Sem login configurado (app rodando no seu Mac): banco local de sempre.
 * - Com login (nuvem): banco do usuário logado; null se não estiver logado.
 */
export async function bancoDaRequisicao(): Promise<Banco | null> {
  if (!loginAtivo) {
    // Na nuvem, nunca roda sem login (senão o app ficaria aberto para qualquer um).
    if (process.env.VERCEL) return null;
    return abrirBanco(process.env.DATABASE_URL ?? caminhoLocal("data/gestao-gastos.db"));
  }
  const sessao = await auth().api.getSession({ headers: await headers() });
  if (!sessao || !emailPermitido(sessao.user.email)) return null;
  return bancoDoUsuario(sessao.user.id);
}

/** Envolve um handler de rota da API: exige login e aponta `db` para o banco do usuário. */
export function rota<R extends Request, A extends unknown[]>(
  handler: (request: R, ...args: A) => Promise<Response>
) {
  return async (request: R, ...args: A): Promise<Response> => {
    const banco = await bancoDaRequisicao();
    if (!banco) {
      return NextResponse.json({ erro: "Faça login para continuar." }, { status: 401 });
    }
    return comBanco(banco, () => handler(request, ...args));
  };
}
