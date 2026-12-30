import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { tokenAtalho } from "@/lib/db/auth-schema";
import { principalPronto } from "@/lib/db/principal";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { PALETA_CORES_CATEGORIA } from "@/lib/constants";
import { chaveNome } from "@/lib/nome";
import { hojeISO } from "@/lib/data";
import { criarLancamentoManual } from "@/lib/lancamento-manual";
import { fornecedoresDoCartao, listarCartoes, resolverCartao } from "@/lib/cartoes";

/**
 * Chave do atalho do iPhone: o atalho não faz login com o Google, então manda
 * esta chave no cabeçalho `Authorization: Bearer <chave>`. Guardamos só o hash.
 */

export function hashChave(chave: string) {
  return createHash("sha256").update(chave).digest("hex");
}

/** Gera uma chave nova para o usuário e apaga as anteriores (só uma vale por vez). */
export async function gerarChave(userId: string): Promise<string> {
  const principal = await principalPronto();
  const chave = `gg_${randomBytes(24).toString("base64url")}`;
  await principal.delete(tokenAtalho).where(eq(tokenAtalho.userId, userId)).run();
  await principal
    .insert(tokenAtalho)
    .values({ id: randomUUID(), userId, hash: hashChave(chave), criadoEm: new Date().toISOString() })
    .run();
  return chave;
}

export async function infoChave(userId: string) {
  const principal = await principalPronto();
  const registro = await principal
    .select({ criadoEm: tokenAtalho.criadoEm, usadoEm: tokenAtalho.usadoEm })
    .from(tokenAtalho)
    .where(eq(tokenAtalho.userId, userId))
    .get();
  return registro ?? null;
}

export async function apagarChave(userId: string) {
  const principal = await principalPronto();
  await principal.delete(tokenAtalho).where(eq(tokenAtalho.userId, userId)).run();
}

/** Dono da chave (ou null). Marca a hora do último uso. */
export async function usuarioDaChave(chave: string): Promise<string | null> {
  const principal = await principalPronto();
  const registro = await principal
    .select()
    .from(tokenAtalho)
    .where(eq(tokenAtalho.hash, hashChave(chave)))
    .get();
  if (!registro) return null;
  await principal
    .update(tokenAtalho)
    .set({ usadoEm: new Date().toISOString() })
    .where(and(eq(tokenAtalho.id, registro.id)))
    .run();
  return registro.userId;
}

/** Listas em texto, do jeito que o app Atalhos usa em "Escolher da lista". */
export async function dadosParaAtalho(cartao?: string | null) {
  const fornecedores = await fornecedoresDoCartao(
    await db.select().from(schema.fornecedores).all(),
    await resolverCartao(cartao)
  );
  const categorias = await db.select().from(schema.categorias).all();
  const subcategorias = await db.select().from(schema.subcategorias).all();
  const transacoes = await db
    .select({ fornecedorId: schema.extratoTransacoes.fornecedorId })
    .from(schema.extratoTransacoes)
    .all();

  const uso = new Map<string, number>();
  for (const t of transacoes) {
    if (t.fornecedorId) uso.set(t.fornecedorId, (uso.get(t.fornecedorId) ?? 0) + 1);
  }
  const ordenados = [...fornecedores].sort(
    (a, b) => (uso.get(b.id) ?? 0) - (uso.get(a.id) ?? 0) || a.nome.localeCompare(b.nome)
  );

  const nomeCategoria = new Map(categorias.map((c) => [c.id, c.nome]));
  const categoriaDoFornecedor: Record<string, string> = {};
  for (const f of ordenados) {
    const sub = subcategorias.find((s) => s.id === f.subcategoriaId);
    const cat = f.categoriaId ? nomeCategoria.get(f.categoriaId) : null;
    if (cat && sub) categoriaDoFornecedor[f.nome] = `${cat} · ${sub.nome}`;
  }

  const listaCategorias = [...categorias].sort((a, b) => a.nome.localeCompare(b.nome));
  const subcategoriasPorCategoria: Record<string, string[]> = {};
  for (const c of listaCategorias) {
    subcategoriasPorCategoria[c.nome] = subcategorias
      .filter((s) => s.categoriaId === c.id)
      .map((s) => s.nome)
      .sort((a, b) => a.localeCompare(b));
  }

  // Só quem tem 2+ cartões precisa escolher: cada um com a sua lista pronta.
  const cartoes = await listarCartoes();
  const opcoesPorCartao: Record<string, string[]> = {};
  if (cartoes.length > 1) {
    for (const c of cartoes) {
      const doCartao = await fornecedoresDoCartao(ordenados, c.id);
      opcoesPorCartao[c.nome] = [...doCartao.map((f) => f.nome), OUTRO];
    }
  }

  return {
    cartoes: cartoes.length > 1 ? cartoes.map((c) => c.nome) : [],
    quantosCartoes: cartoes.length,
    opcoesPorCartao,
    // Pronto para "Escolher da lista": mais usados primeiro e "Outro…" no fim.
    opcoes: [...ordenados.map((f) => f.nome), OUTRO],
    fornecedores: ordenados.map((f) => f.nome),
    categoriaDoFornecedor,
    categorias: listaCategorias.map((c) => c.nome),
    subcategorias: subcategoriasPorCategoria,
  };
}

