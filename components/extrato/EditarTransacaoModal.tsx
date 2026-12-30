"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useCartoes } from "@/components/shared/CartoesProvider";
import { ModalShell } from "@/components/shared/ModalShell";
import { Button } from "@/components/ui/button";
import { resolverFornecedorId } from "@/lib/client/categorizar";
import { sugerirNomeFornecedor } from "@/lib/fornecedores/nome-sugerido";
import type { FornecedorComCategorias, TransacaoExpandida } from "@/lib/types";
import {
  CATEGORIZACAO_VAZIA,
  SeletorCategorizacao,
  type ValorCategorizacao,
} from "./SeletorCategorizacao";

export function EditarTransacaoModal({
  transacao,
  fornecedores,
  onClose,
  onSalvo,
}: {
  transacao: TransacaoExpandida | null;
  fornecedores: FornecedorComCategorias[];
  onClose: () => void;
  onSalvo: () => void;
}) {
  const [valor, setValor] = useState<ValorCategorizacao>(CATEGORIZACAO_VAZIA);
  const [salvando, setSalvando] = useState(false);
  const { cartoes } = useCartoes();
  const [cartaoId, setCartaoId] = useState("");

  useEffect(() => {
    if (!transacao) return;
    setCartaoId(transacao.cartaoId ?? "");
    setValor({
      fornecedorNome: transacao.fornecedor?.nome ?? "",
      fornecedorIdExistente: transacao.fornecedor?.id ?? null,
      categoriaId: transacao.categoria?.id ?? "",
      subcategoriaId: transacao.subcategoria?.id ?? "",
    });
  }, [transacao]);

  const podeSalvar = Boolean(
    valor.fornecedorNome.trim() && valor.categoriaId && valor.subcategoriaId
  );

  async function salvar() {
    if (!transacao) return;
    setSalvando(true);
    try {
      const grupo = crypto.randomUUID();
      const fornecedorId = await resolverFornecedorId(valor, grupo);
      if (!fornecedorId) {
        toast.error("Não foi possível resolver o fornecedor.");
        return;
      }

      const res = await fetch(`/api/transacoes/${transacao.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-grupo-desfazer": grupo },
        body: JSON.stringify({
          fornecedorId,
          categoriaId: valor.categoriaId,
          subcategoriaId: valor.subcategoriaId,
        }),
      });
      if (!res.ok) throw new Error();
      if (cartaoId !== (transacao.cartaoId ?? "")) {
        await fetch(`/api/transacoes/${transacao.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", "x-grupo-desfazer": grupo },
          body: JSON.stringify({ cartaoId: cartaoId || null }),
        });
      }

      toast.success("Transação categorizada.");
      onSalvo();
      onClose();
    } catch {
      toast.error("Erro ao salvar.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <ModalShell
      aberto={transacao !== null}
      onOpenChange={(aberto) => {
        if (!aberto) onClose();
      }}
      titulo={`Editar categorização — ${
        transacao?.fornecedor?.nome ?? transacao?.descricaoBruta ?? ""
      }`}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={salvando}>
            Cancelar
          </Button>
          <Button onClick={salvar} disabled={!podeSalvar || salvando}>
            Salvar
          </Button>
        </>
      }
    >
      {transacao && transacao.descricaoBruta ? (
        <div className="mb-3 space-y-1">
          <p className="text-sm font-medium">Descrição do extrato</p>
          <p className="rounded-lg bg-muted px-3 py-2 text-base">{transacao.descricaoBruta}</p>
        </div>
      ) : null}
      {cartoes.length > 1 ? (
        <label className="block space-y-1 text-sm font-medium">
          Cartão
          <select
            className="h-9 w-full rounded-lg border border-input bg-transparent px-2 text-base font-normal"
            value={cartaoId}
            onChange={(e) => setCartaoId(e.target.value)}
          >
            <option value="">Sem cartão</option>
            {cartoes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <SeletorCategorizacao
        valor={valor}
        onChange={setValor}
        fornecedores={fornecedores}
        idPrefixo="editar"
        nomeSugerido={
          transacao && !transacao.fornecedor
            ? sugerirNomeFornecedor(transacao.descricaoBruta)
            : null
        }
      />
    </ModalShell>
  );
}
