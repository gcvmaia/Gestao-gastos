"use client";

import { Check, Pencil, Smartphone } from "lucide-react";
import { CategoriaBadge } from "@/components/shared/CategoriaBadge";
import { BotaoLixeira } from "@/components/shared/BotaoLixeira";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { TransacaoExpandida } from "@/lib/types";
import { cn } from "@/lib/utils";
import { StatusFlag } from "./StatusFlag";

const formatadorData = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const formatadorHora = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

const formatadorMoeda = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

function SeloRevisao({ t }: { t: TransacaoExpandida }) {
  return (
    <>
      {t.revisao === "novo" ? (
          <Tooltip>
            <TooltipTrigger className="cursor-default rounded-full bg-amber-300 px-2.5 py-0.5 text-sm font-semibold whitespace-nowrap text-amber-950">
              Novo do extrato
            </TooltipTrigger>
            <TooltipContent>
              Veio no extrato e não batia com nada que você lançou. Aprove, edite ou remova.
            </TooltipContent>
          </Tooltip>
        ) : null}
        {t.revisao === "sem_extrato" ? (
          <Tooltip>
            <TooltipTrigger className="cursor-default rounded-full bg-sky-200 px-2.5 py-0.5 text-sm font-semibold whitespace-nowrap text-sky-950">
              Não achei no extrato
            </TooltipTrigger>
            <TooltipContent>
              Você lançou, mas o extrato importado não tem esse valor perto dessa data. Pode ter sido em dinheiro, em outra conta ou digitado errado.
            </TooltipContent>
          </Tooltip>
        ) : null}
    </>
  );
}

function IconeManual({ t }: { t: TransacaoExpandida }) {
  if (t.origem !== "manual") return null;
  return (
    <Tooltip>
      <TooltipTrigger className="inline-flex shrink-0 cursor-default text-muted-foreground">
        <Smartphone className="h-3.5 w-3.5" aria-label="Lançado por você" />
      </TooltipTrigger>
      <TooltipContent>
        {t.importacaoId === null
          ? "Lançado por você, ainda sem extrato"
          : "Lançado por você e confirmado pelo extrato"}
      </TooltipContent>
    </Tooltip>
  );
}

function Descricao({ t }: { t: TransacaoExpandida }) {
  if (t.origem !== "manual" || t.importacaoId !== null) return <>{t.descricaoBruta}</>;
  return (
    <span className="italic">
      Lançado por você
      {t.lancadoEm ? ` em ${formatadorHora.format(new Date(t.lancadoEm))}` : ""}
    </span>
  );
}

function Valor({ t }: { t: TransacaoExpandida }) {
  if (!t.moedaOriginal) return <>{formatadorMoeda.format(t.valor)}</>;
  return (
    <Tooltip>
      <TooltipTrigger className="inline-flex items-center gap-1">
        {formatadorMoeda.format(t.valor)}
        <span className="text-xs font-normal text-muted-foreground">{t.moedaOriginal}</span>
      </TooltipTrigger>
      <TooltipContent>
        Original: {t.valorOriginal?.toFixed(2)} {t.moedaOriginal}
        {t.cotacaoUsada ? ` · cotação ${t.cotacaoUsada.toFixed(4)}` : ""}
      </TooltipContent>
    </Tooltip>
  );
}

function Acoes({
  t,
  onAprovar,
  onEditar,
  onRemover,
}: {
  t: TransacaoExpandida;
  onAprovar: (transacao: TransacaoExpandida) => void;
  onEditar: (transacao: TransacaoExpandida) => void;
  onRemover: (transacao: TransacaoExpandida) => void;
}) {
  const revisar = t.revisao === "novo" || t.revisao === "sem_extrato";
  return (
    <div className="flex items-center justify-end gap-1">
                  {revisar ? (
        <>
          <Button
            type="button"
            variant="outline"
            className="h-8 w-8 border-emerald-300 p-0 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
            aria-label="Aprovar"
            title="Aprovar"
            onClick={() => onAprovar(t)}
          >
            <Check className="size-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-8 w-8 p-0"
            aria-label="Editar"
            title="Editar"
            onClick={() => onEditar(t)}
          >
            <Pencil className="size-4" />
          </Button>
        </>
      ) : null}
      <BotaoLixeira onClick={() => onRemover(t)} rotulo="Remover transação" />
    </div>
  );
}

const corDaLinha = (t: TransacaoExpandida) =>
  cn(
    t.revisao === "novo" && "bg-amber-50 hover:bg-amber-100/70",
    t.revisao === "sem_extrato" && "bg-sky-50 hover:bg-sky-100/70"
  );

