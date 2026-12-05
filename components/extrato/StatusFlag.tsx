"use client";

import { AlertTriangle, Check, CircleDashed, Sparkles, X } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { StatusTransacao } from "@/lib/db/schema";
import { cn } from "@/lib/utils";

/**
 * Situação da categorização da transação, em texto:
 *  - Pendente: ainda sem categoria;
 *  - Sugerida: o app sugeriu a categoria (reconheceu o fornecedor) e você ainda
 *    não revisou — clique pra confirmar;
 *  - Confirmada: categoria validada por você (só essas entram nos cálculos do Resumo).
 * Mais o aviso de possível duplicado (só informativo).
 */
export function StatusFlag({
  status,
  possivelDuplicado,
  onToggle,
  onRecusar,
}: {
  status: StatusTransacao;
  possivelDuplicado: boolean;
  onToggle: () => void;
  /** Recusa a sugestão: limpa fornecedor/categoria e a linha volta a Pendente. */
  onRecusar: () => void;
}) {
  return (
    <div className="flex items-center gap-2">
      {status === "pendente" ? (
        <Tooltip>
          <TooltipTrigger className="inline-flex cursor-default items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-base text-muted-foreground">
            <CircleDashed className="h-3.5 w-3.5" />
            Pendente
          </TooltipTrigger>
          <TooltipContent>Ainda sem categoria — não entra no Resumo</TooltipContent>
        </Tooltip>
      ) : (
        <Tooltip>
          <TooltipTrigger
            onClick={onToggle}
            aria-label={
              status === "sugerida" ? "Marcar como confirmada" : "Marcar como sugerida"
            }
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-base font-medium",
              status === "sugerida"
                ? "bg-amber-100 text-amber-900 hover:bg-amber-200"
                : "bg-emerald-100 text-emerald-900 hover:bg-emerald-200"
            )}
          >
            {status === "sugerida" ? (
              <Sparkles className="h-3.5 w-3.5" />
            ) : (
              <Check className="h-3.5 w-3.5" />
            )}
            {status === "sugerida" ? "Sugerida" : "Confirmada"}
          </TooltipTrigger>
          <TooltipContent>
            {status === "sugerida"
              ? "Categoria sugerida pelo app (fornecedor reconhecido). Clique pra confirmar — só confirmadas entram no Resumo."
              : "Categoria confirmada por você — entra no Resumo. Clique pra voltar a Sugerida."}
          </TooltipContent>
        </Tooltip>
      )}
      {status === "sugerida" ? (
        <Tooltip>
          <TooltipTrigger
            onClick={onRecusar}
            aria-label="Recusar sugestão"
            className="inline-flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground hover:bg-red-100 hover:text-red-700"
          >
            <X className="h-4 w-4" />
          </TooltipTrigger>
          <TooltipContent>Recusar sugestão — a linha volta a Pendente</TooltipContent>
        </Tooltip>
      ) : null}
      {possivelDuplicado ? (
        <Tooltip>
          <TooltipTrigger className="cursor-default text-amber-600">
            <AlertTriangle className="h-4 w-4" />
          </TooltipTrigger>
          <TooltipContent>Possível duplicado</TooltipContent>
        </Tooltip>
      ) : null}
    </div>
  );
}
