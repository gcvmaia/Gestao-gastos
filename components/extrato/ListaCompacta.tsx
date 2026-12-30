"use client";

import { Check, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { formatadorMoeda } from "@/lib/client/moeda";
import type { TransacaoExpandida } from "@/lib/types";
import { cn } from "@/lib/utils";
import { StatusFlag } from "./StatusFlag";

const dataCurta = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

/** Extrato no celular: duas linhas por gasto; o toque abre o status e as ações. */
export function ListaCompacta({
  transacoes,
  selecionadas,
  onToggleSelecao,
  onToggleSelecaoTodas,
  onToggleFlag,
  onRecusarSugestao,
  onEditar,
  onRemover,
  onAprovar,
}: {
  transacoes: TransacaoExpandida[];
  selecionadas: Set<string>;
  onToggleSelecao: (id: string) => void;
  onToggleSelecaoTodas: () => void;
  onToggleFlag: (id: string, statusAtual: TransacaoExpandida["status"]) => void;
  onRecusarSugestao: (id: string) => void;
  onEditar: (transacao: TransacaoExpandida) => void;
  onRemover: (transacao: TransacaoExpandida) => void;
  onAprovar: (transacao: TransacaoExpandida) => void;
}) {
  const [aberta, setAberta] = useState<string | null>(null);
  const [selecionando, setSelecionando] = useState(false);

  return (
    <div className="overflow-hidden rounded-xl border border-border-strong bg-surface-2">
      <div className="flex items-center justify-between border-b border-border-strong px-3 py-1.5 text-sm text-muted-foreground">
        {selecionando ? (
          <label className="flex items-center gap-2">
            <Checkbox
              checked={transacoes.every((t) => selecionadas.has(t.id))}
              onCheckedChange={onToggleSelecaoTodas}
              aria-label="Selecionar todas"
            />
            Todas
          </label>
        ) : (
          <span />
        )}
        <button
          type="button"
          className="py-0.5 font-medium text-primary"
          onClick={() => {
            if (selecionando) {
              transacoes.filter((t) => selecionadas.has(t.id)).forEach((t) => onToggleSelecao(t.id));
            }
            setSelecionando(!selecionando);
          }}
        >
          {selecionando ? "Cancelar" : "Selecionar"}
        </button>
      </div>
      <ul>
        {transacoes.map((t) => {
          const expandida = aberta === t.id;
          const receitaManual = t.origem === "manual" && t.valor > 0 && !t.fornecedor;
          const semExtrato = t.origem === "manual" && t.importacaoId === null;
          return (
            <li
              key={t.id}
              className={cn(
                "border-b border-border-strong last:border-0",
                t.revisao === "novo" && "bg-amber-50",
                t.revisao === "sem_extrato" && "bg-sky-50"
              )}
            >
              <div className="flex items-center gap-2 px-3">
                {selecionando ? (
                  <Checkbox
                    checked={selecionadas.has(t.id)}
                    onCheckedChange={() => onToggleSelecao(t.id)}
                    aria-label="Selecionar transação"
                  />
                ) : null}
                <button
                  type="button"
                  className="min-w-0 flex-1 py-2 text-left"
                  aria-expanded={expandida}
                  onClick={() =>
                    selecionando ? onToggleSelecao(t.id) : setAberta(expandida ? null : t.id)
                  }
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-sm font-medium">
                      {t.fornecedor?.nome ?? (t.descricaoBruta || "Sem fornecedor")}
                    </span>
                    <span
                      className={cn(
                        "shrink-0 text-sm font-medium whitespace-nowrap tabular-nums",
                        t.valor < 0 ? "text-red-600" : "text-emerald-600"
                      )}
                    >
                      {formatadorMoeda.format(t.valor)}
                    </span>
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {dataCurta(t.data)} ·{" "}
                    {t.categoria
                      ? `${t.categoria.nome}${t.subcategoria ? `: ${t.subcategoria.nome}` : ""}`
                      : receitaManual
                        ? "Receita"
                        : "Sem categoria"}
                    {t.status !== "confirmada" ? (
                      <span className="font-medium text-amber-700"> · {t.status}</span>
                    ) : null}
                    {t.revisao === "novo" ? " · novo do extrato" : ""}
                    {t.revisao === "sem_extrato" ? " · não achei no extrato" : ""}
                  </span>
                </button>
              </div>
              {expandida && !selecionando ? (
                <div className="space-y-2 px-3 pb-3">
                  <p className="text-sm break-words text-muted-foreground">
                    {receitaManual ? "Receita lançada por você" : semExtrato ? "Lançado por você" : t.descricaoBruta}
                    {t.moedaOriginal ? ` · ${t.moedaOriginal} ${t.valorOriginal?.toFixed(2)}` : ""}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {t.status === "sugerida" ? <StatusFlag
                      status={t.status}
                      possivelDuplicado={t.possivelDuplicado}
                      onToggle={() => onToggleFlag(t.id, t.status)}
                      onRecusar={() => onRecusarSugestao(t.id)}
                    /> : null}
                    <div className="ml-auto flex gap-1.5">
                      {t.status !== "confirmada" ||
                      t.revisao === "novo" ||
                      t.revisao === "sem_extrato" ? (
                        <Button size="sm" onClick={() => onAprovar(t)}>
                          <Check />
                          Confirmar
                        </Button>
                      ) : null}
                      {receitaManual ? null : (
                        <Button variant="outline" size="sm" onClick={() => onEditar(t)}>
                          <Pencil />
                          Editar
                        </Button>
                      )}
                      <Button variant="outline" size="sm" onClick={() => onRemover(t)}>
                        <Trash2 />
                        Apagar
                      </Button>
                    </div>
                  </div>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
