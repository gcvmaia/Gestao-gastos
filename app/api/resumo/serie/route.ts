import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { calcularSerie, type Nivel } from "@/lib/resumo/serie";
import { rota } from "@/lib/rota";

const NIVEIS: Nivel[] = ["ano", "mes", "semana", "dia"];

// Série do gráfico "Gasto por período". Navegação própria (nível/ano/mês/semana),
// independente do filtro geral do Resumo. Só transações confirmadas.
async function _GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const nivelBruto = params.get("nivel") as Nivel | null;
  const nivel: Nivel = nivelBruto && NIVEIS.includes(nivelBruto) ? nivelBruto : "mes";

  const numero = (chave: string) => {
    const v = params.get(chave);
    const n = v ? Number(v) : NaN;
    return Number.isFinite(n) ? n : undefined;
  };

  const cartaoId = params.get("cartaoId");
  let transacoes = await db.select().from(schema.extratoTransacoes).all();
  if (cartaoId) transacoes = transacoes.filter((t) => t.cartaoId === cartaoId);
  const resposta = calcularSerie(transacoes, {
    nivel,
    ano: numero("ano"),
    mes: numero("mes"),
    semana: numero("semana"),
  });
  return NextResponse.json(resposta);
}

export const GET = rota(_GET);
