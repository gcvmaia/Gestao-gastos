import { NextResponse } from "next/server";
import { lancarPorNome, lerValor } from "@/lib/atalho";
import { comDesfazer } from "@/lib/db/desfazer";
import { rotaAtalho } from "@/lib/rota";

const formatador = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/**
 * Lança um gasto vindo do atalho. Corpo (JSON):
 * { "valor": "32,50", "fornecedor": "Padaria", "categoria": "Alimentação · Padaria" }
 * ou com "categoria" e "subcategoria" separadas. "data" (aaaa-mm-dd) é opcional.
 */
async function _POST(request: Request) {
  let corpo: Record<string, unknown>;
  try {
    corpo = await request.json();
  } catch {
    return NextResponse.json({ erro: "Corpo inválido.", mensagem: "Erro: o atalho mandou dados inválidos." }, { status: 400 });
  }
  const valor = lerValor(corpo.valor);
  const fornecedor = typeof corpo.fornecedor === "string" ? corpo.fornecedor.trim() : "";
  if (!valor) return NextResponse.json({ erro: "Valor inválido.", mensagem: "Erro: valor inválido." }, { status: 400 });
  if (!fornecedor) return NextResponse.json({ erro: "Informe o fornecedor.", mensagem: "Erro: faltou o fornecedor." }, { status: 400 });

  const nParcelas = Math.trunc(Number(String(corpo.parcelas ?? "").replace(",", ".")));
  const parcelas = nParcelas >= 2 && nParcelas <= 120 ? nParcelas : null;

  const criada = await lancarPorNome({
    valor,
    fornecedor,
    categoria: typeof corpo.categoria === "string" ? corpo.categoria : null,
    subcategoria: typeof corpo.subcategoria === "string" ? corpo.subcategoria : null,
    data: typeof corpo.data === "string" ? corpo.data : null,
    cartao: typeof corpo.cartao === "string" ? corpo.cartao : null,
    parcelas,
  });

  const classificacao = criada.categoriaNome
    ? [criada.categoriaNome, criada.subcategoriaNome ?? "sem subcategoria"].join(" · ")
    : "SEM CATEGORIA";

  return NextResponse.json(
    {
      ok: true,
      mensagem: `${formatador.format(valor)} em ${criada.fornecedorNome} lançado${parcelas ? ` em ${parcelas}x` : ""} (${classificacao}).`,
      id: criada.id,
    },
    { status: 201 }
  );
}

export const POST = rotaAtalho(comDesfazer("Lançar gasto pelo atalho", _POST));