export function TabelaTransacoes({
  transacoes,
  selecionadas,
  onToggleSelecao,
  onToggleSelecaoTodas,
  onToggleFlag,
  onRecusarSugestao,
  onEditar,
  onRemover,
  onAprovar,
  temImportacao,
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
  temImportacao: boolean;
}) {
  if (transacoes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-1 rounded-xl border border-border-strong bg-surface-2 py-16 text-center">
        <p className="text-base font-medium">
          {temImportacao
            ? "Nenhuma transação encontrada"
            : "Nenhum extrato importado ainda"}
        </p>
        {!temImportacao ? (
          <p className="text-base text-muted-foreground">
            Use o botão &quot;Importar&quot; na barra de filtros pra trazer seu
            primeiro extrato.
          </p>
        ) : null}
      </div>
    );
  }

  const todasVisiveisSelecionadas = transacoes.every((t) =>
    selecionadas.has(t.id)
  );

  const selo = (t: TransacaoExpandida) => (
    <>
      <SeloRevisao t={t} />
      <StatusFlag
        status={t.status}
        possivelDuplicado={t.possivelDuplicado}
        onToggle={() => onToggleFlag(t.id, t.status)}
        onRecusar={() => onRecusarSugestao(t.id)}
      />
    </>
  );

  // Pela largura do espaço disponível (não da janela): tabela quando cabem
  // todas as colunas, cartões quando não cabem (celular, janela estreita).
  return (
    <div className="@container">
      <div className="overflow-hidden rounded-xl border border-border-strong bg-surface-2 @5xl:hidden">
        <label className="flex items-center gap-3 border-b border-border-strong px-3 py-2 text-sm text-muted-foreground">
          <Checkbox
            checked={todasVisiveisSelecionadas}
            onCheckedChange={onToggleSelecaoTodas}
            aria-label="Selecionar todas"
          />
          Selecionar todas
        </label>
        <ul>
          {transacoes.map((t) => (
            <li
              key={t.id}
              onClick={() => onEditar(t)}
              className={cn(
                "flex cursor-pointer gap-3 border-b border-border-strong px-3 py-3 last:border-0",
                corDaLinha(t)
              )}
            >
              <div className="pt-1" onClick={(e) => e.stopPropagation()}>
                <Checkbox
                  checked={selecionadas.has(t.id)}
                  onCheckedChange={() => onToggleSelecao(t.id)}
                  aria-label="Selecionar transação"
                />
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-start justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-1.5 font-medium">
                    <span className="truncate">
                      {t.fornecedor?.nome ?? (
                        <span className="font-normal text-muted-foreground">Sem fornecedor</span>
                      )}
                    </span>
                    <IconeManual t={t} />
                  </span>
                  <span
                    className={cn(
                      "shrink-0 font-medium whitespace-nowrap",
                      t.valor < 0 ? "text-red-600" : "text-emerald-600"
                    )}
                  >
                    <Valor t={t} />
                  </span>
                </div>
                <p className="truncate text-sm text-muted-foreground">
                  {formatadorData.format(new Date(`${t.data}T00:00:00`))} · <Descricao t={t} />
                </p>
                <CategoriaBadge categoria={t.categoria} subcategoria={t.subcategoria} />
                <div
                  className="flex flex-wrap items-center justify-between gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex flex-wrap items-center gap-2">{selo(t)}</div>
                  <div className="ml-auto">
                    <Acoes t={t} onAprovar={onAprovar} onEditar={onEditar} onRemover={onRemover} />
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="hidden overflow-x-auto rounded-xl border border-border-strong bg-surface-2 @5xl:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <Checkbox
                  checked={todasVisiveisSelecionadas}
                  onCheckedChange={onToggleSelecaoTodas}
                  aria-label="Selecionar todas"
                />
              </TableHead>
              <TableHead>Data</TableHead>
              <TableHead>Fornecedor</TableHead>
              <TableHead className="w-full">Descrição do extrato</TableHead>
              <TableHead className="text-right">Valor</TableHead>
              <TableHead>Categoria</TableHead>
              <TableHead />
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {transacoes.map((t) => (
              <TableRow
                key={t.id}
                onClick={() => onEditar(t)}
                className={cn("cursor-pointer", corDaLinha(t))}
              >
                <TableCell onClick={(e) => e.stopPropagation()}>
                  <Checkbox
                    checked={selecionadas.has(t.id)}
                    onCheckedChange={() => onToggleSelecao(t.id)}
                    aria-label="Selecionar transação"
                  />
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {formatadorData.format(new Date(`${t.data}T00:00:00`))}
                </TableCell>
                <TableCell className="font-medium">
                  <span className="flex w-36 items-center gap-1.5 @7xl:w-52">
                    <span className="truncate" title={t.fornecedor?.nome}>
                      {t.fornecedor?.nome ?? (
                        <span className="font-normal text-muted-foreground">Sem fornecedor</span>
                      )}
                    </span>
                    <IconeManual t={t} />
                  </span>
                </TableCell>
                {/* w-full + max-w-0: a descrição fica com o que sobrar e corta com "…". */}
                <TableCell
                  className="w-full max-w-0 min-w-32 truncate text-muted-foreground"
                  title={t.descricaoBruta}
                >
                  <Descricao t={t} />
                </TableCell>
                <TableCell
                  className={cn(
                    "text-right font-medium whitespace-nowrap",
                    t.valor < 0 ? "text-red-600" : "text-emerald-600"
                  )}
                >
                  <Valor t={t} />
                </TableCell>
                <TableCell>
                  <CategoriaBadge categoria={t.categoria} subcategoria={t.subcategoria} />
                </TableCell>
                <TableCell onClick={(e) => e.stopPropagation()}>
                  <div className="flex flex-col items-start gap-1.5">{selo(t)}</div>
                </TableCell>
                <TableCell onClick={(e) => e.stopPropagation()}>
                  <Acoes t={t} onAprovar={onAprovar} onEditar={onEditar} onRemover={onRemover} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
