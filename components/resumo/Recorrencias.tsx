"use client";

import { Pencil } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ModalShell } from "@/components/shared/ModalShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatadorMoeda, valoresOcultos } from "@/lib/client/moeda";
import { hojeISO, mesesEntre, somarMeses } from "@/lib/data";
import { valorDaParcela } from "@/lib/parcelas";
import { MESES_NOMES } from "@/lib/resumo/serie";
import type { Recorrencia } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Quanto esse plano pesa no mês de `quando`. */
function noMes(p: Recorrencia, quando: string) {
  const n = mesesEntre(p.primeiraData, quando);
  if (n < 0 || (p.meses !== null && n >= p.meses)) return 0;
  return p.tipo === "parcela" ? valorDaParcela(p.valor, p.meses!, n + 1) : p.valor;
}

export function totalNoMes(planos: Recorrencia[]) {
  const hoje = hojeISO();
  return planos.reduce((s, p) => s + noMes(p, hoje), 0);
}

/** Planos que ainda valem (compra quitada some no mês seguinte ao da última parcela). */
export function ativos(planos: Recorrencia[], tipo: Recorrencia["tipo"], cartaoId: string) {
  const hoje = hojeISO();
  return planos.filter(
    (p) =>
      p.tipo === tipo &&
      (!cartaoId || p.cartaoId === cartaoId) &&
      (p.meses === null || mesesEntre(somarMeses(p.primeiraData, p.meses - 1), hoje) <= 0)
  );
}

/** Conteúdo dos blocos de Parcelas e de Gastos fixos do Resumo. */
export function Recorrencias({
  tipo,
  planos,
  onAlterado,
}: {
  tipo: Recorrencia["tipo"];
  /** Já filtrados por `ativos`. */
  planos: Recorrencia[];
  onAlterado: () => void;
}) {
  const [editando, setEditando] = useState<Recorrencia | null>(null);
  const [valor, setValor] = useState("");
  const [meses, setMeses] = useState("");

  const hoje = hojeISO();
  const moeda = formatadorMoeda.format;
  const futuro = Array.from({ length: 6 }, (_, i) => {
    const quando = somarMeses(hoje.slice(0, 8) + "01", i);
    return {
      rotulo: MESES_NOMES[Number(quando.slice(5, 7)) - 1].slice(0, 3),
      total: planos.reduce((s, p) => s + noMes(p, quando), 0),
    };
  });
  const maximo = Math.max(1, ...futuro.map((f) => f.total));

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

  return (
    <div>
      {planos.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {tipo === "parcela" ? "Nenhuma compra parcelada." : "Nenhum gasto fixo."}
        </p>
      ) : (
        <div className="mb-4 flex h-28 items-end gap-2" aria-label="Próximos 6 meses">
          {futuro.map((f, i) => (
            <div key={i} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
              <span className="text-[10px] whitespace-nowrap text-muted-foreground tabular-nums">
                {valoresOcultos() ? "••" : Math.round(f.total)}
              </span>
              <div
                className="w-full max-w-7 rounded-t bg-primary"
                style={{ height: `${(f.total / maximo) * 70}%`, opacity: i === 0 ? 1 : 0.55 }}
              />
              <span className="text-[10px] text-muted-foreground">{f.rotulo}</span>
            </div>
          ))}
        </div>
      )}

      {tipo === "parcela" ? (
        <ul className="space-y-3">
          {planos.map((p) => (
            <li key={p.id}>
              <button type="button" className="block w-full text-left text-sm" onClick={() => abrir(p)}>
                <span className="flex justify-between gap-3">
                  <span className="truncate font-medium">{p.fornecedorNome}</span>
                  <span className="shrink-0 tabular-nums">
                    {moeda(valorDaParcela(p.valor, p.meses!, Math.min(Math.max(p.geradas, 1), p.meses!)))}
                    /mês
                  </span>
                </span>
                <span className="mt-1 flex items-center justify-between gap-3">
                  <span className="flex min-w-0 flex-wrap gap-1">
                    {Array.from({ length: p.meses! }, (_, i) => (
                      <span
                        key={i}
                        className={cn(
                          "h-3 w-3 rounded-sm border",
                          i < p.geradas
                            ? "border-emerald-600 bg-emerald-600"
                            : "border-neutral-400 bg-white"
                        )}
                      />
                    ))}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {p.geradas} de {p.meses} pagas
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <ul>
          {planos.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className="flex w-full items-center gap-3 py-1.5 text-left text-sm"
                onClick={() => abrir(p)}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{p.fornecedorNome}</span>
                  <span className="block text-xs text-muted-foreground">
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
      )}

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
