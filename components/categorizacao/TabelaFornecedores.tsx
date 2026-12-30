"use client";

import { ChevronRight, RefreshCw } from "lucide-react";
import { useCategorias } from "@/components/shared/CategoriasProvider";
import { useCartoes } from "@/components/shared/CartoesProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { FornecedorComVariacoes } from "@/lib/types";

export function TabelaFornecedores({
  fornecedores,
  busca,
  onBuscaChange,
  onEditar,
  onSincronizar,
}: {
  fornecedores: FornecedorComVariacoes[];
  busca: string;
  onBuscaChange: (busca: string) => void;
  onEditar: (fornecedor: FornecedorComVariacoes) => void;
  /** Só com 2+ cartões. */
  onSincronizar?: () => void;
}) {
  const { categorias, subcategorias } = useCategorias();

  const { cartoes, cartaoId } = useCartoes();

  /** Com 2+ cartões e "Todos" escolhido, a linha diz em quais o fornecedor está. */
  function nomesDosCartoes(f: FornecedorComVariacoes) {
    if (cartoes.length < 2 || cartaoId) return "";
    return cartoes
      .filter((c) => f.cartaoIds?.includes(c.id))
      .map((c) => c.nome)
      .join(", ");
  }

  /** "Alimentação: Mercado, Restaurante · Casa: Limpeza" */
  function descrever(f: FornecedorComVariacoes) {
    const pares =
      f.categorias.length > 0
        ? f.categorias
        : [{ categoriaId: f.categoriaId, subcategoriaId: f.subcategoriaId }];
    const grupos = new Map<string, string[]>();
    for (const par of pares) {
      const cat = categorias.find((c) => c.id === par.categoriaId);
      const sub = subcategorias.find((s) => s.id === par.subcategoriaId);
      if (cat && sub) grupos.set(cat.nome, [...(grupos.get(cat.nome) ?? []), sub.nome]);
    }
    return (
      [...grupos].map(([cat, subs]) => `${cat}: ${subs.join(", ")}`).join(" · ") || "Sem categoria"
    );
  }

  return (
    <div className="mt-3 space-y-3">
      <Input
        placeholder="Buscar fornecedor"
        value={busca}
        onChange={(e) => onBuscaChange(e.target.value)}
        className="h-10 w-full bg-surface-2 text-base"
      />
      {onSincronizar ? (
        <Button variant="ghost" size="sm" onClick={onSincronizar}>
          <RefreshCw />
          Sincronizar fornecedores
        </Button>
      ) : null}

      {fornecedores.length === 0 ? (
        <div className="rounded-xl border border-border-strong bg-surface-2 py-8 text-center text-base text-muted-foreground">
          {busca ? "Nenhum fornecedor encontrado" : "Nenhum fornecedor ainda — toque no +."}
        </div>
      ) : (
        <ul className="overflow-hidden rounded-xl border border-border-strong bg-surface-2">
          {fornecedores.map((f) => (
            <li key={f.id} className="border-b border-border-strong last:border-0">
              <button
                type="button"
                onClick={() => onEditar(f)}
                className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-muted/50"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{f.nome}</span>
                  <span className="block truncate text-sm text-muted-foreground">{descrever(f)}</span>
                  {nomesDosCartoes(f) ? (
                    <span className="block truncate text-xs text-primary">{nomesDosCartoes(f)}</span>
                  ) : null}
                </span>
                <span
                  className="text-sm text-muted-foreground tabular-nums"
                  title="Transações"
                >
                  {f.transacoesVinculadas}
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
