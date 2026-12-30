import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { somarMeses } from "@/lib/data";
import { rota } from "@/lib/rota";

/** Parcelas e gastos fixos, com a data da próxima cobrança (null = acabou). */
async function _GET() {
  const planos = await db.select().from(schema.recorrencias).all();
  return NextResponse.json(
    planos
      .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))
      .map((p) => ({
        ...p,
        proxima:
          p.meses === null || p.geradas < p.meses ? somarMeses(p.primeiraData, p.geradas) : null,
      }))
  );
}

export const GET = rota(_GET);
