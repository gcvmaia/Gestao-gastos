"use client";

import { LogOut } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

/** Só o botão "Sair" encerra a sessão: abrir a tela ou tocar nela não faz nada. */
export function SairScreen({ onSair }: { onSair: () => Promise<void> }) {
  const [saindo, setSaindo] = useState(false);

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xs flex-col items-center justify-center gap-4 text-center">
      <h1 className="text-xl font-semibold">Sair da conta</h1>
      <p className="text-sm text-muted-foreground">
        Os seus dados continuam guardados. Para voltar, entre de novo com o Google.
      </p>
      <Button
        className="w-full"
        size="lg"
        disabled={saindo}
        onClick={async () => {
          setSaindo(true);
          try {
            await onSair();
          } catch {
            setSaindo(false);
          }
        }}
      >
        <LogOut />
        {saindo ? "Saindo…" : "Sair"}
      </Button>
    </div>
  );
}
