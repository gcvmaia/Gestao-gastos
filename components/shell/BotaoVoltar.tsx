"use client";

import { Undo2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useDesfazer } from "./DesfazerProvider";

/** "Voltar": desfaz a última ação feita no app (em qualquer tela). */
export function BotaoVoltar() {
  const { status, desfazer } = useDesfazer();
  const [desfazendo, setDesfazendo] = useState(false);

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            disabled={!status.disponivel || desfazendo}
            onClick={async () => {
              setDesfazendo(true);
              try {
                await desfazer();
              } finally {
                setDesfazendo(false);
              }
            }}
          />
        }
      >
        <Undo2 />
        Voltar
      </TooltipTrigger>
      <TooltipContent>
        {status.disponivel
          ? `Desfazer: ${status.rotulo}`
          : "Nada para desfazer ainda"}
      </TooltipContent>
    </Tooltip>
  );
}
