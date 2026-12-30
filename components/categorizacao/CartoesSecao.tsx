"use client";

import { CreditCard, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { BotaoLixeira } from "@/components/shared/BotaoLixeira";
import { useCartoes } from "@/components/shared/CartoesProvider";
import { ModalShell } from "@/components/shared/ModalShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { lerErro } from "@/lib/client/erros";
import type { Cartao } from "@/lib/types";

/** Cadastro dos cartões (crédito ou débito). */
export function CartoesSecao({ onAlterado }: { onAlterado: () => void }) {
  const { cartoes, recarregar } = useCartoes();
  const [novo, setNovo] = useState(false);
  const [nome, setNome] = useState("");
  const [tipo, setTipo] = useState<Cartao["tipo"]>("credito");
  const [excluindo, setExcluindo] = useState<Cartao | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function salvar() {
    setSalvando(true);
    try {
      const res = await fetch("/api/cartoes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome, tipo }),
      });
      if (!res.ok) {
        toast.error((await lerErro(res)) || "Não foi possível salvar o cartão.");
        return;
      }
      await recarregar();
      onAlterado();
      setNovo(false);
      setNome("");
    } finally {
      setSalvando(false);
    }
  }

  async function excluir() {
    if (!excluindo) return;
    const res = await fetch(`/api/cartoes/${excluindo.id}`, { method: "DELETE" });
    if (!res.ok) toast.error("Não foi possível excluir o cartão.");
    setExcluindo(null);
    await recarregar();
    onAlterado();
  }

  return (
    <section id="cartoes" className="mt-8">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-base font-semibold text-muted-foreground">Cartões</h2>
        <Button size="sm" variant="outline" className="h-8 gap-1" onClick={() => setNovo(true)}>
          <Plus className="h-3.5 w-3.5" /> Novo cartão
        </Button>
      </div>
      {cartoes.length > 0 ? (
        <ul className="overflow-hidden rounded-xl border border-border-strong bg-surface-2">
          {cartoes.map((c) => (
            <li
              key={c.id}
              className="flex items-center gap-3 border-b border-border-strong px-3 py-2 last:border-0"
            >
              <CreditCard className="h-4 w-4 text-muted-foreground" />
              <span className="flex-1 truncate font-medium">{c.nome}</span>
              <span className="text-sm text-muted-foreground">
                {c.tipo === "credito" ? "Crédito" : "Débito"}
              </span>
              <BotaoLixeira onClick={() => setExcluindo(c)} rotulo="Excluir cartão" />
            </li>
          ))}
        </ul>
      ) : null}

      <ModalShell
        aberto={novo}
        onOpenChange={setNovo}
        titulo="Novo cartão"
        descricao={
          cartoes.length === 0 ? "Os gastos e fornecedores que você já tem ficam nele." : undefined
        }
        footer={
          <Button onClick={salvar} disabled={!nome.trim() || salvando}>
            Salvar
          </Button>
        }
      >
        <Input placeholder="Nome do cartão" value={nome} onChange={(e) => setNome(e.target.value)} />
        <div className="grid grid-cols-2 gap-2">
          {(["credito", "debito"] as const).map((t) => (
            <Button key={t} variant={tipo === t ? "default" : "outline"} onClick={() => setTipo(t)}>
              {t === "credito" ? "Crédito" : "Débito"}
            </Button>
          ))}
        </div>
      </ModalShell>

      <ModalShell
        aberto={excluindo !== null}
        onOpenChange={(a) => !a && setExcluindo(null)}
        titulo={`Excluir ${excluindo?.nome ?? ""}?`}
        descricao="Os gastos continuam no app, só ficam sem cartão."
        footer={
          <>
            <Button variant="outline" onClick={() => setExcluindo(null)}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={excluir}>
              Excluir
            </Button>
          </>
        }
      />
    </section>
  );
}
