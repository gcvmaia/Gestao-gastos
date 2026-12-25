"use client";

import { BotaoLixeira } from "@/components/shared/BotaoLixeira";
import type { ExtratoImportacao } from "@/lib/types";

const formatadorData = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/** Fica no rodapé da página, não no topo (ver layout.md v2). */
export function HistoricoImportacoes({
  importacoes,
  onRemover,
}: {
  importacoes: ExtratoImportacao[];
  onRemover: (importacao: ExtratoImportacao) => void;
}) {
  if (importacoes.length === 0) return null;

  return (
    <div className="mt-8">
      <h2 className="mb-2 text-base font-semibold text-muted-foreground">
        Histórico de Importações
      </h2>
      <ul className="rounded-xl border border-border-strong bg-surface-2">
        {importacoes.map((imp) => (
          <li
            key={imp.id}
            className="flex items-center gap-3 border-b border-border-strong px-3 py-2 last:border-0"
          >
            <div className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-4">
              <p className="truncate text-base sm:flex-1" title={imp.nomeArquivo}>
                {imp.nomeArquivo}
              </p>
              <p className="shrink-0 text-sm text-muted-foreground">
                {formatadorData.format(new Date(imp.dataImportacao))} ·{" "}
                {imp.quantidadeTransacoes}{" "}
                {imp.quantidadeTransacoes === 1 ? "transação" : "transações"}
              </p>
            </div>
            <BotaoLixeira onClick={() => onRemover(imp)} rotulo="Remover importação" />
          </li>
        ))}
      </ul>
    </div>
  );
}
