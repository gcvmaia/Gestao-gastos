"use client";

import { LogOut, PieChart, Receipt, Tags, type LucideIcon } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export type Tela = "extrato" | "categorizacao" | "resumo";

const ITENS: { id: Tela; label: string; icon: LucideIcon }[] = [
  { id: "extrato", label: "Extrato", icon: Receipt },
  { id: "categorizacao", label: "Categorização", icon: Tags },
  { id: "resumo", label: "Resumo", icon: PieChart },
];

const VERDE = "#0F3D30";

/**
 * Computador: "M" no canto superior esquerdo e, logo abaixo, a barra lateral
 * arredondada indo até perto do rodapé. Celular: barra flutuante embaixo.
 */
export function Sidebar({
  ativo,
  onSelect,
  onSair,
}: {
  ativo: Tela;
  onSelect: (tela: Tela) => void;
  /** Só aparece quando o app está com login (nuvem). */
  onSair?: () => void;
}) {
  return (
    <>
      <div
        aria-hidden="true"
        className="fixed top-6 left-3 z-40 hidden h-14 w-14 items-center justify-center rounded-2xl text-2xl font-bold text-white shadow-lg shadow-black/10 md:flex"
        style={{ backgroundColor: VERDE }}
      >
        M
      </div>
      <nav
        className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 flex-row items-center gap-2 rounded-2xl px-3 py-2 shadow-lg shadow-black/10 md:top-[5.5rem] md:bottom-6 md:left-3 md:w-14 md:translate-x-0 md:flex-col md:px-0 md:py-3"
        style={{ backgroundColor: VERDE }}
      >
        {ITENS.map((item) => {
          const isAtivo = item.id === ativo;
          const Icon = item.icon;
          return (
            <Tooltip key={item.id}>
              <TooltipTrigger
                onClick={() => onSelect(item.id)}
                aria-label={item.label}
                className={cn(
                  "flex h-10 w-10 items-center justify-center rounded-lg transition-colors",
                  isAtivo ? "bg-white/[0.14]" : "hover:bg-white/[0.08]"
                )}
              >
                <Icon
                  className={cn(
                    "h-5 w-5",
                    isAtivo ? "text-white" : "text-white/50"
                  )}
                />
              </TooltipTrigger>
              <TooltipContent side="right">{item.label}</TooltipContent>
            </Tooltip>
          );
        })}
        {onSair ? (
          <Tooltip>
            <TooltipTrigger
              onClick={onSair}
              aria-label="Sair"
              className="flex h-10 w-10 items-center justify-center rounded-lg transition-colors hover:bg-white/[0.08] md:mt-auto"
            >
              <LogOut className="h-5 w-5 text-white/50" />
            </TooltipTrigger>
            <TooltipContent side="right">Sair</TooltipContent>
          </Tooltip>
        ) : null}
      </nav>
    </>
  );
}
