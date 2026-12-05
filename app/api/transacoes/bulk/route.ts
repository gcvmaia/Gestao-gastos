import { NextResponse } from "next/server";
import { z } from "zod";
import { categorizarTransacoes } from "@/lib/fornecedores/aprendizado";
import { comDesfazer } from "@/lib/db/desfazer";
import { rota } from "@/lib/rota";

const bulkSchema = z.object({
  ids: z.array(z.string().trim().min(1)).min(1),
  fornecedorId: z.string().trim().min(1),
  categoriaId: z.string().trim().min(1),
  subcategoriaId: z.string().trim().min(1),
});

async function patchHandler(request: Request) {
  const parsed = bulkSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ erro: parsed.error.message }, { status: 400 });
  }

  await categorizarTransacoes({
    transacaoIds: parsed.data.ids,
    fornecedorId: parsed.data.fornecedorId,
    categoriaId: parsed.data.categoriaId,
    subcategoriaId: parsed.data.subcategoriaId,
  });

  return NextResponse.json({ ok: true });
}

export const PATCH = rota(comDesfazer("Categorizar transações", patchHandler));
