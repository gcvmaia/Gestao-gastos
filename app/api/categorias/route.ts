import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { chaveNome } from "@/lib/nome";
import { comDesfazer } from "@/lib/db/desfazer";
import { rota } from "@/lib/rota";

async function _GET() {
  const categorias = await db.select().from(schema.categorias).all();
  return NextResponse.json(categorias);
}

const criarSchema = z.object({
  nome: z.string().trim().min(1),
  cor: z.string().trim().min(1),
});

async function postHandler(request: Request) {
  const parsed = criarSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ erro: parsed.error.message }, { status: 400 });
  }

  const existente = (await db
    .select()
    .from(schema.categorias)
    .all())
    .find((c) => chaveNome(c.nome) === chaveNome(parsed.data.nome));
  if (existente) {
    return NextResponse.json(
      { erro: `Já existe a categoria "${existente.nome}".`, existente },
      { status: 409 }
    );
  }

  const categoria = {
    id: randomUUID(),
    nome: parsed.data.nome,
    cor: parsed.data.cor,
    protegida: false,
  };
  await db.insert(schema.categorias).values(categoria).run();

  return NextResponse.json(categoria, { status: 201 });
}

export const POST = rota(comDesfazer("Criar categoria", postHandler));

export const GET = rota(_GET);
