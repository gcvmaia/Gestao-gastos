"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useCartoes } from "@/components/shared/CartoesProvider";
import { ModalShell } from "@/components/shared/ModalShell";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import type { FornecedorComVariacoes } from "@/lib/types";

/** Escolhe quais fornecedores aparecem em um cartão. A categorização é a mesma em todos. */
export function SincronizarModal({
  aberto,
  onClose,
  onSalvo,
}: {
  aberto: boolean;
  onClose: () => void;
  onSalvo: () => void;
}) {
  const { cartoes, cartaoId } = useCartoes();
  const [escolhido, setEscolhido] = useState("");
  const [fornecedores, setFornecedores] = useState<
    (FornecedorComVariacoes & { cartaoIds?: string[] })[]
  >([]);
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const destino = escolhido || cartaoId || cartoes[0]?.id || "";

  useEffect(() => {
    if (!aberto) return;
    fetch("/api/fornecedores")
      .then((r) => r.json())
      .then(setFornecedores);
  }, [aberto]);

  useEffect(() => {
    setMarcados(
      new Set(
        fornecedores
          .filter((f) => !f.cartaoIds?.length || f.cartaoIds.includes(destino))
          .map((f) => f.id)
      )
    );
  }, [fornecedores, destino]);

  const todos = fornecedores.length > 0 && marcados.size === fornecedores.length;

  async function salvar() {
    const res = await fetch("/api/fornecedores/sincronizar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cartaoId: destino, fornecedorIds: [...marcados] }),
    });
    if (!res.ok) {
      toast.error("Não foi possível sincronizar.");
      return;
    }
    toast.success("Fornecedores sincronizados.");
    onSalvo();
    onClose();
  }

  return (
    <ModalShell
      aberto={aberto}
      onOpenChange={(a) => !a && onClose()}
      titulo="Sincronizar fornecedores"
      descricao="Marque os que aparecem neste cartão. As categorias são as mesmas em todos."
      footer={<Button onClick={salvar}>Salvar</Button>}
    >
      <select
        aria-label="Cartão"
        className="h-9 w-full rounded-lg border border-input bg-transparent px-2 text-base"
        value={destino}
        onChange={(e) => setEscolhido(e.target.value)}
      >
        {cartoes.map((c) => (
          <option key={c.id} value={c.id}>
            {c.nome}
          </option>
        ))}
      </select>
      <label className="flex items-center gap-2 font-medium">
        <Checkbox
          checked={todos}
          onCheckedChange={() =>
            setMarcados(todos ? new Set() : new Set(fornecedores.map((f) => f.id)))
          }
        />
        Selecionar todos
      </label>
      <ul className="max-h-[40vh] space-y-2 overflow-y-auto">
        {fornecedores.map((f) => (
          <li key={f.id}>
            <label className="flex items-center gap-2">
              <Checkbox
                checked={marcados.has(f.id)}
                onCheckedChange={() =>
                  setMarcados((s) => {
                    const n = new Set(s);
                    if (n.has(f.id)) n.delete(f.id);
                    else n.add(f.id);
                    return n;
                  })
                }
              />
              {f.nome}
            </label>
          </li>
        ))}
      </ul>
    </ModalShell>
  );
}
