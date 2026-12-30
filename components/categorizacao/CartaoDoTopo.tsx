"use client";

import { ChevronDown, Plus } from "lucide-react";
import { useCartoes } from "@/components/shared/CartoesProvider";

const tipo = (t: "credito" | "debito") => (t === "credito" ? "Crédito" : "Débito");
const PILULA = "h-11 w-full rounded-full border border-border-strong bg-surface-2 px-4 text-sm font-medium";

/** Mostra de qual cartão são os fornecedores da lista. */
export function CartaoDoTopo() {
  const { cartoes, cartaoId, escolher } = useCartoes();

  if (cartoes.length === 0) {
    return (
      <button
        type="button"
        className={`${PILULA} flex items-center justify-between text-muted-foreground`}
        onClick={() => document.getElementById("cartoes")?.scrollIntoView({ behavior: "smooth" })}
      >
        Nenhum cartão cadastrado
        <Plus className="h-4 w-4" />
      </button>
    );
  }

  return (
    <div className="relative">
      <select
        aria-label="Cartão"
        value={cartoes.length === 1 ? cartoes[0].id : cartaoId}
        onChange={(e) => escolher(e.target.value)}
        className={`${PILULA} appearance-none pr-10`}
      >
        {cartoes.length > 1 ? <option value="">Todos os cartões</option> : null}
        {cartoes.map((c) => (
          <option key={c.id} value={c.id}>
            {c.nome} · {tipo(c.tipo)}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-4 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}
