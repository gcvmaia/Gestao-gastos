"use client";

import { House, LogOut, PieChart, Plus, Tags, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type Tela = "inicio" | "resumo" | "lancar" | "categorizacao";

const ITENS: { id: Tela; label: string; icon: LucideIcon }[] = [
  { id: "inicio", label: "Início", icon: House },
  { id: "resumo", label: "Resumo", icon: PieChart },
  { id: "lancar", label: "Lançar", icon: Plus },
  { id: "categorizacao", label: "Categorias", icon: Tags },
];

const VERDE = "#0F3D30";

/**
 * Celular: barra presa no rodapé, com nomes. Computador: "M" no canto e a barra
 * lateral logo abaixo.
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
        className="fixed top-6 left-5 z-40 hidden h-10 w-10 items-center justify-center rounded-full bg-black text-lg font-semibold text-white shadow-md shadow-black/20 md:flex"
      >
        M
      </div>
      <nav
        className="fixed inset-x-0 bottom-0 z-40 flex items-stretch justify-around px-2 pt-2 pb-[max(env(safe-area-inset-bottom),0.5rem)] md:inset-x-auto md:top-[4.5rem] md:bottom-6 md:left-3 md:w-20 md:flex-col md:justify-start md:gap-2 md:rounded-2xl md:px-2 md:py-3"
        style={{ backgroundColor: VERDE }}
      >
        {ITENS.map((item) => {
          const isAtivo = item.id === ativo;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              aria-current={isAtivo ? "page" : undefined}
              className={cn(
                "flex min-h-14 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-xs transition-colors md:flex-none md:py-2",
                isAtivo ? "bg-white/[0.14] text-white" : "text-white/60 hover:bg-white/[0.08]"
              )}
            >
              <Icon className="h-6 w-6" />
              {item.label}
            </button>
          );
        })}
        {onSair ? (
          <button
            type="button"
            onClick={onSair}
            className="mt-auto hidden flex-col items-center gap-1 rounded-xl py-2 text-xs text-white/60 hover:bg-white/[0.08] md:flex"
          >
            <LogOut className="h-5 w-5" />
            Sair
          </button>
        ) : null}
      </nav>
    </>
  );
}
