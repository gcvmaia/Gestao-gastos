"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { toast } from "sonner";
import { useCategorias } from "@/components/shared/CategoriasProvider";

type StatusDesfazer = { disponivel: boolean; rotulo: string | null; total: number };

type DesfazerContextValue = {
  status: StatusDesfazer;
  /** Muda a cada "Voltar" — usado como `key` das telas pra recarregarem os dados. */
  versaoTela: number;
  desfazer: () => Promise<void>;
};

const DesfazerContext = createContext<DesfazerContextValue | null>(null);

export function DesfazerProvider({ children }: { children: React.ReactNode }) {
  const { recarregar } = useCategorias();
  const [status, setStatus] = useState<StatusDesfazer>({
    disponivel: false,
    rotulo: null,
    total: 0,
  });
  const [versaoTela, setVersaoTela] = useState(0);

  const atualizarStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/desfazer");
      if (res.ok) setStatus(await res.json());
    } catch {
      // sem status: o botão só fica desabilitado
    }
  }, []);

  useEffect(() => {
    atualizarStatus();

    // Depois de qualquer chamada que altera dados (POST/PATCH/DELETE em /api),
    // atualiza o estado do botão "Voltar". Centralizado aqui pra nenhuma tela
    // precisar lembrar de avisar.
    const fetchOriginal = window.fetch;
    window.fetch = async (...args: Parameters<typeof fetch>) => {
      const resposta = await fetchOriginal(...args);
      try {
        const [entrada, init] = args;
        const url =
          typeof entrada === "string"
            ? entrada
            : entrada instanceof URL
              ? entrada.href
              : entrada.url;
        const metodo = (
          init?.method ?? (entrada instanceof Request ? entrada.method : "GET")
        ).toUpperCase();
        if (
          metodo !== "GET" &&
          url.includes("/api/") &&
          !url.includes("/api/desfazer") &&
          !url.includes("/preview") &&
          resposta.ok
        ) {
          void atualizarStatus();
        }
      } catch {
        // ignora: é só um efeito colateral de conveniência
      }
      return resposta;
    };
    return () => {
      window.fetch = fetchOriginal;
    };
  }, [atualizarStatus]);

  const desfazer = useCallback(async () => {
    const res = await fetch("/api/desfazer", { method: "POST" });
    if (!res.ok) {
      toast.error("Não há nada para desfazer.");
      await atualizarStatus();
      return;
    }
    const corpo = await res.json();
    await recarregar();
    setVersaoTela((v) => v + 1);
    setStatus({ disponivel: corpo.disponivel, rotulo: corpo.rotulo, total: corpo.total });
    toast.success(`Desfeito: ${corpo.desfeito}`);
  }, [atualizarStatus, recarregar]);

  return (
    <DesfazerContext.Provider value={{ status, versaoTela, desfazer }}>
      {children}
    </DesfazerContext.Provider>
  );
}

export function useDesfazer() {
  const ctx = useContext(DesfazerContext);
  if (!ctx) throw new Error("useDesfazer precisa estar dentro de <DesfazerProvider>");
  return ctx;
}
