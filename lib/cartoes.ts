import { randomUUID } from "node:crypto";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { chaveNome } from "@/lib/nome";

export async function listarCartoes() {
  const cartoes = await db.select().from(schema.cartoes).all();
  return cartoes.sort((a, b) => a.criadoEm.localeCompare(b.criadoEm));
}

/** Acha o cartão por id ou por nome. Com um só cartão cadastrado, é sempre ele. */
export async function resolverCartao(entrada?: string | null): Promise<string | null> {
  const cartoes = await listarCartoes();
  if (cartoes.length === 1) return cartoes[0].id;
  if (!entrada) return null;
  const alvo = chaveNome(entrada);
  return cartoes.find((c) => c.id === entrada || chaveNome(c.nome) === alvo)?.id ?? null;
}

type Executor = Pick<typeof db, "insert">;

export async function ligarAoCartao(fornecedorId: string, cartaoId: string, banco: Executor = db) {
  await banco
    .insert(schema.fornecedorCartoes)
    .values({ id: randomUUID(), fornecedorId, cartaoId })
    .onConflictDoNothing()
    .run();
}

/** Fornecedores que aparecem no cartão: os ligados a ele e os sem cartão nenhum. */
export async function fornecedoresDoCartao<T extends { id: string }>(
  lista: T[],
  cartaoId: string | null
): Promise<T[]> {
  if (!cartaoId) return lista;
  const ligacoes = await db.select().from(schema.fornecedorCartoes).all();
  const comAlgum = new Set(ligacoes.map((l) => l.fornecedorId));
  const doCartao = new Set(ligacoes.filter((l) => l.cartaoId === cartaoId).map((l) => l.fornecedorId));
  return lista.filter((f) => doCartao.has(f.id) || !comAlgum.has(f.id));
}
