"use client";

import { useState } from "react";
import { CategorizacaoScreen } from "@/components/categorizacao/CategorizacaoScreen";
import { ExtratoScreen } from "@/components/extrato/ExtratoScreen";
import { ResumoScreen } from "@/components/resumo/ResumoScreen";
import { CategoriasProvider } from "@/components/shared/CategoriasProvider";
import { BotaoTrazerDados } from "@/components/shell/BotaoTrazerDados";
import { BotaoVoltar } from "@/components/shell/BotaoVoltar";
import { DesfazerProvider, useDesfazer } from "@/components/shell/DesfazerProvider";
import { Sidebar, type Tela } from "@/components/shell/Sidebar";
import { authClient } from "@/lib/auth/client";

function Conteudo({ comLogin }: { comLogin: boolean }) {
  const [activeTab, setActiveTab] = useState<Tela>("extrato");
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
          {comLogin ? <BotaoTrazerDados /> : null}
          <BotaoVoltar />
        </div>
        {activeTab === "extrato" ? (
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
