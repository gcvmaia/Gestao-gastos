import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ligarAoCartao, listarCartoes } from "@/lib/cartoes";
import { db } from "@/lib/db/client";
import { comDesfazer } from "@/lib/db/desfazer";
import * as schema from "@/lib/db/schema";
import { chaveNome } from "@/lib/nome";
import { rota } from "@/lib/rota";

const novoSchema = z.object({
  nome: z.string().trim().min(1).max(40),
  tipo: z.enum(["credito", "debito"]),
});

async function _GET() {
  return NextResponse.json(await listarCartoes());
}

async function postHandler(request: Request) {
  const parsed = novoSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ erro: "Informe o nome e o tipo do cartão." }, { status: 400 });
  }
  const existentes = await listarCartoes();
  if (existentes.some((c) => chaveNome(c.nome) === chaveNome(parsed.data.nome))) {
    return NextResponse.json({ erro: "Já existe um cartão com esse nome." }, { status: 409 });
  }
  const cartao = { id: randomUUID(), ...parsed.data, criadoEm: new Date().toISOString() };
  await db.transaction(async (tx) => {
    await tx.insert(schema.cartoes).values(cartao).run();
    if (existentes.length > 0) return;
    // O primeiro cartão fica com tudo o que já existia.
    await tx.update(schema.extratoTransacoes).set({ cartaoId: cartao.id }).run();
    await tx.update(schema.recorrencias).set({ cartaoId: cartao.id }).run();
    for (const f of await tx.select().from(schema.fornecedores).all()) {
      await ligarAoCartao(f.id, cartao.id, tx);
    }
  });
  return NextResponse.json(cartao);
}

export const GET = rota(_GET);
export const POST = rota(comDesfazer("Cadastrar cartão", postHandler));
