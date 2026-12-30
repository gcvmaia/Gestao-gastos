"use client";

import { Eye, EyeOff, LogOut } from "lucide-react";
import { useEffect, useState } from "react";
import { LancarScreen } from "@/components/lancar/LancarScreen";
import { CategorizacaoScreen } from "@/components/categorizacao/CategorizacaoScreen";
import { ExtratoScreen } from "@/components/extrato/ExtratoScreen";
import { ResumoScreen } from "@/components/resumo/ResumoScreen";
import { CartoesProvider } from "@/components/shared/CartoesProvider";
import { CategoriasProvider } from "@/components/shared/CategoriasProvider";
import { BotaoAtalho } from "@/components/shell/BotaoAtalho";
import { BotaoTrazerDados } from "@/components/shell/BotaoTrazerDados";
import { BotaoVoltar } from "@/components/shell/BotaoVoltar";
import { DesfazerProvider, useDesfazer } from "@/components/shell/DesfazerProvider";
import { Sidebar, type Tela } from "@/components/shell/Sidebar";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth/client";
import { definirOcultar } from "@/lib/client/moeda";

const CHAVE_OCULTAR = "gg:ocultar";

function Conteudo({ comLogin }: { comLogin: boolean }) {
  const [activeTab, setActiveTab] = useState<Tela>("inicio");
  const [ocultar, setOcultar] = useState(false);
  // Antes de desenhar as telas: todas formatam o dinheiro por aqui.
  definirOcultar(ocultar);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setOcultar(localStorage.getItem(CHAVE_OCULTAR) === "1");
    } catch {}
  }, []);

  function alternarOcultar() {
    setOcultar(!ocultar);
    try {
      localStorage.setItem(CHAVE_OCULTAR, ocultar ? "0" : "1");
    } catch {}
  }

  // `key` muda a cada "Voltar": a tela é remontada e recarrega os dados já restaurados.
  const { versaoTela } = useDesfazer();

  const sair = comLogin
    ? async () => {
        await authClient.signOut();
        window.location.href = "/login";
      }
    : undefined;

  return (
    <>
      <Sidebar ativo={activeTab} onSelect={setActiveTab} onSair={sair} />
      <main className="min-h-screen px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-28 md:ml-24 md:px-6 md:pt-6 md:pb-6">
        <div className="mb-2 flex items-center gap-1">
          {comLogin ? (
            <>
              <BotaoAtalho />
              <span className="hidden md:inline-flex">
                <BotaoTrazerDados />
              </span>
            </>
          ) : null}
          <Button
            variant="ghost"
            size="icon"
            className="ml-auto"
            aria-label={ocultar ? "Mostrar valores" : "Ocultar valores"}
            aria-pressed={ocultar}
            onClick={alternarOcultar}
          >
            {ocultar ? <Eye className="size-5" /> : <EyeOff className="size-5" />}
          </Button>
          <BotaoVoltar />
        </div>
        {activeTab === "lancar" ? (
          <LancarScreen key={versaoTela} onVerExtrato={() => setActiveTab("inicio")} />
        ) : activeTab === "inicio" ? (
          <ExtratoScreen key={versaoTela} />
        ) : activeTab === "categorizacao" ? (
          <CategorizacaoScreen key={versaoTela} />
        ) : (
          <ResumoScreen key={versaoTela} />
        )}
        {sair && activeTab === "categorizacao" ? (
          <Button variant="ghost" className="mx-auto mt-8 flex md:hidden" onClick={sair}>
            <LogOut />
            Sair da conta
          </Button>
        ) : null}
      </main>
    </>
  );
}

export function AppPrincipal({ comLogin }: { comLogin: boolean }) {
  return (
    <CategoriasProvider>
      <CartoesProvider>
        <DesfazerProvider>
          <Conteudo comLogin={comLogin} />
        </DesfazerProvider>
      </CartoesProvider>
    </CategoriasProvider>
  );
}
