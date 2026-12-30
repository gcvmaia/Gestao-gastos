"use client";

import { useCartoes } from "./CartoesProvider";

/** Só aparece para quem tem 2 ou mais cartões. */
export function SeletorCartao() {
  const { cartoes, cartaoId, escolher } = useCartoes();
  if (cartoes.length < 2) return null;
  return (
    <select
      aria-label="Cartão"
      value={cartaoId}
      onChange={(e) => escolher(e.target.value)}
      className="h-8 max-w-44 rounded-full border border-border-strong bg-surface-2 px-3 text-sm"
    >
      <option value="">Todos os cartões</option>
      {cartoes.map((c) => (
        <option key={c.id} value={c.id}>
          {c.nome}
        </option>
      ))}
    </select>
  );
}
