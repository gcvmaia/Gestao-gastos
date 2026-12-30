"use client";

import { Pencil } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ModalShell } from "@/components/shared/ModalShell";
import { Surface } from "@/components/shared/Surface";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatadorMoeda } from "@/lib/client/moeda";
import { hojeISO, mesesEntre, somarMeses } from "@/lib/data";
import { valorDaParcela } from "@/lib/parcelas";
import type { Recorrencia } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Blocos de Parcelas e Gastos fixos do Resumo. */
export function Recorrencias({
  cartaoId,
  onAlterado,
}: {
  cartaoId: string;
  onAlterado: () => void;
}) {
  const [planos, setPlanos] = useState<Recorrencia[]>([]);
  const [editando, setEditando] = useState<Recorrencia | null>(null);
  const [valor, setValor] = useState("");
  const [meses, setMeses] = useState("");

  const carregar = useCallback(async () => {
    const res = await fetch("/api/recorrencias");
    if (res.ok) setPlanos(await res.json());
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    carregar();
  }, [carregar]);

  const hoje = hojeISO();
  const moeda = formatadorMoeda.format;
  const doCartao = planos.filter((p) => !cartaoId || p.cartaoId === cartaoId);
  // Compra já quitada some no mês seguinte ao da última parcela.
  const parcelas = doCartao.filter(
    (p) => p.tipo === "parcela" && mesesEntre(somarMeses(p.primeiraData, p.meses! - 1), hoje) <= 0
  );
  const fixos = doCartao.filter(
    (p) => p.tipo === "fixo" && (p.meses === null || mesesEntre(somarMeses(p.primeiraData, p.meses - 1), hoje) <= 0)
  );

  /** Quanto esse plano pesa no mês atual. */
  function noMes(p: Recorrencia) {
    const n = mesesEntre(p.primeiraData, hoje);
    if (n < 0 || (p.meses !== null && n >= p.meses)) return 0;
    return p.tipo === "parcela" ? valorDaParcela(p.valor, p.meses!, n + 1) : p.valor;
  }
  const totalMes = (l: Recorrencia[]) => l.reduce((s, p) => s + noMes(p), 0);

  function abrir(p: Recorrencia) {
    setEditando(p);
    setValor(String(p.valor).replace(".", ","));
    setMeses(p.meses === null ? "" : String(p.meses));
  }

  async function chamar(url: string, init: RequestInit) {
    const res = await fetch(url, init);
    if (!res.ok) {
      toast.error("Não foi possível salvar.");
      return;
    }
    setEditando(null);
    await carregar();
    onAlterado();
  }

  function salvar() {
    if (!editando) return;
    const v = Number(valor.replace(",", "."));
    const m = meses.trim() ? Number(meses) : null;
    if (!(v > 0) || (m !== null && !(Number.isInteger(m) && m >= 1))) {
      toast.error("Confira o valor e os meses.");
      return;
    }
    chamar(`/api/recorrencias/${editando.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ valor: v, meses: m }),
    });
  }

  if (parcelas.length === 0 && fixos.length === 0) return null;

  return (
    <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
      {parcelas.length > 0 ? (
        <Surface>
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="text-base font-semibold">Parcelas</h2>
            <span className="text-sm text-muted-foreground">{moeda(totalMes(parcelas))} no mês</span>
          </div>
          <ul className="space-y-3">
            {parcelas.map((p) => (
              <li key={p.id}>
                <button type="button" className="block w-full text-left" onClick={() => abrir(p)}>
                  <span className="flex justify-between gap-3">
                    <span className="truncate font-medium">{p.fornecedorNome}</span>
                    <span className="shrink-0 tabular-nums">
                      {moeda(valorDaParcela(p.valor, p.meses!, Math.min(Math.max(p.geradas, 1), p.meses!)))}
                      /mês
                    </span>
                  </span>
                  <span className="mt-1 flex items-center justify-between gap-3">
                    <span className="flex flex-wrap gap-1">
                      {Array.from({ length: p.meses! }, (_, i) => (
                        <span
                          key={i}
                          className={cn(
                            "h-3.5 w-3.5 rounded-sm border",
                            i < p.geradas
                              ? "border-emerald-600 bg-emerald-600"
                              : "border-neutral-400 bg-white"
                          )}
                        />
                      ))}
                    </span>
                    <span className="shrink-0 text-sm text-muted-foreground">
                      {p.geradas} de {p.meses} pagas
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Surface>
      ) : null}

      {fixos.length > 0 ? (
        <Surface>
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="text-base font-semibold">Gastos fixos</h2>
            <span className="text-sm text-muted-foreground">{moeda(totalMes(fixos))} no mês</span>
          </div>
          <ul>
            {fixos.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  className="flex w-full items-center gap-3 py-1.5 text-left"
                  onClick={() => abrir(p)}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{p.fornecedorNome}</span>
                    <span className="block text-sm text-muted-foreground">
                      dia {p.primeiraData.slice(8, 10)} ·{" "}
                      {p.meses === null ? "para sempre" : `${p.geradas} de ${p.meses} meses`}
                    </span>
                  </span>
                  <span className="tabular-nums">{moeda(p.valor)}</span>
                  <Pencil className="h-4 w-4 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
        </Surface>
      ) : null}

      <ModalShell
        aberto={editando !== null}
        onOpenChange={(a) => !a && setEditando(null)}
        titulo={editando?.fornecedorNome ?? ""}
        footer={
          editando?.tipo === "fixo" ? <Button onClick={salvar}>Salvar</Button> : undefined
        }
      >
        {editando?.tipo === "fixo" ? (
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-sm">Valor por mês</Label>
              <Input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-sm">Meses (vazio = sempre)</Label>
              <Input inputMode="numeric" value={meses} onChange={(e) => setMeses(e.target.value)} />
            </div>
          </div>
        ) : editando ? (
          <p className="text-base">
            {moeda(editando.valor)} em {editando.meses}x
          </p>
        ) : null}
        <div className="flex flex-col items-start gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              editando && chamar(`/api/recorrencias/${editando.id}`, { method: "DELETE" })
            }
          >
            Parar as próximas cobranças
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive"
            onClick={() =>
              editando &&
              chamar(`/api/recorrencias/${editando.id}?historico=1`, { method: "DELETE" })
            }
          >
            Apagar tudo, inclusive o já lançado
          </Button>
        </div>
      </ModalShell>
    </div>
  );
}