export const OUTRO = "+ Outro fornecedor";
export const NOVA_CATEGORIA = "+ Nova categoria";
export const NOVA_SUBCATEGORIA = "+ Nova subcategoria";
// Textos fáceis de digitar nas condições "Se" do app Atalhos.
export const MARCA_DE_SEMPRE = "De sempre: ";

export const OUTRA_CATEGORIA = "+ Outra categoria";

/**
 * Opções da tela "Categoria". Se o fornecedor já tem combinações ligadas a ele
 * (a principal primeiro), devolve só elas, no formato "Categoria · Subcategoria",
 * mais "+ Outra categoria". Sem histórico (ou com `todas`), devolve a lista
 * completa de categorias mais "+ Nova categoria".
 */
export async function opcoesCategoria(fornecedor: string | null, todas = false) {
  const dados = await dadosParaAtalho();
  const completa = [...dados.categorias, NOVA_CATEGORIA];
  if (todas || !fornecedor) return completa;

  const todosFornecedores = await db.select().from(schema.fornecedores).all();
  const alvo = todosFornecedores.find((f) => chaveNome(f.nome) === chaveNome(fornecedor));
  if (!alvo) return completa;

  const categorias = await db.select().from(schema.categorias).all();
  const subcategorias = await db.select().from(schema.subcategorias).all();
  const ligadas = await db
    .select()
    .from(schema.fornecedorCategorias)
    .where(eq(schema.fornecedorCategorias.fornecedorId, alvo.id))
    .all();

  const pares: Array<{ categoriaId: string; subcategoriaId: string | null }> = [];
  if (alvo.categoriaId) pares.push({ categoriaId: alvo.categoriaId, subcategoriaId: alvo.subcategoriaId });
  for (const l of ligadas) pares.push({ categoriaId: l.categoriaId, subcategoriaId: l.subcategoriaId });

  const vistos = new Set<string>();
  const opcoes: string[] = [];
  for (const par of pares) {
    const cat = categorias.find((c) => c.id === par.categoriaId);
    if (!cat) continue;
    const sub = par.subcategoriaId ? subcategorias.find((s) => s.id === par.subcategoriaId) : null;
    const texto = sub ? `${cat.nome} · ${sub.nome}` : cat.nome;
    if (vistos.has(texto)) continue;
    vistos.add(texto);
    opcoes.push(texto);
  }
  if (opcoes.length === 0) return completa;
  return [...opcoes, OUTRA_CATEGORIA];
}

/** Opções da tela "Subcategoria" para uma categoria. */
export async function opcoesSubcategoria(categoria: string | null) {
  const dados = await dadosParaAtalho();
  const chave = categoria
    ? Object.keys(dados.subcategorias).find((n) => chaveNome(n) === chaveNome(categoria))
    : undefined;
  return [...(chave ? dados.subcategorias[chave] : []), NOVA_SUBCATEGORIA];
}

