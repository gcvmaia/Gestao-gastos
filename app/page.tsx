"use client";

import { useState } from "react";
import { CategorizacaoScreen } from "@/components/categorizacao/CategorizacaoScreen";
import { ExtratoScreen } from "@/components/extrato/ExtratoScreen";
import { ResumoScreen } from "@/components/resumo/ResumoScreen";
import { CategoriasProvider } from "@/components/shared/CategoriasProvider";
import { BotaoVoltar } from "@/components/shell/BotaoVoltar";
import { DesfazerProvider, useDesfazer } from "@/components/shell/DesfazerProvider";
import { Sidebar, type Tela } from "@/components/shell/Sidebar";

function Conteudo() {
  const [activeTab, setActiveTab] = useState<Tela>("extrato");
  // `key` muda a cada "Voltar": a tela é remontada e recarrega os dados já restaurados.
  const { versaoTela } = useDesfazer();

  return (
    <>
      <Sidebar ativo={activeTab} onSelect={setActiveTab} />
      <main className="ml-[4.75rem] min-h-screen px-6 py-6">
        <div className="mb-2 flex justify-end">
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

export default function Home() {
  return (
    <CategoriasProvider>
      <DesfazerProvider>
        <Conteudo />
      </DesfazerProvider>
    </CategoriasProvider>
  );
}
