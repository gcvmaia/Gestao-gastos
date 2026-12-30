import { desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "./client";
import * as schema from "./schema";

/**
 * Histórico de "Voltar" (desfazer). Antes de cada ação que altera dados, guardamos
 * uma foto de todas as tabelas (o banco de cada pessoa é pequeno).
 * Desfazer = restaurar a foto mais recente. Fica guardado no próprio banco
 * (tabela `desfazer`), até 30 passos, porque na nuvem cada requisição pode
 * rodar num servidor diferente.
 */

type Foto = { tabela: string; linhas: Record<string, unknown>[] }[];

// Ordem de criação (pais antes de filhos). Pra apagar, usa-se a ordem inversa.
/* eslint-disable @typescript-eslint/no-explicit-any */
export const TABELAS: { nome: string; tabela: any }[] = [
  { nome: "categorias", tabela: schema.categorias },
  { nome: "subcategorias", tabela: schema.subcategorias },
  { nome: "metas", tabela: schema.metas },
  { nome: "cartoes", tabela: schema.cartoes },
  { nome: "fornecedores", tabela: schema.fornecedores },
  { nome: "fornecedor_variacoes", tabela: schema.fornecedorVariacoes },
  { nome: "fornecedor_categorias", tabela: schema.fornecedorCategorias },
  { nome: "fornecedor_cartoes", tabela: schema.fornecedorCartoes },
  { nome: "recorrencias", tabela: schema.recorrencias },
  { nome: "extrato_importacoes", tabela: schema.extratoImportacoes },
  { nome: "extrato_transacoes", tabela: schema.extratoTransacoes },
];

const LIMITE = 30;

export async function capturarFoto(): Promise<Foto> {
  const foto: Foto = [];
  for (const { nome, tabela } of TABELAS) {
    foto.push({
      tabela: nome,
      linhas: (await db.select().from(tabela).all()) as Record<string, unknown>[],
    });
  }
  return foto;
}

async function topo() {
  return db
    .select({ id: schema.desfazer.id, rotulo: schema.desfazer.rotulo, grupo: schema.desfazer.grupo })
    .from(schema.desfazer)
    .orderBy(desc(schema.desfazer.id))
    .get();
}

/** `grupo`: várias chamadas da mesma ação do usuário (ex.: criar categoria + fornecedor) viram UM passo. */
export async function registrarFoto(foto: Foto, rotulo: string) {
  await db
    .insert(schema.desfazer)
    .values({ rotulo, grupo: null, foto: JSON.stringify(foto), criadoEm: new Date().toISOString() })
    .run();
  // Mantém só os últimos LIMITE passos.
  const antigos = await db
    .select({ id: schema.desfazer.id })
    .from(schema.desfazer)
    .orderBy(desc(schema.desfazer.id))
    .limit(100000)
    .offset(LIMITE)
    .all();
  if (antigos.length > 0) {
    await db
      .delete(schema.desfazer)
      .where(inArray(schema.desfazer.id, antigos.map((a) => a.id)))
      .run();
  }
}

export async function statusDesfazer() {
  const t = await topo();
  const [{ total }] = await db
    .select({ total: sql<number>`count(*)` })
    .from(schema.desfazer)
    .all();
  return { disponivel: Boolean(t), rotulo: t?.rotulo ?? null, total };
}

export async function desfazerUltima(): Promise<{ rotulo: string } | null> {
  const t = await topo();
  if (!t) return null;
  const entrada = await db
    .select()
    .from(schema.desfazer)
    .where(eq(schema.desfazer.id, t.id))
    .get();
  if (!entrada) return null;
  const foto = JSON.parse(entrada.foto) as Foto;

  await db.transaction(async (tx) => {
    for (const { tabela } of [...TABELAS].reverse()) {
      await tx.delete(tabela).run();
    }
    for (const { nome, tabela } of TABELAS) {
      const linhas = foto.find((f) => f.tabela === nome)?.linhas ?? [];
      for (let i = 0; i < linhas.length; i += 100) {
        await tx
          .insert(tabela)
          .values(linhas.slice(i, i + 100) as any)
          .run();
      }
    }
    await tx.delete(schema.desfazer).where(eq(schema.desfazer.id, t.id)).run();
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
    // Mesma ação do usuário em várias chamadas: só a primeira guarda a foto.
    const t = await topo();
    if (grupo && t?.grupo === grupo) return handler(request, ...args);
    const foto = await capturarFoto();
    const resposta = await handler(request, ...args);
    if (resposta.status < 400) {
      await registrarFoto(foto, rotulo);
      if (grupo) {
        const novo = await topo();
        if (novo) {
          await db.update(schema.desfazer).set({ grupo }).where(eq(schema.desfazer.id, novo.id)).run();
        }
      }
    }
    return resposta;
  };
}
