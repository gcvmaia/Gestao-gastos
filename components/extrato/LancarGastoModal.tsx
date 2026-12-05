"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ModalShell } from "@/components/shared/ModalShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { FornecedorComCategorias } from "@/lib/types";
import {
  CATEGORIZACAO_VAZIA,
  SeletorCategorizacao,
  type ValorCategorizacao,
} from "./SeletorCategorizacao";

function hojeISO() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Aceita "32,50", "32.50", "1.234,56". */
function lerValor(texto: string): number | null {
  const limpo = texto.trim().replace(/\s|R\$/g, "");
  if (!limpo) return null;
  const normalizado = limpo.includes(",")
    ? limpo.replace(/\./g, "").replace(",", ".")
    : limpo;
  const n = Number(normalizado);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Lançar um gasto à mão, sem esperar o extrato. Quando o extrato do período
 * for importado, o app casa este lançamento com a linha do banco.
 */
export function LancarGastoModal({
  aberto,
  fornecedores,
  onClose,
  onLancado,
}: {
  aberto: boolean;
  fornecedores: FornecedorComCategorias[];
  onClose: () => void;
  onLancado: () => void;
}) {
  const [data, setData] = useState(hojeISO());
  const [valorTexto, setValorTexto] = useState("");
  const [cat, setCat] = useState<ValorCategorizacao>(CATEGORIZACAO_VAZIA);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    setData(hojeISO());
    setValorTexto("");
    setCat(CATEGORIZACAO_VAZIA);
  }, [aberto]);

  const valor = lerValor(valorTexto);
  const podeSalvar = Boolean(data && valor && cat.fornecedorNome.trim());

  async function salvar() {
    if (!valor) return;
    setSalvando(true);
    try {
      const res = await fetch("/api/transacoes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          data,
          valor,
          ...(cat.fornecedorIdExistente
            ? { fornecedorId: cat.fornecedorIdExistente }
            : { fornecedorNome: cat.fornecedorNome.trim() }),
          ...(cat.categoriaId && cat.subcategoriaId
            ? { categoriaId: cat.categoriaId, subcategoriaId: cat.subcategoriaId }
            : {}),
        }),
      });
      if (!res.ok) throw new Error();
      toast.success("Gasto lançado.");
      onLancado();
      onClose();
    } catch {
      toast.error("Erro ao lançar o gasto.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <ModalShell
      aberto={aberto}
      onOpenChange={(a) => {
        if (!a) onClose();
      }}
      titulo="Lançar gasto"
      descricao="Quando você importar o extrato do período, o app casa este lançamento com a linha do banco."
      largura="sm:max-w-2xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={salvando}>
            Cancelar
          </Button>
          <Button onClick={salvar} disabled={!podeSalvar || salvando}>
            Lançar
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor="lancar-valor" className="text-sm">
            Valor (R$)
          </Label>
          <Input
            id="lancar-valor"
            inputMode="decimal"
            placeholder="0,00"
            value={valorTexto}
            onChange={(e) => setValorTexto(e.target.value)}
            autoFocus
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="lancar-data" className="text-sm">
            Data
          </Label>
          <Input
            id="lancar-data"
            type="date"
            value={data}
            onChange={(e) => setData(e.target.value)}
          />
        </div>
      </div>
      <SeletorCategorizacao
        valor={cat}
        onChange={setCat}
        fornecedores={fornecedores}
        idPrefixo="lancar"
      />
    </ModalShell>
  );
}
