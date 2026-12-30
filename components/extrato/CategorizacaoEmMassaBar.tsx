"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { resolverFornecedorId } from "@/lib/client/categorizar";
import { sugerirNomeFornecedor } from "@/lib/fornecedores/nome-sugerido";
import type { FornecedorComCategorias } from "@/lib/types";
import {
  CATEGORIZACAO_VAZIA,
  SeletorCategorizacao,
  type ValorCategorizacao,
} from "./SeletorCategorizacao";

export function CategorizacaoEmMassaBar({
  quantidadeSelecionada,
  ids,
  descricoes,
  fornecedores,
  onAplicado,
  onCancelar,
}: {
  quantidadeSelecionada: number;
  ids: string[];
  /** Descrições brutas das transações selecionadas (pra sugerir o nome do fornecedor). */
  descricoes: string[];
  fornecedores: FornecedorComCategorias[];
  onAplicado: () => void;
  onCancelar: () => void;
}) {
  const [valor, setValor] = useState<ValorCategorizacao>(CATEGORIZACAO_VAZIA);
  const [aplicando, setAplicando] = useState(false);

  // Só sugere nome quando todas as selecionadas apontam pro mesmo nome.
  const sugestoes = new Set(descricoes.map(sugerirNomeFornecedor));
  const nomeSugerido = sugestoes.size === 1 ? [...sugestoes][0] : null;

  const podeAplicar = Boolean(
    valor.fornecedorNome.trim() && valor.categoriaId && valor.subcategoriaId
  );

  async function aplicar() {
    setAplicando(true);
    try {
      const grupo = crypto.randomUUID();
      const fornecedorId = await resolverFornecedorId(valor, grupo);
      if (!fornecedorId) {
        toast.error("Não foi possível resolver o fornecedor.");
        return;
      }

      const res = await fetch("/api/transacoes/bulk", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-grupo-desfazer": grupo },
        body: JSON.stringify({
          ids,
          fornecedorId,
          categoriaId: valor.categoriaId,
          subcategoriaId: valor.subcategoriaId,
        }),
      });
      if (!res.ok) throw new Error();

      toast.success(`${ids.length} transação(ões) categorizada(s).`);
      setValor(CATEGORIZACAO_VAZIA);
      onAplicado();
    } catch {
      toast.error("Erro ao aplicar categorização.");
    } finally {
      setAplicando(false);
    }
  }

  return (
    <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+6rem)] z-10 md:bottom-4 rounded-xl border border-border-strong bg-surface-2 p-4 shadow-lg">
      <div className="mb-2 text-base font-medium">
        {quantidadeSelecionada} selecionada(s)
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <SeletorCategorizacao
            valor={valor}
            onChange={setValor}
            fornecedores={fornecedores}
            idPrefixo="bulk"
            nomeSugerido={nomeSugerido}
          />
        </div>
        <div className="flex shrink-0 gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onCancelar}
            disabled={aplicando}
          >
            Cancelar seleção
          </Button>
          <Button size="sm" onClick={aplicar} disabled={!podeAplicar || aplicando}>
            Aplicar
          </Button>
        </div>
      </div>
    </div>
  );
}
