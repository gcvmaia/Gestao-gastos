"use client";

import { Undo2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useDesfazer } from "./DesfazerProvider";

/** Desfaz a última ação feita no app (em qualquer tela). */
export function BotaoVoltar() {
  const { status, desfazer } = useDesfazer();
  const [desfazendo, setDesfazendo] = useState(false);
  const rotulo = status.disponivel ? `Desfazer: ${status.rotulo}` : "Nada para desfazer ainda";

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={rotulo}
      title={rotulo}
      disabled={!status.disponivel || desfazendo}
      onClick={async () => {
        setDesfazendo(true);
        try {
          await desfazer();
        } finally {
          setDesfazendo(false);
        }
      }}
    >
      <Undo2 className="size-5" />
    </Button>
  );
}
