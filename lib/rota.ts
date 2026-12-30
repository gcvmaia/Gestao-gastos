import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth, emailPermitido, loginAtivo } from "@/lib/auth/config";
import { abrirBanco, caminhoLocal, comBanco, type Banco } from "@/lib/db/client";
import { bancoDoUsuario } from "@/lib/db/provisionar";
import { usuarioDaChave } from "@/lib/atalho";
import { lancarVencidas } from "@/lib/recorrencias";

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
    return comBanco(banco, async () => {
      await lancarVencidas();
      return handler(request, ...args);
    });
  };
}

/** Id do usuário logado (nuvem) ou null. */
export async function usuarioLogado(): Promise<string | null> {
  if (!loginAtivo) return null;
  const sessao = await auth().api.getSession({ headers: await headers() });
  if (!sessao || !emailPermitido(sessao.user.email)) return null;
  return sessao.user.id;
}

/**
 * Rotas do atalho do iPhone: em vez do login do Google, usam a chave do atalho
 * no cabeçalho `Authorization: Bearer <chave>`. No Mac (sem login) não precisa.
 */
export function rotaAtalho<R extends Request, A extends unknown[]>(
  handler: (request: R, ...args: A) => Promise<Response>
) {
  return async (request: R, ...args: A): Promise<Response> => {
    let banco: Banco | null = null;
    if (!loginAtivo && !process.env.VERCEL) {
      banco = await bancoDaRequisicao();
    } else {
      const cabecalho = request.headers.get("authorization") ?? "";
      const chave = cabecalho.replace(/^Bearer\s+/i, "").trim();
      const userId = chave ? await usuarioDaChave(chave) : null;
      if (userId) banco = await bancoDoUsuario(userId);
    }
    if (!banco) {
      return NextResponse.json(
        {
          erro: "Chave do atalho inválida. Gere uma nova no app (Atalho do iPhone).",
          mensagem: "Erro: chave do atalho inválida. Gere uma nova no app.",
        },
        { status: 401 }
      );
    }
    return comBanco(banco, async () => {
      await lancarVencidas();
      return handler(request, ...args);
    });
  };
}
