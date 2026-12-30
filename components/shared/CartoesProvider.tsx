"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { Cartao } from "@/lib/types";

type Contexto = {
  cartoes: Cartao[];
  /** Cartão escolhido nas telas. "" = todos (ou quem tem menos de 2 cartões). */
  cartaoId: string;
  escolher: (id: string) => void;
  recarregar: () => Promise<void>;
};

const CartoesContext = createContext<Contexto | null>(null);
const CHAVE = "gg:cartao";

export function CartoesProvider({ children }: { children: React.ReactNode }) {
  const [cartoes, setCartoes] = useState<Cartao[]>([]);
  const [escolhido, setEscolhido] = useState("");

  const recarregar = useCallback(async () => {
    const res = await fetch("/api/cartoes");
    if (res.ok) setCartoes(await res.json());
  }, []);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setEscolhido(localStorage.getItem(CHAVE) ?? "");
    } catch {}
    recarregar();
  }, [recarregar]);

  function escolher(id: string) {
    setEscolhido(id);
    try {
      localStorage.setItem(CHAVE, id);
    } catch {}
  }

  const cartaoId = cartoes.length > 1 && cartoes.some((c) => c.id === escolhido) ? escolhido : "";

  return (
    <CartoesContext.Provider value={{ cartoes, cartaoId, escolher, recarregar }}>
      {children}
    </CartoesContext.Provider>
  );
}

export function useCartoes() {
  const ctx = useContext(CartoesContext);
  if (!ctx) throw new Error("useCartoes precisa estar dentro de <CartoesProvider>");
  return ctx;
}
