import { and, gte, lte } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { gerarAnaliseDetalhada } from "@/lib/resumo/analise-detalhada";
import { calcularResumo } from "@/lib/resumo/calculos";
import { calcularInsights } from "@/lib/resumo/insights";
import { rota } from "@/lib/rota";
import { resumoDoMes } from "@/lib/resumo/inicio";
import { hojeISO } from "@/lib/data";

// Endpoint agregado único do Resumo — mantém a regra crítica "só
// status = confirmada entra em qualquer cálculo" centralizada num único
// lugar (ver telas/interface-resumo.md), em vez de replicada por componente.
async function _GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const periodoDe = params.get("periodoDe");
  const periodoAte = params.get("periodoAte");
  // Filtros por partes da data (combináveis): ano=2026, mes=10, dia=9.
  const ano = params.get("ano");
  const mes = params.get("mes");
  const dia = params.get("dia");

  const condicoesPeriodo = [];
  if (periodoDe) condicoesPeriodo.push(gte(schema.extratoTransacoes.data, periodoDe));
  if (periodoAte) condicoesPeriodo.push(lte(schema.extratoTransacoes.data, periodoAte));

  const cartaoId = params.get("cartaoId");
  const todasNoPeriodo = (await db
    .select()
    .from(schema.extratoTransacoes)
    .where(condicoesPeriodo.length > 0 ? and(...condicoesPeriodo) : undefined)
    .all())
    .filter((t) => {
      // data é "yyyy-MM-dd"
      const [a, m, d] = t.data.split("-");
      if (cartaoId && t.cartaoId !== cartaoId) return false;
      if (ano && a !== ano.padStart(4, "0")) return false;
      if (mes && m !== mes.padStart(2, "0")) return false;
      if (dia && d !== dia.padStart(2, "0")) return false;
      return true;
    });

  // Anos que têm transações (pra montar o seletor), independente do filtro atual.
  const todasTransacoes = (await db.select().from(schema.extratoTransacoes).all()).filter(
    (t) => !cartaoId || t.cartaoId === cartaoId
  );
  const anosDisponiveis = [
    ...new Set(todasTransacoes.map((t) => t.data.slice(0, 4))),
  ].sort((x, y) => Number(y) - Number(x));

  const confirmadas = todasNoPeriodo.filter((t) => t.status === "confirmada");
  const naoConfirmadas = todasNoPeriodo.length - confirmadas.length;

  const categorias = await db.select().from(schema.categorias).all();
  const subcategorias = await db.select().from(schema.subcategorias).all();
  const fornecedores = await db.select().from(schema.fornecedores).all();

  const resumo = calcularResumo(
    confirmadas,
    naoConfirmadas,
    categorias,
    subcategorias
  );
  const analise = gerarAnaliseDetalhada(
    confirmadas,
    categorias,
    subcategorias,
    fornecedores
  );

  const metas = await db.select().from(schema.metas).all();
  const planos = (await db.select().from(schema.recorrencias).all()).filter(
    (p) => !cartaoId || p.cartaoId === cartaoId
  );
  const doMes = resumoDoMes(todasTransacoes, planos, new Map(), hojeISO());
  const insights = calcularInsights({
    projecaoDoMes: { mes: doMes.mes, valor: doMes.projecao },
    todas: todasTransacoes,
    filtradas: todasNoPeriodo,
    filtro: {
      ano: ano ?? undefined,
      mes: mes ?? undefined,
      dia: dia ?? undefined,
      periodoDe: periodoDe ?? undefined,
      periodoAte: periodoAte ?? undefined,
    },
    categorias,
    subcategorias,
    fornecedores,
    metas,
  });

  // Opções pro formulário de metas (categoria e, opcionalmente, subcategoria).
  const opcoesMetas = categorias.map((c) => ({
    id: c.id,
    nome: c.nome,
    subcategorias: subcategorias
      .filter((s) => s.categoriaId === c.id)
      .map((s) => ({ id: s.id, nome: s.nome })),
  }));

  return NextResponse.json({ ...resumo, analise, insights, opcoesMetas, anosDisponiveis });
}

export const GET = rota(_GET);
