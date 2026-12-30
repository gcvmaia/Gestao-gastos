import { eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ligarAoCartao, listarCartoes } from "@/lib/cartoes";
import { db } from "@/lib/db/client";
import { comDesfazer } from "@/lib/db/desfazer";
import * as schema from "@/lib/db/schema";
import { rota } from "@/lib/rota";

const schemaCorpo = z.object({
  cartaoId: z.string().min(1),
  /** Todos os fornecedores que devem aparecer nesse cartão. */
  fornecedorIds: z.array(z.string().min(1)),
});

async function postHandler(request: Request) {
  const parsed = schemaCorpo.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ erro: "Corpo inválido" }, { status: 400 });
  const { cartaoId, fornecedorIds } = parsed.data;
  const cartoes = await listarCartoes();
  if (!cartoes.some((c) => c.id === cartaoId)) {
    return NextResponse.json({ erro: "Cartão não encontrado" }, { status: 404 });
  }
  const marcados = new Set(fornecedorIds);

  await db.transaction(async (tx) => {
    const fornecedores = await tx.select().from(schema.fornecedores).all();
    const ligacoes = await tx.select().from(schema.fornecedorCartoes).all();
    for (const f of fornecedores) {
      const atuais = ligacoes.filter((l) => l.fornecedorId === f.id);
      if (marcados.has(f.id)) {
        // Sem ligação nenhuma ele já aparece em todos: não precisa mexer.
        if (atuais.length > 0) await ligarAoCartao(f.id, cartaoId, tx);
        continue;
      }
      if (atuais.length === 0) {
        for (const c of cartoes) if (c.id !== cartaoId) await ligarAoCartao(f.id, c.id, tx);
      } else {
        const sair = atuais.filter((l) => l.cartaoId === cartaoId);
        // Um fornecedor precisa ficar em pelo menos um cartão.
        if (sair.length === 0 || sair.length === atuais.length) continue;
        await tx.delete(schema.fornecedorCartoes).where(inArray(schema.fornecedorCartoes.id, sair.map((l) => l.id))).run();
      }
    }
  });

  return NextResponse.json({ ok: true });
}

export const POST = rota(comDesfazer("Sincronizar fornecedores", postHandler));
