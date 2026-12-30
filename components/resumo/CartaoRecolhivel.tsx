"use client";

import { ChevronDown, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { Surface } from "@/components/shared/Surface";
import { cn } from "@/lib/utils";

/** Bloco do Resumo: fechado mostra o número principal; aberto, o gráfico. */
export function CartaoRecolhivel({
  titulo,
  icone: Icone,
  valor,
  abertoInicial = false,
  children,
}: {
  titulo: string;
  icone: LucideIcon;
  valor?: string;
  abertoInicial?: boolean;
  children: React.ReactNode;
}) {
  const [aberto, setAberto] = useState(abertoInicial);
  const [jaAbriu, setJaAbriu] = useState(abertoInicial);
  return (
    <Surface className="min-w-0">
      <button
        type="button"
        aria-expanded={aberto}
        onClick={() => {
          setAberto(!aberto);
          setJaAbriu(true);
        }}
        className="flex w-full items-center gap-2 text-left text-sm font-semibold"
      >
        <Icone className="h-4 w-4 shrink-0 text-primary" />
        <span className="shrink-0">{titulo}</span>
        <span className="min-w-0 flex-1 truncate text-right font-normal text-muted-foreground tabular-nums">
          {valor}
        </span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform", aberto && "rotate-180")} />
      </button>
      {/* Monta só quando abre; depois fica escondido, pra não perder o recorte escolhido. */}
      {jaAbriu ? <div className={cn("mt-3", !aberto && "hidden")}>{children}</div> : null}
    </Surface>
  );
}
