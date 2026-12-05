"use client";

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Botão de excluir/remover em forma de lixeira (ícone pequeno, sem texto). */
export function BotaoLixeira({
  onClick,
  rotulo = "Excluir",
}: {
  onClick: () => void;
  rotulo?: string;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      className="h-8 w-8 p-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
      aria-label={rotulo}
      title={rotulo}
      onClick={onClick}
    >
      <Trash2 className="size-4" />
    </Button>
  );
}