/** Aceita 32.5, "32,50", "R$ 1.234,56". */
export function lerValor(entrada: unknown): number | null {
  if (typeof entrada === "number") return Number.isFinite(entrada) && entrada > 0 ? entrada : null;
  if (typeof entrada !== "string") return null;
  const limpo = entrada.replace(/\s|R\$/g, "");
  const normal = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
  const n = Number(normal);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
}

/**
 * Lança pelo nome (é o que o atalho tem em mãos). Categoria "Alimentação · Padaria"
 * ou categoria e subcategoria separadas. Nomes novos viram categoria/subcategoria novas.
 */
export async function lancarPorNome(entrada: {
  valor: number;
  fornecedor: string;
  categoria?: string | null;
  subcategoria?: string | null;
  data?: string | null;
  cartao?: string | null;
  parcelas?: number | null;
}) {
  let categoriaNome = (entrada.categoria?.trim() || "").replace(/^(✓\s*|De sempre:\s*)/i, "");
  let subNome = entrada.subcategoria?.trim() || "";
  if (categoriaNome.includes(" · ") && !subNome) {
    [categoriaNome, subNome] = categoriaNome.split(" · ").map((p) => p.trim());
  }

  // O atalho às vezes perde a categoria e manda só a subcategoria: se o nome
  // existir em uma única categoria, usa essa.
  if (!categoriaNome && subNome) {
    const subs = await db.select().from(schema.subcategorias).all();
    const iguais = subs.filter((s) => chaveNome(s.nome) === chaveNome(subNome));
    if (iguais.length === 1) {
      const todas = await db.select().from(schema.categorias).all();
      categoriaNome = todas.find((c) => c.id === iguais[0].categoriaId)?.nome ?? "";
    }
  }

  let categoriaId: string | undefined;
  let subcategoriaId: string | undefined;
  if (categoriaNome) {
    const categorias = await db.select().from(schema.categorias).all();
    let categoria = categorias.find((c) => chaveNome(c.nome) === chaveNome(categoriaNome));
    if (!categoria) {
      categoria = {
        id: randomUUID(),
        nome: categoriaNome,
        cor: PALETA_CORES_CATEGORIA[categorias.length % PALETA_CORES_CATEGORIA.length],
        protegida: false,
      };
      await db.insert(schema.categorias).values(categoria).run();
    }
    categoriaId = categoria.id;

    if (subNome) {
      const subs = await db
        .select()
        .from(schema.subcategorias)
        .where(eq(schema.subcategorias.categoriaId, categoria.id))
        .all();
      let sub = subs.find((s) => chaveNome(s.nome) === chaveNome(subNome));
      if (!sub) {
        sub = { id: randomUUID(), categoriaId: categoria.id, nome: subNome, icone: "MoreHorizontal", protegida: false };
        await db.insert(schema.subcategorias).values(sub).run();
      }
      subcategoriaId = sub.id;
    }
  }

  const hoje = hojeISO();
  const data = entrada.data && /^\d{4}-\d{2}-\d{2}$/.test(entrada.data) ? entrada.data : hoje;

  const criada = await criarLancamentoManual({
    data,
    valor: entrada.valor,
    fornecedorNome: entrada.fornecedor.trim(),
    cartaoId: (await resolverCartao(entrada.cartao)) ?? undefined,
    ...(entrada.parcelas ? { parcelas: entrada.parcelas } : {}),
    ...(categoriaId ? { categoriaId } : {}),
    ...(subcategoriaId ? { subcategoriaId } : {}),
  });

  // Nomes do que ficou gravado, para a notificação do atalho mostrar.
  const categorias = await db.select().from(schema.categorias).all();
  const subcategorias = await db.select().from(schema.subcategorias).all();
  return {
    ...criada,
    categoriaNome: categorias.find((c) => c.id === criada.categoriaId)?.nome ?? null,
    subcategoriaNome: subcategorias.find((s) => s.id === criada.subcategoriaId)?.nome ?? null,
  };
}
