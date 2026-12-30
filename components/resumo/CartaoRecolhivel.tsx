"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { Surface } from "@/components/shared/Surface";
import { cn } from "@/lib/utils";

export function CartaoRecolhivel({
  titulo,
  children,
}: {
  titulo: string;
  children: React.ReactNode;
}) {
  const [aberto, setAberto] = useState(true);
  return (
    <Surface className="min-w-0">
      <button
        type="button"
        aria-expanded={aberto}
        onClick={() => setAberto(!aberto)}
        className="flex w-full items-center justify-between text-base font-semibold"
      >
        {titulo}
        <ChevronDown className={cn("h-4 w-4 transition-transform", aberto && "rotate-180")} />
      </button>
      {/* Escondido em vez de desmontado, pra não perder o recorte escolhido. */}
      <div className={cn("mt-3", !aberto && "hidden")}>{children}</div>
    </Surface>
  );
}
