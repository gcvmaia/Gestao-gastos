import { db } from "./client";
import * as schema from "./schema";

/**
 * Histórico de "Voltar" (desfazer). Antes de cada ação que altera dados, guardamos
 * uma foto de todas as tabelas (o banco é pequeno e local, então é barato).
 * Desfazer = restaurar a foto mais recente. Fica em memória, até 30 passos;
 * é zerado quando o servidor (npm run dev) é reiniciado.
 */

type Foto = { tabela: string; linhas: Record<string, unknown>[] }[];
type Entrada = { rotulo: string; grupo: string | null; foto: Foto };

// Ordem de criação (pais antes de filhos). Pra apagar, usa-se a ordem inversa.
/* eslint-disable @typescript-eslint/no-explicit-any */
const TABELAS: { nome: string; tabela: any }[] = [
  { nome: "categorias", tabela: schema.categorias },
  { nome: "subcategorias", tabela: schema.subcategorias },
  { nome: "metas", tabela: schema.metas },
  { nome: "fornecedores", tabela: schema.fornecedores },
  { nome: "fornecedor_variacoes", tabela: schema.fornecedorVariacoes },
  { nome: "fornecedor_categorias", tabela: schema.fornecedorCategorias },
  { nome: "extrato_importacoes", tabela: schema.extratoImportacoes },
  { nome: "extrato_transacoes", tabela: schema.extratoTransacoes },
];

const LIMITE = 30;

declare global {
  var __desfazer__: Entrada[] | undefined;
}
const pilha: Entrada[] = globalThis.__desfazer__ ?? (globalThis.__desfazer__ = []);

export function capturarFoto(): Foto {
  return TABELAS.map(({ nome, tabela }) => ({
    tabela: nome,
    linhas: db.select().from(tabela).all() as Record<string, unknown>[],
  }));
}

/** `grupo`: várias chamadas da mesma ação do usuário (ex.: criar categoria + fornecedor) viram UM passo. */
export function registrarFoto(foto: Foto, rotulo: string, grupo: string | null) {
  const topo = pilha[pilha.length - 1];
  if (grupo && topo && topo.grupo === grupo) return;
  pilha.push({ rotulo, grupo, foto });
  if (pilha.length > LIMITE) pilha.shift();
}

export function statusDesfazer() {
  const topo = pilha[pilha.length - 1];
  return { disponivel: Boolean(topo), rotulo: topo?.rotulo ?? null, total: pilha.length };
}

export function desfazerUltima(): { rotulo: string } | null {
  const entrada = pilha.pop();
  if (!entrada) return null;

  db.transaction((tx) => {
    for (const { tabela } of [...TABELAS].reverse()) {
      tx.delete(tabela).run();
    }
    for (const { nome, tabela } of TABELAS) {
      const linhas = entrada.foto.find((f) => f.tabela === nome)?.linhas ?? [];
      for (let i = 0; i < linhas.length; i += 100) {
        tx.insert(tabela)
          .values(linhas.slice(i, i + 100) as any)
          .run();
      }
    }
  });

  return { rotulo: entrada.rotulo };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/**
 * Envolve um handler de rota que altera dados: tira a foto antes e só a
 * registra se a ação deu certo (status < 400).
 */
export function comDesfazer<A extends unknown[]>(
  rotulo: string,
  handler: (request: Request, ...args: A) => Promise<Response>
) {
  return async (request: Request, ...args: A): Promise<Response> => {
    const grupo = request.headers.get("x-grupo-desfazer");
    const foto = capturarFoto();
    const resposta = await handler(request, ...args);
    if (resposta.status < 400) registrarFoto(foto, rotulo, grupo);
    return resposta;
  };
}
