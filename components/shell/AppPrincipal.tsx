"use client";

import { useEffect, useState } from "react";
import { LancarScreen } from "@/components/lancar/LancarScreen";
import { CategorizacaoScreen } from "@/components/categorizacao/CategorizacaoScreen";
import { ExtratoScreen } from "@/components/extrato/ExtratoScreen";
import { ResumoScreen } from "@/components/resumo/ResumoScreen";
import { CategoriasProvider } from "@/components/shared/CategoriasProvider";
import { BotaoAtalho } from "@/components/shell/BotaoAtalho";
import { BotaoTrazerDados } from "@/components/shell/BotaoTrazerDados";
import { BotaoVoltar } from "@/components/shell/BotaoVoltar";
import { DesfazerProvider, useDesfazer } from "@/components/shell/DesfazerProvider";
import { Sidebar, type Tela } from "@/components/shell/Sidebar";
import { authClient } from "@/lib/auth/client";

function Conteudo({ comLogin }: { comLogin: boolean }) {
  const [activeTab, setActiveTab] = useState<Tela>("extrato");

  // No celular o app abre direto em "Lançar gasto"; no computador, no Extrato.
  useEffect(() => {
    const celular = window.matchMedia("(max-width: 767px)");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (celular.matches) setActiveTab("lancar");
    const aoMudar = (e: MediaQueryListEvent) => {
      if (!e.matches) setActiveTab((t) => (t === "lancar" ? "extrato" : t));
    };
    celular.addEventListener("change", aoMudar);
    return () => celular.removeEventListener("change", aoMudar);
  }, []);
  // `key` muda a cada "Voltar": a tela é remontada e recarrega os dados já restaurados.
  const { versaoTela } = useDesfazer();

  return (
    <>
      <Sidebar
        ativo={activeTab}
        onSelect={setActiveTab}
        onSair={
          comLogin
            ? async () => {
                await authClient.signOut();
                window.location.href = "/login";
              }
            : undefined
        }
      />
      <main className="min-h-screen px-4 pt-6 pb-24 md:ml-[4.75rem] md:px-6 md:pb-6">
        <div className="mb-2 flex justify-end gap-2">
          {comLogin ? (
            <>
              <BotaoAtalho />
              <span className="hidden md:inline-flex">
                <BotaoTrazerDados />
              </span>
            </>
          ) : null}
          <BotaoVoltar />
        </div>
        {activeTab === "lancar" ? (
          <LancarScreen key={versaoTela} onVerExtrato={() => setActiveTab("extrato")} />
        ) : activeTab === "extrato" ? (
          <ExtratoScreen key={versaoTela} />
        ) : activeTab === "categorizacao" ? (
          <CategorizacaoScreen key={versaoTela} />
        ) : (
          <ResumoScreen key={versaoTela} />
        )}
      </main>
    </>
  );
}

export function AppPrincipal({ comLogin }: { comLogin: boolean }) {
  return (
    <CategoriasProvider>
      <DesfazerProvider>
        <Conteudo comLogin={comLogin} />
      </DesfazerProvider>
    </CategoriasProvider>
  );
}
