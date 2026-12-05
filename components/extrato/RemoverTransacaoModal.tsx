"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ModalShell } from "@/components/shared/ModalShell";
import { Button } from "@/components/ui/button";
import type { TransacaoExpandida } from "@/lib/types";

const formatadorMoeda = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function RemoverTransacaoModal({
  transacao,
  onClose,
  onRemovida,
}: {
  transacao: TransacaoExpandida | null;
  onClose: () => void;
  onRemovida: () => void;
}) {
  const [removendo, setRemovendo] = useState(false);

  async function remover() {
    if (!transacao) return;
    setRemovendo(true);
    try {
      const res = await fetch(`/api/transacoes/${transacao.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();

      toast.success("Transação removida.");
      onRemovida();
      onClose();
    } catch {
      toast.error("Erro ao remover transação.");
    } finally {
      setRemovendo(false);
    }
  }

  return (
    <ModalShell
      aberto={transacao !== null}
      onOpenChange={(aberto) => {
        if (!aberto) onClose();
      }}
      titulo="Remover transação"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={removendo}>
            Cancelar
          </Button>
          <Button variant="destructive" onClick={remover} disabled={removendo}>
            Remover
          </Button>
        </>
      }
    >
      <p className="text-base">
        {transacao
          ? `${transacao.fornecedor?.nome ?? transacao.descricaoBruta} — ${formatadorMoeda.format(transacao.valor)}`
          : ""}
      </p>
      <p className="text-base text-muted-foreground">
        Essa transação será excluída do extrato e deixará de contar no Resumo.
        Essa ação não pode ser desfeita.
      </p>
    </ModalShell>
  );
}
