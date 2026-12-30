"use client";

import { House, LogOut, PieChart, Plus, Tags, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type Tela = "inicio" | "resumo" | "lancar" | "categorizacao" | "sair";

const ITENS: { id: Tela; label: string; icon: LucideIcon }[] = [
  { id: "inicio", label: "Início", icon: House },
  { id: "resumo", label: "Resumo", icon: PieChart },
  { id: "lancar", label: "Lançar", icon: Plus },
  { id: "categorizacao", label: "Categorias", icon: Tags },
];

const VERDE = "#0F3D30";

/**
 * Celular: barra flutuante (solta das bordas), com nomes. Computador: "M" no
 * canto e a barra lateral logo abaixo.
 */
export function Sidebar({
  ativo,
  onSelect,
  comSair,
}: {
  ativo: Tela;
  onSelect: (tela: Tela) => void;
  /** Só com login (nuvem): abre a tela de sair, não sai direto. */
  comSair?: boolean;
}) {
  function botao(item: { id: Tela; label: string; icon: LucideIcon }, extra?: string) {
    const isAtivo = item.id === ativo;
    const Icon = item.icon;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => onSelect(item.id)}
        aria-current={isAtivo ? "page" : undefined}
        className={cn(
          "flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[10px] transition-colors md:min-h-14 md:flex-none md:rounded-xl md:py-2 md:text-xs",
          isAtivo ? "bg-white/[0.14] text-white" : "text-white/60 hover:bg-white/[0.08]",
          extra
        )}
      >
        <Icon className="h-5 w-5 md:h-6 md:w-6" />
        {item.label}
      </button>
    );
  }

  return (
    <>
      <div
        aria-hidden="true"
        className="fixed top-6 left-5 z-40 hidden h-10 w-10 items-center justify-center rounded-full bg-black text-lg font-semibold text-white shadow-md shadow-black/20 md:flex"
      >
        M
      </div>
      <nav
        className="fixed inset-x-7 bottom-[max(env(safe-area-inset-bottom),0.75rem)] z-40 mx-auto flex max-w-md items-stretch justify-around gap-1 rounded-full border border-white/10 p-1 shadow-xl shadow-black/25 backdrop-blur-md md:inset-x-auto md:top-[4.5rem] md:bottom-6 md:left-3 md:mx-0 md:w-20 md:flex-col md:justify-start md:gap-2 md:rounded-2xl md:px-2 md:py-3"
        style={{ backgroundColor: `${VERDE}F2` }}
      >
        {ITENS.map((item) => botao(item))}
        {comSair ? botao({ id: "sair", label: "Sair", icon: LogOut }, "md:mt-auto") : null}
      </nav>
    </>
  );
}
